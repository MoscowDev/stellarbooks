import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  accountingCommitment,
  accountingStatement,
  canonicalStatement,
  capture,
  inspect,
  prepareCheckpoint,
  verifyCheckpoint,
} from '../src/index.js';

const data = JSON.parse(
  readFileSync(new URL('../../../fixtures/data/testnet-ledger.json', import.meta.url), 'utf8'),
) as { ledger: { metadataXdr: string } };
const wallet = 'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH';
const report = inspect([capture(data.ledger.metadataXdr)], wallet);
const statement = accountingStatement(report);

it('commits the captured trial balance without mutating row order', async () => {
  expect(report.matched).toBe(true);
  const digest = await accountingCommitment(statement);
  expect(digest).toBe('52bfd2e5e5a6d84104503da5ff1eae227b84210e2e0eda277539d11880e6aa80');
  expect(digest).toBe(createHash('sha256').update(canonicalStatement(statement)).digest('hex'));
  const { wallet, start, end, trial } = statement;
  expect(await accountingCommitment({ trial: [...trial].reverse(), end, start, wallet })).toBe(
    digest,
  );
  expect(await accountingCommitment({ ...statement, end: end + 1 })).not.toBe(digest);
});

it('preserves one minor unit beyond safe integer precision', async () => {
  const a = structuredClone(statement);
  const row = a.trial.at(0);
  if (!row) throw new Error('Missing trial row');
  row.debit = '9007199254740992';
  const digest = await accountingCommitment(a);
  row.debit = '9007199254740993';
  expect(await accountingCommitment(a)).not.toBe(digest);
  for (const invalid of ['-1', '001', '1.0', '1e3']) {
    row.credit = invalid;
    expect(() => canonicalStatement(a)).toThrow();
  }
});

it('rejects mismatched periods before networking and rejects unexpected fields', async () => {
  const loc = {
    publisher: wallet,
    contract: 'invalid',
    start: statement.start,
    end: statement.end + 1,
  };
  expect(await verifyCheckpoint(loc, statement)).toBe(false);
  await expect(prepareCheckpoint(loc, statement)).rejects.toThrow('Period mismatch');
  const extra = { ...statement, hidden: true };
  expect(() => canonicalStatement(extra)).toThrow('Unexpected');
  expect(() => canonicalStatement({ ...statement, start: 0 })).toThrow();
});
