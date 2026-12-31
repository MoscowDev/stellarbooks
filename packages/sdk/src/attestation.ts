import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Networks,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  scValToNative,
  rpc,
} from '@stellar/stellar-sdk';
import type { TrialBalanceRow } from '@stellarbooks-dev/reports';

export interface Period {
  readonly start: number;
  readonly end: number;
}

export interface AccountingReport extends Period {
  readonly wallet: string;
  readonly trial: readonly TrialBalanceRow[];
}

export interface CheckpointLocation extends Period {
  readonly contract: string;
  readonly publisher: string;
}

const network = Networks.TESTNET;
const endpoint = 'https://soroban-testnet.stellar.org';

function validatePeriod({ start, end }: Period) {
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 1 ||
    end < start ||
    end > 0xffffffff
  )
    throw new Error('Expected inclusive positive u32 ledger bounds');
}

function units(value: unknown) {
  if (typeof value === 'bigint' && value >= 0n) return value.toString();
  if (typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value)) return value;
  throw new Error('Expected nonnegative integer units as bigint or canonical decimal text');
}

/** Extract just the financial statement covered by v1. Never upload this document. */
export function accountingStatement({ wallet, start, end, trial }: AccountingReport) {
  return {
    wallet,
    start,
    end,
    trial: trial.map(({ account, asset, debit, credit }) => ({
      account,
      asset,
      debit: units(debit),
      credit: units(credit),
    })),
  };
}
export type Statement = ReturnType<typeof accountingStatement>;

function exactKeys(value: object, keys: string) {
  if (Object.keys(value).sort().join(' ') !== keys) throw new Error('Unexpected statement fields');
}

/** Versioned UTF-8 JSON tuple. Order independent across trial rows and object keys. */
export function canonicalStatement(report: Statement) {
  exactKeys(report, 'end start trial wallet');
  validatePeriod(report);
  if (
    !StrKey.isValidEd25519PublicKey(report.wallet) ||
    !Array.isArray(report.trial) ||
    !report.trial.length
  )
    throw new Error('Expected a public wallet and nonempty trial balance');
  const rows = report.trial
    .map((row) => {
      exactKeys(row, 'account asset credit debit');
      const { account, asset, debit, credit } = row;
      if (typeof account !== 'string' || !account || typeof asset !== 'string' || !asset)
        throw new Error('Invalid account or asset');
      return JSON.stringify([account, asset, units(debit), units(credit)]);
    })
    .sort();
  return JSON.stringify([
    'stellarbooks/trial/v1',
    network,
    report.wallet,
    report.start,
    report.end,
    rows,
  ]);
}

export async function accountingCommitment(report: Statement) {
  const bytes = new TextEncoder().encode(canonicalStatement(report));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function operation(loc: CheckpointLocation, method: 'get' | 'publish', digest?: string) {
  validatePeriod(loc);
  if (!StrKey.isValidEd25519PublicKey(loc.publisher)) throw new Error('Invalid publisher');
  const args = [
    Address.fromString(loc.publisher).toScVal(),
    nativeToScVal(loc.start, { type: 'u32' }),
    nativeToScVal(loc.end, { type: 'u32' }),
  ];
  if (digest !== undefined)
    args.push(nativeToScVal(Uint8Array.from(digest.match(/../g) ?? [], (s) => parseInt(s, 16))));
  return new Contract(loc.contract).call(method, ...args);
}

function transaction(source: Account, op: ReturnType<typeof operation>) {
  return new TransactionBuilder(source, { networkPassphrase: network, fee: BASE_FEE })
    .addOperation(op)
    .setTimeout(120)
    .build();
}

/** Simulate a read on Testnet. No wallet connection or transaction submission. */
export async function getCheckpoint(loc: CheckpointLocation, url = endpoint) {
  const server = new rpc.Server(url, { timeout: 15000 });
  const result = await server.simulateTransaction(
    transaction(new Account(loc.publisher, '0'), operation(loc, 'get')),
  );
  if (!rpc.Api.isSimulationSuccess(result) || rpc.Api.isSimulationRestore(result) || !result.result)
    throw new Error(
      'Testnet lookup failed. Check the contract and restore archived state if needed.',
    );
  const val: unknown = scValToNative(result.result.retval);
  if (val === null) return null;
  if (typeof val !== 'object' || !('digest' in val) || !('ledger' in val))
    throw new Error('Invalid checkpoint');
  const { digest, ledger } = val;
  if (
    !(digest instanceof Uint8Array) ||
    digest.length !== 32 ||
    typeof ledger !== 'number' ||
    !Number.isSafeInteger(ledger)
  )
    throw new Error('Invalid checkpoint response');
  return { digest: Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join(''), ledger };
}

/** Compare locally. The RPC receives only the publisher and ledger interval. */
export async function verifyCheckpoint(loc: CheckpointLocation, report: Statement, url = endpoint) {
  if (loc.start !== report.start || loc.end !== report.end) return false;
  const digest = await accountingCommitment(report);
  return (await getCheckpoint(loc, url))?.digest === digest;
}

/** Prepare an unsigned Testnet transaction for a registered publisher. */
export async function prepareCheckpoint(
  loc: CheckpointLocation,
  report: Statement,
  url = endpoint,
) {
  if (loc.start !== report.start || loc.end !== report.end) throw new Error('Period mismatch');
  const op = operation(loc, 'publish', await accountingCommitment(report));
  const server = new rpc.Server(url, { timeout: 15000 });
  const source = await server.getAccount(loc.publisher);
  return server.prepareTransaction(transaction(source, op));
}

/** Submit only after explicit approval by an external signer. Returns submission status, not finality. */
export async function publishCheckpoint(
  loc: CheckpointLocation,
  report: Statement,
  sign: (unsignedXdr: string, passphrase: string) => Promise<string>,
  url = endpoint,
) {
  const tx = await prepareCheckpoint(loc, report, url);
  const signed = TransactionBuilder.fromXdr(await sign(tx.toXdr(), network), network);
  const expected = tx.hash();
  if (!signed.hash().every((byte, i) => byte === expected[i]) || !signed.signatures.length)
    throw new Error('Unsigned or altered transaction');
  return new rpc.Server(url, { timeout: 15000 }).sendTransaction(signed);
}
