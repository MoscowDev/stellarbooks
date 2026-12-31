/** Stellar Testnet accounting with optional explicit checkpoint publication.
 * @packageDocumentation
 */
import { Asset, StrKey, Networks, rpc, Keypair, xdr } from '@stellar/stellar-sdk';
import {
  computeBalances,
  assetId,
  parseAssetId,
  freelancerTemplate,
  mapEvents,
  NATIVE_ASSET,
  type AssetId,
} from '@stellarbooks-dev/core';
import {
  decodeLedger,
  extractEvents,
  RpcLedgerSource,
  type LedgerCloseMetaRecord,
} from '@stellarbooks-dev/stellar-ingest';
import { trialBalance, generalLedger } from '@stellarbooks-dev/reports';
export { toCsv, toJson } from '@stellarbooks-dev/reports';

function validate(wallet: string) {
  if (!StrKey.isValidEd25519PublicKey(wallet))
    throw new Error('Enter a valid Stellar public G address');
}

/** Decode a captured testnet ledger with verified SAC transfer support. */
export function capture(metadata: string, sep41Contracts: readonly string[] = []) {
  return decodeLedger(metadata, 'testnet', Networks.TESTNET, {
    sacTransfers: true,
    sep41Contracts,
  });
}

/** Calculate journal movement and compare with fee and operation changes for a contiguous interval. */
export function inspect(ledgers: readonly LedgerCloseMetaRecord[], wallet: string) {
  validate(wallet);
  const first = ledgers[0],
    last = ledgers.at(-1);
  if (!first || !last) throw new Error('Empty interval');
  const trackedWallets = new Set([wallet]);
  const { chart, ruleSet } = freelancerTemplate();
  const changes = new Map<AssetId, bigint>();
  const add = (asset: AssetId, units: bigint) =>
    changes.set(asset, (changes.get(asset) ?? 0n) + units);
  const events = ledgers.flatMap((ledger, i) => {
    if (ledger.network !== 'testnet' || ledger.sequence !== first.sequence + i)
      throw new Error('Expected consecutive testnet ledgers');
    for (const tx of ledger.transactions) {
      if (!tx.deltasComplete) throw new Error('Incomplete balance changes');
      if (tx.feePayer === wallet) add(NATIVE_ASSET, -tx.feeCharged);
      for (const d of tx.deltas) if (d.wallet === wallet) add(d.asset, d.deltaUnits);
    }
    return extractEvents(ledger, trackedWallets);
  });
  const { entries, failures, unmatched } = mapEvents(events, ruleSet, { chart, trackedWallets });
  if (failures.length || unmatched.length) throw new Error('Incomplete journal mapping');
  if (new Set(entries.map((e) => e.postingKey)).size !== entries.length)
    throw new Error('Duplicate posting');
  const booked = new Map(
    computeBalances(entries)
      .filter((b) => b.account === chart.system.wallets)
      .map((b) => [b.asset, b.units]),
  );
  const eventOnly = [...booked]
    .filter(([asset]) => asset.startsWith('sep41:'))
    .map(([asset, journal]) => ({ asset, journal }));
  const movement = [...new Set([...changes.keys(), ...booked.keys()])]
    .filter((asset) => !asset.startsWith('sep41:'))
    .map((asset) => {
      const journal = booked.get(asset) ?? 0n,
        observed = changes.get(asset) ?? 0n;
      return { asset, journal, observed, difference: journal - observed };
    });
  return {
    wallet,
    start: first.sequence,
    end: last.sequence,
    closed: last.ledgerCloseTime,
    events,
    entries,
    trial: trialBalance(entries),
    walletLedger: generalLedger(entries, chart.system.wallets).rows,
    movement,
    eventOnly,
    exceptions: entries.flatMap((e) =>
      e.lines
        .filter((l) => l.account === chart.system.suspense)
        .map((l) => ({
          postingKey: e.postingKey,
          hash: e.source?.txHash ?? '',
          asset: l.amount.asset,
          suspenseUnits: l.amount.units,
          reason: e.meta?.['unclassifiedReason'] ?? e.description,
        })),
    ),
    suspense: entries.filter((e) => e.lines.some((l) => l.account === chart.system.suspense))
      .length,
    matched: movement.length > 0 && movement.every((m) => m.difference === 0n),
  };
}

/** Fetch up to 10 testnet ledgers ending at a specific sequence. */
export async function recent(
  wallet: string,
  end: number,
  count = 5,
  url = 'https://soroban-testnet.stellar.org',
  sep41Contracts: readonly string[] = [],
) {
  validate(wallet);
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > 10 ||
    !Number.isSafeInteger(end) ||
    end < count
  )
    throw new RangeError('Invalid interval');
  const source = new RpcLedgerSource({
    network: 'testnet',
    networkPassphrase: Networks.TESTNET,
    rpcUrl: url,
    timeoutMs: 12000,
    sacTransfers: true,
    sep41Contracts,
  });
  const ledgers = [];
  for await (const ledger of source.ledgers(end - count + 1, end)) ledgers.push(ledger);
  if (ledgers.length !== count) throw new Error('Incomplete interval');
  return inspect(ledgers, wallet);
}

/** Read an existing account at the RPC tip independently of the journal decoder. */
export async function nativeSnapshot(wallet: string, url = 'https://soroban-testnet.stellar.org') {
  validate(wallet);
  const server = new rpc.Server(url, { timeout: 12000 });
  const passphrase: string = Networks.TESTNET;
  if ((await server.getNetwork()).passphrase !== passphrase) throw new Error('Wrong network');
  const accountId = Keypair.fromPublicKey(wallet).xdrPublicKey();
  const key = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId }));
  const { entries, latestLedger } = await server.getLedgerEntries(key);
  const data = entries[0]?.val;
  if (
    entries.length !== 1 ||
    data?.type !== 'account' ||
    StrKey.encodeEd25519PublicKey(data.value.accountId.value.value) !== wallet
  )
    throw new Error('Account unavailable on testnet');
  return { wallet, ledger: latestLedger, units: data.value.balance };
}

/** Compare XLM movement against two independently read account balances at the interval boundaries. */
export function verifyNative(
  report: ReturnType<typeof inspect>,
  opening: Awaited<ReturnType<typeof nativeSnapshot>>,
  closing: Awaited<ReturnType<typeof nativeSnapshot>>,
) {
  if (
    [opening, closing].some((s) => s.wallet !== report.wallet) ||
    opening.ledger !== report.start - 1 ||
    closing.ledger !== report.end
  )
    throw new Error('Snapshot boundaries differ');
  const expected =
    opening.units + (report.movement.find((m) => m.asset === NATIVE_ASSET)?.journal ?? 0n);
  return {
    opening,
    closing,
    expected,
    difference: expected - closing.units,
    matched: expected === closing.units,
  };
}
export { matchFactoringPayout, type FactoredInvoice } from './liquivault.js';

/** A null balance means no trustline was returned at this height. */
export interface IssuedSnapshot {
  network: string;
  wallet: string;
  asset: AssetId;
  ledger: number;
  units: bigint | null;
}

/** Read an account and its exact trustline together from the testnet RPC tip. */
export async function issuedSnapshot(
  wallet: string,
  code: string,
  issuer: string,
  url = 'https://soroban-testnet.stellar.org',
): Promise<IssuedSnapshot & { nativeUnits: bigint }> {
  validate(wallet);
  validate(issuer);
  if (wallet === issuer) throw new Error('Issuer has no own trustline');
  const asset = assetId({ kind: 'classic', code, issuer });
  const expected = new Asset(code, issuer).toTrustLineXdrObject();
  const server = new rpc.Server(url, { timeout: 12000 });
  const expectedNetwork: string = Networks.TESTNET;
  if ((await server.getNetwork()).passphrase !== expectedNetwork) throw new Error('Wrong network');
  const accountId = Keypair.fromPublicKey(wallet).xdrPublicKey();
  const { entries, latestLedger } = await server.getLedgerEntries(
    xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId })),
    xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({ accountId, asset: expected })),
  );
  if (!Number.isSafeInteger(latestLedger) || latestLedger < 1)
    throw new Error('Invalid RPC height');
  let nativeUnits: bigint | undefined,
    units: bigint | null = null;
  for (const { val } of entries) {
    if (
      (val.type !== 'account' && val.type !== 'trustline') ||
      StrKey.encodeEd25519PublicKey(val.value.accountId.value.value) !== wallet
    )
      throw new Error('Unexpected RPC account');
    if (val.type === 'account' && nativeUnits === undefined) nativeUnits = val.value.balance;
    else if (val.type === 'trustline' && units === null && val.value.asset.equals(expected))
      units = val.value.balance;
    else throw new Error('Unexpected RPC entry or issuer');
  }
  if (nativeUnits === undefined) throw new Error('Account unavailable on testnet');
  return { network: 'testnet', wallet, asset, ledger: latestLedger, units, nativeUnits };
}

/** Compare only like-for-like issued balances at the exact interval boundaries. */
export function verifyIssued(
  report: ReturnType<typeof inspect>,
  opening: IssuedSnapshot,
  closing: IssuedSnapshot,
) {
  validate(report.wallet);
  const descriptor = parseAssetId(opening.asset);
  if (
    descriptor.kind !== 'classic' ||
    descriptor.issuer === report.wallet ||
    opening.asset !== closing.asset ||
    [opening, closing].some(
      (s) =>
        s.network !== 'testnet' ||
        s.wallet !== report.wallet ||
        !Number.isSafeInteger(s.ledger) ||
        s.ledger < 1,
    ) ||
    opening.ledger !== report.start - 1 ||
    closing.ledger !== report.end
  )
    throw new Error('Snapshot asset or boundaries differ');
  const journal = report.movement.find((m) => m.asset === opening.asset)?.journal ?? 0n;
  const expected = opening.units === null ? null : opening.units + journal;
  const difference = expected === null || closing.units === null ? null : expected - closing.units;
  return { opening, closing, expected, difference, matched: difference === 0n };
}
export * from './attestation.js';
