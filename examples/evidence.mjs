import { gunzipSync } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
import { capture, inspect, toJson } from '../packages/sdk/dist/index.js';
const dir = new URL('../fixtures/data/', import.meta.url);
const files = [
  'testnet-ledger.json',
  'sac-6467177.json',
  'sac-6453293.json',
  ...readdirSync(new URL('captured/', dir))
    .filter((f) => /\.json(\.gz)?$/.test(f))
    .sort()
    .map((f) => 'captured/' + f),
];
const totals = {
  ledgers: 0,
  transactions: 0,
  walletIntervals: 0,
  entries: 0,
  suspense: 0,
  contractTransferSides: 0,
  mismatches: 0,
};
const timings = [];
const start = performance.now();
for (const file of files) {
  const before = performance.now();
  const raw = readFileSync(new URL(file, dir));
  const ledger = capture(
    JSON.parse(file.endsWith('.gz') ? gunzipSync(raw) : raw).ledger.metadataXdr,
  );
  totals.ledgers++;
  totals.transactions += ledger.transactions.length;
  const wallets = new Set(
    ledger.transactions.flatMap((t) => [
      t.feePayer,
      ...t.deltas.map((d) => d.wallet),
      ...(t.contractEvents ?? []).flatMap((e) => [e.from, e.to]).filter((w) => w?.startsWith('G')),
    ]),
  );
  for (const wallet of wallets) {
    const r = inspect([ledger], wallet);
    totals.walletIntervals++;
    totals.entries += r.entries.length;
    totals.suspense += r.suspense;
    totals.contractTransferSides += r.events.filter((e) => e.via === 'contract_transfer').length;
    if (!r.matched) {
      console.error(file, wallet, r.movement);
      totals.mismatches++;
    }
  }
  timings.push(performance.now() - before);
}
timings.sort((a, b) => a - b);
console.log(
  toJson({
    ...totals,
    p50LedgerMs: Math.round(timings[Math.ceil(timings.length / 2) - 1]),
    slowestLedgerMs: Math.round(timings.at(-1)),
    elapsedMs: Math.round(performance.now() - start),
    node: process.version,
  }),
);
if (totals.mismatches) process.exitCode = 1;
