// Generate locally, or independently check the Testnet record. No signing keys.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import {
  capture,
  inspect,
  accountingStatement,
  accountingCommitment,
  getCheckpoint,
  verifyCheckpoint,
} from '../packages/sdk/dist/index.js';
import assert from 'node:assert/strict';

const wallet = 'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH';
const input = JSON.parse(
  readFileSync(new URL('../fixtures/data/testnet-ledger.json', import.meta.url)),
);
const report = inspect([capture(input.ledger.metadataXdr)], wallet);
assert.ok(report.matched);
assert.equal(report.suspense, 0);
const statement = accountingStatement(report);
const digest = await accountingCommitment(statement);
const modified = structuredClone(statement);
modified.trial[0].debit = (BigInt(modified.trial[0].debit) + 1n).toString();
const altered = await accountingCommitment(modified);
assert.notEqual(altered, digest);
mkdirSync('dist', { recursive: true });
for (const [name, doc] of Object.entries({ statement, modified }))
  writeFileSync('dist/' + name + '.json', JSON.stringify(doc, null, 2) + '\n');
const { start, end } = statement;
console.log(
  JSON.stringify({ wallet, start, end, digest, altered, entries: report.entries.length }),
);
const [contract, publisher] = process.argv.slice(2);
if (contract || publisher) {
  const loc = { contract, publisher, start, end };
  const checkpoint = await getCheckpoint(loc);
  assert.equal(checkpoint?.digest, digest);
  const original = await verifyCheckpoint(loc, statement);
  const tampered = await verifyCheckpoint(loc, modified);
  assert.equal(original, true);
  assert.equal(tampered, false);
  console.log(JSON.stringify({ network: 'testnet', ...loc, checkpoint, original, tampered }));
}
