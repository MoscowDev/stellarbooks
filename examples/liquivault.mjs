// Run after cloning the pinned LiquiVault SDK into dist/liquivault-sdk.
// Exercise its actual decoder with a synthetic invoice and a matching SAC payout.
import { build } from 'vite';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { inspect, matchFactoringPayout } from '../packages/sdk/dist/index.js';
const revision = '6815196d057bc71940a2ecdb211c8cb728cea9ad';
assert.equal(
  execFileSync('git', ['-C', 'dist/liquivault-sdk', 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim(),
  revision,
);
const require = createRequire(new URL('../packages/sdk/package.json', import.meta.url));
const { Contract, nativeToScVal } = require('@stellar/stellar-sdk');
await build({
  configFile: false,
  build: {
    outDir: 'packages/sdk/node_modules/.compat',
    lib: {
      entry: 'dist/liquivault-sdk/src/events.ts',
      formats: ['es'],
      fileName: () => 'events.mjs',
    },
    rolldownOptions: { external: ['@stellar/stellar-sdk'] },
  },
});
const { decodeLiquiVaultEvent } = await import('../packages/sdk/node_modules/.compat/events.mjs');
const wallet = 'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH';
const escrow = 'CCS2SLLUZL6NTDK6FJWACLR3ZBO6I6F4C5SUYKF47GHMV576NZS5AXIS';
const txHash = 'a'.repeat(64);
const event = {
  type: 'contract',
  contractId: new Contract(escrow),
  inSuccessfulContractCall: true,
  topic: [
    nativeToScVal('factored', { type: 'symbol' }),
    nativeToScVal(42n, { type: 'u64' }),
    nativeToScVal(wallet, { type: 'address' }),
  ],
  value: nativeToScVal([1000n, 970n, 30n].map((n) => nativeToScVal(n, { type: 'i128' }))),
};
const invoice = decodeLiquiVaultEvent(event, { factoringEscrow: escrow });
assert.equal(invoice?.netPayout, 970n);
const report = inspect(
  [
    {
      network: 'testnet',
      sequence: 1,
      ledgerCloseTime: '2026-01-01T00:00:00.000Z',
      transactions: [
        {
          txHash,
          txIndex: 0,
          feeBump: false,
          feePayer: wallet,
          feeCharged: 100n,
          successful: true,
          operations: [],
          deltasComplete: true,
          deltas: [{ wallet, asset: 'native', deltaUnits: 970n }],
          contractEvents: [
            {
              contractId: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
              type: 'transfer',
              from: escrow,
              to: wallet,
              asset: 'native',
              amountUnits: 970n,
            },
          ],
        },
      ],
    },
  ],
  wallet,
);
assert.equal(report.matched, true);
const link = matchFactoringPayout(report, invoice, txHash, escrow, 'native');
assert.equal(link?.invoiceId, 42n);
assert.equal(
  matchFactoringPayout(report, { ...invoice, totalDiscount: 1n }, txHash, escrow, 'native'),
  null,
);
assert.equal(matchFactoringPayout(report, invoice, 'b'.repeat(64), escrow, 'native'), null);
assert.equal(
  matchFactoringPayout(
    { ...report, events: [...report.events, ...report.events] },
    invoice,
    txHash,
    escrow,
    'native',
  ),
  null,
);
console.log('LiquiVault invoice 42 matched', link.sourceKey);
