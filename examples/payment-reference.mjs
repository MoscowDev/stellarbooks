// Synthetic business instructions over a real captured testnet payment.
// The two perspectives are alternatives. This example never sends money or assigns revenue.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { capture, inspect, toJson } from '../packages/sdk/dist/index.js';

const ledger = capture(
  JSON.parse(readFileSync(new URL('../fixtures/data/testnet-ledger.json', import.meta.url))).ledger
    .metadataXdr,
);
const expected = {
  payer: 'GDXLZDZE6MZ2VRUZALNXXDYVFOES7DUIOOVLGRYGXK7EVIBXTXRYRQFG',
  recipient: 'GC22XZWWC4ILTDFSUQIZLMU2I2MCZY2GW2ZONOQEAAXDLGZTI6LNSHOZ',
  txHash: 'b8cc23e5dda517fb07281feabf6369273ab0fd189c63cccabf46fa53954892ca',
  asset: 'native',
  units: 10000000n,
};
function match(report, instruction, direction, used) {
  const candidates = report.events.filter(
    (e) =>
      e.kind === 'transfer' &&
      e.via === 'payment' &&
      e.direction === direction &&
      e.source.txHash === instruction.txHash &&
      (direction === 'in' ? e.wallet : e.counterparty) === instruction.recipient &&
      (direction === 'in' ? e.counterparty : e.wallet) === instruction.payer &&
      e.amount.asset === instruction.asset &&
      e.amount.units === instruction.units,
  );
  if (candidates.length !== 1) return null;
  const position = candidates[0].source;
  const entries = report.entries.filter(
    ({ source: s }) =>
      s?.txHash === position.txHash &&
      s.stage === position.stage &&
      s.opIndex === position.opIndex &&
      s.eventIndex === position.eventIndex,
  );
  if (entries.length !== 1 || used.has(entries[0].sourceKey)) return null;
  used.add(entries[0].sourceKey);
  return entries[0].sourceKey;
}
const merchant = inspect([ledger], expected.recipient);
const payroll = inspect([ledger], expected.payer);
const receipts = new Set();
const invoice = match(merchant, expected, 'in', receipts);
const payout = match(payroll, expected, 'out', new Set());
assert.ok(invoice && payout && invoice !== payout);
assert.equal(match(merchant, expected, 'in', receipts), null);
for (const patch of [
  { units: expected.units + 1n },
  { asset: 'classic:USD:' + expected.payer },
  { payer: expected.recipient },
  { txHash: '0'.repeat(64) },
]) {
  assert.equal(match(merchant, { ...expected, ...patch }, 'in', new Set()), null);
}
assert.equal(
  match(
    { ...merchant, events: [...merchant.events, ...merchant.events] },
    expected,
    'in',
    new Set(),
  ),
  null,
);
console.log(toJson({ invoice, payout, units: expected.units, asset: expected.asset }));
