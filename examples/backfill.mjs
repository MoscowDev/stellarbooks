import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { backfill } from '../packages/cli/dist/index.js';
import { freelancerTemplate } from '../packages/core/dist/index.js';
import { decodeLedger } from '../packages/stellar-ingest/dist/index.js';
import { createInMemoryRepository } from '../packages/storage-postgres/dist/index.js';

const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/data/testnet-ledger.json', import.meta.url), 'utf8'),
);
const ledger = decodeLedger(
  fixture.ledger.metadataXdr,
  'testnet',
  'Test SDF Network ; September 2015',
);
const repository = createInMemoryRepository();
const { chart, ruleSet } = freelancerTemplate();
const options = {
  source: {
    async *ledgers(start, end) {
      if (start <= ledger.sequence && (end === undefined || ledger.sequence <= end)) yield ledger;
    },
  },
  repository,
  bookId: 1,
  network: ledger.network,
  startLedger: ledger.sequence,
  endLedger: ledger.sequence,
  ruleSet,
  mapping: {
    chart,
    trackedWallets: new Set(['GDXLZDZE6MZ2VRUZALNXXDYVFOES7DUIOOVLGRYGXK7EVIBXTXRYRQFG']),
  },
};
await backfill(options);
const entries = await repository.getEntries(1);
assert.ok(entries.length > 0);
assert.equal(await repository.getCheckpoint(1), ledger.sequence);
await backfill(options);
assert.deepEqual(await repository.getEntries(1), entries);
console.log('Backfill checkpoint:', ledger.sequence);
