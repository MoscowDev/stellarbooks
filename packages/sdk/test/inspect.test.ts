import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { capture, inspect, verifyNative, recent } from '../src/index.js';
import { decodeLedger } from '@stellarbooks/stellar-ingest';
import { Networks } from '@stellar/stellar-sdk';
const fixture = JSON.parse(
  readFileSync(new URL('../../../fixtures/data/testnet-ledger.json', import.meta.url), 'utf8'),
) as { ledger: { metadataXdr: string } };
const raw = fixture.ledger.metadataXdr;
const ledger = capture(raw);
const wallet = 'GBDCULE53LUPK4XHUCXBI35MAZFQHENMZ3JRKAJS2PPYBV646M6XKVHG';
const report = inspect([ledger], wallet);
it('preserves gross SAC movements without posting classic payments twice', () => {
  const transfers = report.events.filter((e) => e.kind === 'transfer');
  expect(transfers.map((e) => [e.direction, e.amount.units, e.via])).toEqual([
    ['out', 28756408n, 'contract_transfer'],
    ['in', 28756408n, 'contract_transfer'],
  ]);
  expect(report.suspense).toBe(0);
  expect(
    ledger.transactions
      .filter((t) => t.contractEvents?.length)
      .every((t) => t.successful && t.operations[0]?.type === 'invoke_host_function'),
  ).toBe(true);
  expect(
    decodeLedger(raw, 'testnet', Networks.TESTNET).transactions.every((t) => !t.contractEvents),
  ).toBe(true);
});
it('matches every active account, including fee payers', () => {
  const wallets = new Set(
    ledger.transactions.flatMap((t) => [t.feePayer, ...t.deltas.map((d) => d.wallet)]),
  );
  for (const account of wallets) expect(inspect([ledger], account).matched, account).toBe(true);
});
it('checks snapshot boundaries and detects one stroop', () => {
  const opening = { wallet, ledger: report.start - 1, units: 100000000n };
  const closing = {
    wallet,
    ledger: report.end,
    units: opening.units + (report.movement.find((m) => m.asset === 'native')?.observed ?? 0n),
  };
  expect(verifyNative(report, opening, closing).matched).toBe(true);
  expect(verifyNative(report, opening, { ...closing, units: closing.units + 1n }).difference).toBe(
    -1n,
  );
  expect(() => verifyNative(report, closing, closing)).toThrow(/boundaries/);
  expect(() => verifyNative(report, opening, { ...closing, wallet: 'wrong' })).toThrow(
    /boundaries/,
  );
});
it('rejects invalid addresses, gaps, wrong networks and unbounded queries', async () => {
  expect(() => inspect([ledger], 'invalid')).toThrow(/public/);
  expect(() => inspect([ledger, ledger], wallet)).toThrow(/consecutive/);
  expect(() => inspect([{ ...ledger, network: 'pubnet' }], wallet)).toThrow(/testnet/);
  await expect(recent(wallet, 100, 11)).rejects.toThrow(/interval/);
});
