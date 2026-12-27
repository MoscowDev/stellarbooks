// Read public testnet only. Supply the final sequence to replay while retained by RPC.
import { RpcLedgerSource } from '../packages/stellar-ingest/dist/index.js';
import { inspect, toJson } from '../packages/sdk/dist/index.js';
const rpcUrl = 'https://soroban-testnet.stellar.org';
const networkPassphrase = 'Test SDF Network ; September 2015';
const source = new RpcLedgerSource({
  network: 'testnet',
  networkPassphrase,
  rpcUrl,
  sacTransfers: true,
  timeoutMs: 30000,
});
const end = Number(
  process.argv[2] ??
    (
      await (
        await fetch(rpcUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: 1, jsonrpc: '2.0', method: 'getLatestLedger' }),
        })
      ).json()
    ).result.sequence - 2,
);
if (!Number.isSafeInteger(end) || end < 50) throw new Error('Expected final ledger >= 50');
const stats = {
  start: end - 49,
  end,
  ledgers: 0,
  transactions: 0,
  walletIntervals: 0,
  entries: 0,
  suspense: 0,
  mismatches: 0,
  contractEvents: {},
};
const start = performance.now();
for await (const ledger of source.ledgers(stats.start, end)) {
  stats.ledgers++;
  stats.transactions += ledger.transactions.length;
  const wallets = new Set();
  for (const t of ledger.transactions) {
    wallets.add(t.feePayer);
    for (const d of t.deltas) wallets.add(d.wallet);
    for (const e of t.contractEvents ?? []) {
      stats.contractEvents[e.type] = (stats.contractEvents[e.type] ?? 0) + 1;
      if (e.type === 'mint' || e.type === 'burn') console.error(ledger.sequence, t.txHash, e.type);
      for (const w of [e.from, e.to]) if (w?.startsWith('G')) wallets.add(w);
    }
  }
  for (const wallet of wallets) {
    const r = inspect([ledger], wallet);
    stats.walletIntervals++;
    stats.entries += r.entries.length;
    stats.suspense += r.suspense;
    stats.mismatches += r.movement.filter((m) => m.difference !== 0n).length;
  }
}
console.log(toJson({ ...stats, includingRpcMs: Math.round(performance.now() - start) }));
if (stats.ledgers !== 50 || stats.mismatches) process.exitCode = 1;
