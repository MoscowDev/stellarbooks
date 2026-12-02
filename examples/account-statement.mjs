import assert from 'node:assert/strict';
import { amount, assetId, NATIVE_ASSET } from '../packages/core/dist/index.js';
import { accountStatement, toJson } from '../packages/reports/dist/index.js';

const usd = assetId({
  kind: 'classic',
  code: 'USD',
  issuer: 'GC22XZWWC4ILTDFSUQIZLMU2I2MCZY2GW2ZONOQEAAXDLGZTI6LNSHOZ',
});
const opening = {
  postingKey: 'manual/opening',
  sourceKey: 'manual/opening',
  date: '2026-11-17T00:00:00Z',
  description: 'Opening funding',
  lines: [
    { account: '1000', amount: amount(NATIVE_ASSET, 20000000n) },
    { account: '3000', amount: amount(NATIVE_ASSET, -20000000n) },
    { account: '1000', amount: amount(usd, 5000000n) },
    { account: '3000', amount: amount(usd, -5000000n) },
  ],
};
const statement = accountStatement(
  [opening],
  '1000',
  '2026-11-18T00:00:00Z',
  '2026-11-19T00:00:00Z',
);
assert.deepEqual(statement.rows, []);
assert.deepEqual(statement.balances, [
  { asset: usd, opening: 5000000n, closing: 5000000n },
  { asset: NATIVE_ASSET, opening: 20000000n, closing: 20000000n },
]);
console.log(toJson(statement));
