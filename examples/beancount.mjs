import { merchant } from '../explorer/merchant.mjs';
// Export a captured exchange to a standalone Beancount journal.
import { readFileSync } from 'node:fs';
import { capture, inspect } from '../packages/sdk/dist/index.js';
import { findAccount, freelancerTemplate } from '../packages/core/dist/index.js';
const { chart } = freelancerTemplate();
const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/data/testnet-ledger.json', import.meta.url)),
);
const report = process.argv.includes('--merchant')
  ? merchant()
  : inspect(
      [capture(fixture.ledger.metadataXdr)],
      'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH',
    );
const currencies = new Map([
  ['native', 'XLM'],
  ['classic:USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5', 'USDC'],
]);
const roots = {
  asset: 'Assets',
  liability: 'Liabilities',
  income: 'Income',
  expense: 'Expenses',
  equity: 'Equity',
};
function account(code) {
  const item = findAccount(chart, code);
  if (!item || !/^\d+$/.test(code)) throw new Error('Unknown chart code');
  return roots[item.type] + ':Stellar:A' + code;
}
function value({ units, asset }) {
  const currency = currencies.get(asset);
  if (!currency) throw new Error('Configure the exact asset and scale first');
  const n = units < 0n ? -units : units;
  return (
    (units < 0n ? '-' : '') +
    String(n / 10000000n) +
    '.' +
    String(n % 10000000n).padStart(7, '0') +
    ' ' +
    currency
  );
}
if (report.synthetic) console.log('; Synthetic merchant example ' + report.invoice.id);
const day = report.closed.slice(0, 10);
for (const row of new Set(report.trial.map((r) => account(r.account))))
  console.log(day, 'open', row);
for (const entry of report.entries) {
  console.log(day, '*', JSON.stringify(entry.sourceKey));
  for (const line of entry.lines) console.log('  ', account(line.account), value(line.amount));
}
