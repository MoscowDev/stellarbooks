import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { build } from 'vite';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { capture, inspect, matchFactoringPayout } from '../packages/sdk/dist/index.js';
const revision = '6881f639a266cdd0a10c5a6c3b8f06db54823e00';
const repo = resolve(process.argv[2] ?? 'dist/LiquiVault');
assert.equal(
  execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim(),
  revision,
);
const require = createRequire(new URL('../packages/sdk/package.json', import.meta.url));
const { Contract, StrKey, xdr } = require('@stellar/stellar-sdk');
await build({
  configFile: false,
  build: {
    outDir: 'packages/sdk/node_modules/.compat',
    lib: {
      entry: resolve(repo, 'liquivault-sdk/src/events.ts'),
      formats: ['es'],
      fileName: () => 'events.mjs',
    },
    rolldownOptions: { external: ['@stellar/stellar-sdk'] },
  },
});
const { decodeLiquiVaultEvent } = await import('../packages/sdk/node_modules/.compat/events.mjs');

const deployment = JSON.parse(
  readFileSync(resolve(repo, 'liquivault-contracts/deployments/testnet.json'), 'utf8'),
);
const {
  contracts,
  testUsdcAsset,
  accounts: { merchant },
} = deployment;
const { factoringEscrow, liquidityPool } = contracts;
const { hash, ledger } = deployment.transactions.find((t) => t.step === 'factor-invoice');
const raw = gunzipSync(
  readFileSync(new URL('../fixtures/data/liquivault-6434502.xdr.gz', import.meta.url)),
);
assert.equal(
  createHash('sha256').update(raw).digest('hex'),
  '329269a968310bb731ffeac83454b21f38093090a798d74d8867a5811ad77486',
);
const captured = capture(raw.toString('base64'));
assert.equal(captured.sequence, ledger);
const tx = captured.transactions.find((t) => t.txHash === hash);
assert.ok(tx?.successful);
const meta = xdr.LedgerCloseMeta.fromXdr(raw).value.txProcessing[tx.txIndex];
assert.equal(meta.result.transactionHash.toXdr('hex'), hash);
const decoded = meta.txApplyProcessing.value.operations
  .flatMap((op) => op.events)
  .filter((e) => e.type.name === 'contract' && e.contractId)
  .map((e) =>
    decodeLiquiVaultEvent(
      {
        type: 'contract',
        contractId: new Contract(StrKey.encodeContract(e.contractId.value)),
        inSuccessfulContractCall: true,
        topic: e.body.value.topics,
        value: e.body.value.data,
      },
      contracts,
    ),
  );
const invoices = decoded.filter((e) => e?.name === 'factored');
assert.equal(invoices.length, 1);
const [invoice] = invoices;
assert.equal(invoice.merchant, merchant);
assert.equal(invoice.netPayout, 97856200216n);
assert.deepEqual(
  decoded.filter((e) => e?.name === 'allocate'),
  [
    {
      name: 'allocate',
      escrow: factoringEscrow,
      recipient: merchant,
      principal: invoice.netPayout,
    },
  ],
);
const report = inspect([captured], merchant);
assert.ok(report.matched);
assert.equal(report.suspense, 0);
assert.equal(report.entries.length, 2);
const asset = 'classic:' + testUsdcAsset;
const match = (payer, doc = invoice, source = hash, r = report) =>
  matchFactoringPayout(r, doc, source, payer, asset);
assert.equal(match(factoringEscrow), null);
const link = match(liquidityPool);
assert.equal(link?.invoiceId, 1n);
assert.equal(match(liquidityPool, { ...invoice, totalDiscount: 1n }), null);
assert.equal(match(liquidityPool, invoice, 'b'.repeat(64)), null);
assert.equal(
  match(liquidityPool, invoice, hash, { ...report, events: [...report.events, ...report.events] }),
  null,
);
assert.equal(matchFactoringPayout(report, invoice, hash, liquidityPool, 'native'), null);
console.log({
  ledger,
  hash,
  invoice,
  link,
  entries: report.entries.length,
  suspense: report.suspense,
});
