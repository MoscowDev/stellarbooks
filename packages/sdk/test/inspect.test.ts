import { readFileSync } from 'node:fs';
import { vi, afterEach, expect, it } from 'vitest';
import {
  issuedSnapshot,
  verifyIssued,
  capture,
  inspect,
  verifyNative,
  recent,
} from '../src/index.js';
import { decodeLedger } from '@stellarbooks/stellar-ingest';
import { rpc, xdr, Networks } from '@stellar/stellar-sdk';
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

afterEach(() => {
  vi.restoreAllMocks();
});
it('reads both keys at one height, distinguishing missing, zero and wrong issuer', async () => {
  const issuer = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
  const recorded = JSON.parse(
    readFileSync(new URL('./issued-testnet.json', import.meta.url), 'utf8'),
  ) as { latestLedger: number; entries: { key: string; xdr: string }[] };
  const entries = recorded.entries.map((e) => ({
    key: xdr.LedgerKey.fromXdr(e.key, 'base64'),
    val: xdr.LedgerEntryData.fromXdr(e.xdr, 'base64'),
  }));
  const network = vi
    .spyOn(rpc.Server.prototype, 'getNetwork')
    .mockResolvedValue({ passphrase: Networks.TESTNET, protocolVersion: '30' });
  const get = vi
    .spyOn(rpc.Server.prototype, 'getLedgerEntries')
    .mockResolvedValue({ latestLedger: recorded.latestLedger, entries });
  const read = () => issuedSnapshot(wallet, 'USDC', issuer);
  const snapshot = await read();
  expect(get.mock.calls[0]).toHaveLength(2);
  expect(snapshot.units).toBe(2428359619n);
  const other = 'GAUAZT3ONH7S66SXB6HLFFV47RSK5SXYB5R3OTHQWR6RJNS4LC7VNTTH';
  await expect(issuedSnapshot(wallet, 'USDC', other)).rejects.toThrow(/issuer/);
  get.mockResolvedValue({
    latestLedger: recorded.latestLedger,
    entries: entries.filter((e) => e.val.type === 'account'),
  });
  const absent = await read();
  expect(absent.units).toBeNull();
  const opening = { ...snapshot, ledger: report.start - 1, units: 0n };
  const closing = { ...snapshot, ledger: report.end, units: 20n };
  const activity = {
    ...report,
    movement: [{ asset: snapshot.asset, journal: 20n, observed: 20n, difference: 0n }],
  };
  expect(verifyIssued(activity, opening, closing).matched).toBe(true);
  expect(verifyIssued(activity, opening, { ...closing, units: 21n }).difference).toBe(-1n);
  expect(verifyIssued(activity, { ...opening, units: null }, closing)).toMatchObject({
    matched: false,
    difference: null,
  });
  expect(() => verifyIssued(activity, opening, { ...closing, ledger: report.end + 1 })).toThrow(
    /boundaries/,
  );
  expect(() =>
    verifyIssued(activity, opening, {
      ...closing,
      asset: ('classic:USDC:' + other) as typeof snapshot.asset,
    }),
  ).toThrow(/asset/);
  network.mockResolvedValue({ passphrase: Networks.PUBLIC, protocolVersion: '30' });
  await expect(read()).rejects.toThrow(/network/);
});
