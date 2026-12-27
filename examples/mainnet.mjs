// Read one public ledger. Never accept a signing key or send a transaction.
import { RpcLedgerSource, extractEvents } from '../packages/stellar-ingest/dist/index.js';
import { isAccountAddress, freelancerTemplate, mapEvents } from '../packages/core/dist/index.js';
import { trialBalance, toJson } from '../packages/reports/dist/index.js';
const [address, height] = process.argv.slice(2);
if (address && !isAccountAddress(address)) throw new Error('Expected a public G address');
const rpcUrl = process.env.STELLARBOOKS_MAINNET_RPC_URL ?? 'https://mainnet.sorobanrpc.com';
if (new URL(rpcUrl).protocol !== 'https:') throw new Error('HTTPS required');
const network = 'pubnet';
const source = new RpcLedgerSource({
  network,
  rpcUrl,
  networkPassphrase: 'Public Global Stellar Network ; September 2015',
  sacTransfers: true,
});
async function tip() {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getLatestLedger' }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error('RPC returned HTTP ' + res.status);
  const { result } = await res.json();
  if (!Number.isSafeInteger(result?.sequence)) throw new Error('Missing RPC tip');
  return result.sequence - 2;
}
const sequence = height === undefined ? await tip() : Number(height);
for await (const ledger of source.ledgers(sequence, sequence)) {
  const wallet = address ?? ledger.transactions[0]?.feePayer;
  if (!wallet) throw new Error('No fee payer in this ledger. Specify a public G address.');
  if (ledger.transactions.some((t) => !t.deltasComplete))
    throw new Error('Incomplete ledger changes');
  const trackedWallets = new Set([wallet]);
  const { chart, ruleSet } = freelancerTemplate();
  const { entries, failures, unmatched } = mapEvents(
    extractEvents(ledger, trackedWallets),
    ruleSet,
    { chart, trackedWallets },
  );
  if (failures.length || unmatched.length) throw new Error('Incomplete journal mapping');
  console.log(
    toJson({
      network,
      sequence,
      wallet,
      entries,
      trial: trialBalance(entries),
      suspense: entries.filter((e) => e.lines.some((l) => l.account === chart.system.suspense))
        .length,
    }),
  );
}
