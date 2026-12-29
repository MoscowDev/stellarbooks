import { readFileSync } from 'node:fs';
import { vi, afterEach, expect, it } from 'vitest';
import {
  toCsv,
  issuedSnapshot,
  verifyIssued,
  capture,
  inspect,
  verifyNative,
  recent,
} from '../src/index.js';
import { decodeLedger } from '@stellarbooks-dev/stellar-ingest';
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
  expect(typeof snapshot.nativeUnits).toBe('bigint');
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

it('keeps signed suspense amounts exact and links them to their original posting', () => {
  const rawClaim = JSON.parse(
    readFileSync(
      new URL('../../../fixtures/data/captured/claimable_balance-5919620.json', import.meta.url),
      'utf8',
    ),
  ) as typeof fixture;
  const claim = capture(rawClaim.ledger.metadataXdr);
  const holder = 'GDKYN3E5DRQA37SE72FVIIXCKIS3N4AWHI65UQIYUOMWWQOGOBIDXSBJ';
  const original = inspect([claim], holder);
  expect(original.exceptions).toHaveLength(1);
  expect(original.exceptions[0]).toMatchObject({
    postingKey: original.entries[0]?.postingKey,
    suspenseUnits: -5000000n,
    hash: '712eca5acaeb961bb8b39cd9384f159f70571c387ab0b6a0e3a833ff532a594f',
  });
  const rows = original.exceptions.map((x) => ({ ...x, suspenseUnits: -9007199254740993n }));
  const csv = toCsv(rows, ['suspenseUnits']);
  expect(BigInt(csv.split('\r\n')[1]?.replaceAll('"', '') ?? '')).toBe(-9007199254740993n);
  expect(inspect([claim], holder).entries).toEqual(original.entries);
});

it('books the captured TESTUSD mint once against its trustline change', () => {
  const file = JSON.parse(
    readFileSync(new URL('../../../fixtures/data/sac-6467177.json', import.meta.url), 'utf8'),
  ) as typeof fixture;
  const mint = capture(file.ledger.metadataXdr);
  expect(mint.sequence).toBe(6467177);
  const tx = mint.transactions.find((t) => t.txIndex === 27);
  const recipient = 'GCPM6R2CZ7ZFAWWXRCVQ3T64TNRDNWNSE6O2665JA3BIDZI4MEOUWW4E';
  const asset = 'classic:TESTUSD:GDPV6HSAEQXS3SVTI7H3JL37Y24R6YNBG6C2LDTRMKWOHULTG3A7WAX5';
  expect(tx?.txHash).toBe('4f844cfb263bff04ea6ef4d3955b6cc4943b3b1152e45e5ddb93ad0f1561eeb4');
  expect(tx?.contractEvents).toContainEqual({
    type: 'mint',
    contractId: 'CAHB3HZOSCCMSPMQVQJRM6BLSSIFONUCABZ64QNHYFKAGTVO2JFESJVH',
    asset,
    to: recipient,
    amountUnits: 10000000000n,
  });
  expect(tx?.deltas).toContainEqual({
    wallet: recipient,
    asset,
    deltaUnits: 10000000000n,
    opIndex: 0,
  });
  const result = inspect([mint], recipient);
  expect(
    result.events.filter(
      (e) => e.source.txIndex === 27 && e.kind === 'transfer' && e.via === 'contract_mint',
    ),
  ).toHaveLength(1);
  expect(
    result.entries.filter(
      (e) => e.source?.txIndex === 27 && e.lines.some((l) => l.amount.asset === asset),
    ),
  ).toHaveLength(1);
  expect(result.matched).toBe(true);

  if (!tx) throw new Error('Missing mint');
  const altered = {
    ...mint,
    transactions: [
      { ...tx, deltas: tx.deltas.map((d) => ({ ...d, deltaUnits: d.deltaUnits + 1n })) },
    ],
  };
  expect(inspect([altered], recipient).exceptions).toMatchObject([{ asset, suspenseUnits: -1n }]);
  const failed = { ...mint, transactions: [{ ...tx, successful: false, deltas: [] }] };
  expect(inspect([failed], recipient).events.some((e) => e.kind === 'transfer')).toBe(false);
  expect(inspect([mint], recipient).entries).toEqual(result.entries);
});

it('books the captured RAIL burn once against its trustline change', () => {
  const file = JSON.parse(
    readFileSync(new URL('../../../fixtures/data/sac-6453293.json', import.meta.url), 'utf8'),
  ) as typeof fixture;
  const burn = capture(file.ledger.metadataXdr);
  expect(burn.sequence).toBe(6453293);
  const tx = burn.transactions.find((t) => t.txIndex === 19);
  const holder = 'GBWAQBXP3MSRKVEK5RUTTFBTI67EVF7C36QN7KFSSB5BIAI4X5YTHYYG';
  const asset = 'classic:RAIL:GD65W22MDFEQ6OA6QSRVLFEZX2NU5UCMY353SQ7E3CZTBM2SMICUG23Q';
  expect(tx?.txHash).toBe('5ef7c52e3ed3c9d4cd2bfa00281898e49dce091d5a1d55ede108a726d7dbf611');
  expect(tx?.contractEvents).toContainEqual({
    type: 'burn',
    contractId: 'CCSMCEZNZVGPBEOQG72F7FK7UYNFEMI4SVE4AIJ2BVDMHC6NPS3S6EI6',
    asset,
    from: holder,
    amountUnits: 2500000000n,
  });
  expect(tx?.deltas).toContainEqual({
    wallet: holder,
    asset,
    deltaUnits: -2500000000n,
    opIndex: 0,
  });
  const result = inspect([burn], holder);
  expect(
    result.events.filter(
      (e) => e.source.txIndex === 19 && e.kind === 'transfer' && e.via === 'contract_burn',
    ),
  ).toHaveLength(1);
  expect(
    result.entries.filter(
      (e) => e.source?.txIndex === 19 && e.lines.some((l) => l.amount.asset === asset),
    ),
  ).toHaveLength(1);
  expect(result.matched).toBe(true);

  if (!tx) throw new Error('Missing burn');
  const altered = {
    ...burn,
    transactions: [
      { ...tx, deltas: tx.deltas.map((d) => ({ ...d, deltaUnits: d.deltaUnits + 1n })) },
    ],
  };
  expect(inspect([altered], holder).exceptions).toMatchObject([{ asset, suspenseUnits: -1n }]);
  const failed = { ...burn, transactions: [{ ...tx, successful: false, deltas: [] }] };
  expect(inspect([failed], holder).events.some((e) => e.kind === 'transfer')).toBe(false);
  expect(inspect([burn], holder).entries).toEqual(result.entries);
});
