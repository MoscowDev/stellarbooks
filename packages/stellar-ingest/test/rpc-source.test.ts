import { readFileSync } from 'node:fs';
import { Networks, rpc, xdr } from '@stellar/stellar-sdk';
import { afterEach, expect, it, vi } from 'vitest';
import { RpcLedgerSource, type LedgerCloseMetaRecord } from '../src/index.js';

const fixture = JSON.parse(
  readFileSync(new URL('../../../fixtures/data/testnet-ledger.json', import.meta.url), 'utf8'),
) as {
  ledger: { hash: string; sequence: number; ledgerCloseTime: string; metadataXdr: string };
};

function mockNetwork(passphrase: string = Networks.TESTNET) {
  const response: rpc.Api.GetNetworkResponse = { passphrase, protocolVersion: '25' };
  return vi.spyOn(rpc.Server.prototype, 'getNetwork').mockResolvedValue(response);
}

function source(): RpcLedgerSource {
  return new RpcLedgerSource({
    rpcUrl: 'https://example.invalid',
    network: 'testnet',
    networkPassphrase: Networks.TESTNET,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

it.each([
  [0, 100],
  [100.5, 101],
  [100, 99],
  [100, Infinity],
])('rejects invalid ledger range %s to %s before calling RPC', async (start, end) => {
  const getNetwork = mockNetwork();
  await expect(source().ledgers(start, end)[Symbol.asyncIterator]().next()).rejects.toThrow(
    'Expected an ordered range of positive ledger sequences',
  );
  expect(getNetwork).not.toHaveBeenCalled();
});

it.each([99, 101])('rejects first ledger %i when ledger 100 was requested', async (sequence) => {
  mockNetwork();
  vi.spyOn(rpc.Server.prototype, 'getLedgers').mockResolvedValue({
    ledgers: [{ sequence } as rpc.Api.GetLedgersResponse['ledgers'][number]],
    latestLedger: 105,
    latestLedgerCloseTime: 0,
    oldestLedger: 90,
    oldestLedgerCloseTime: 0,
    cursor: '',
  });
  await expect(source().ledgers(100, 105)[Symbol.asyncIterator]().next()).rejects.toThrow(
    `Expected ledger 100, received ${String(sequence)}`,
  );
});

it('rejects a truncated RPC range and a requested end beyond the provider tip', async () => {
  mockNetwork();
  vi.spyOn(rpc.Server.prototype, 'getLedgers').mockResolvedValue({
    ledgers: [],
    latestLedger: 105,
    latestLedgerCloseTime: 0,
    oldestLedger: 90,
    oldestLedgerCloseTime: 0,
    cursor: '',
  });
  await expect(source().ledgers(100)[Symbol.asyncIterator]().next()).rejects.toThrow(
    'Missing ledger 100',
  );
  await expect(source().ledgers(100, 106)[Symbol.asyncIterator]().next()).rejects.toThrow(
    'beyond the RPC tip',
  );
});

it('refuses an RPC server on a different network', async () => {
  mockNetwork(Networks.PUBLIC);
  const getLedgers = vi.spyOn(rpc.Server.prototype, 'getLedgers');
  await expect(source().ledgers(1)[Symbol.asyncIterator]().next()).rejects.toThrow(
    'network passphrase does not match',
  );
  expect(getLedgers).not.toHaveBeenCalled();
});

it('reports a gap after yielding the contiguous first page', async () => {
  mockNetwork();
  const { ledger } = fixture;
  const page = {
    latestLedger: ledger.sequence + 2,
    latestLedgerCloseTime: Number(ledger.ledgerCloseTime),
    oldestLedger: ledger.sequence,
    oldestLedgerCloseTime: Number(ledger.ledgerCloseTime),
    cursor: 'first-page',
  };
  const getLedgers = vi
    .spyOn(rpc.Server.prototype, 'getLedgers')
    .mockResolvedValueOnce({
      ...page,
      ledgers: [
        {
          hash: ledger.hash,
          sequence: ledger.sequence,
          ledgerCloseTime: ledger.ledgerCloseTime,
          headerXdr: {} as xdr.LedgerHeaderHistoryEntry,
          metadataXdr: xdr.LedgerCloseMeta.fromXdr(ledger.metadataXdr, 'base64'),
        },
      ],
    })
    .mockResolvedValueOnce({
      ...page,
      ledgers: [{ sequence: ledger.sequence + 2 } as rpc.Api.GetLedgersResponse['ledgers'][number]],
    });
  const records = source().ledgers(ledger.sequence)[Symbol.asyncIterator]();
  await expect(records.next()).resolves.toMatchObject({ value: { sequence: ledger.sequence } });
  await expect(records.next()).rejects.toThrow(
    `Expected ledger ${String(ledger.sequence + 1)}, received ${String(ledger.sequence + 2)}`,
  );
  expect(getLedgers).toHaveBeenNthCalledWith(2, {
    startLedger: ledger.sequence + 1,
    pagination: { limit: 2 },
  });
});

it('decodes a real ledger served through getLedgers', async () => {
  mockNetwork();
  const { ledger } = fixture;
  const getLedgers = vi.spyOn(rpc.Server.prototype, 'getLedgers').mockResolvedValue({
    ledgers: [
      {
        hash: ledger.hash,
        sequence: ledger.sequence,
        ledgerCloseTime: ledger.ledgerCloseTime,
        headerXdr: {} as xdr.LedgerHeaderHistoryEntry,
        metadataXdr: xdr.LedgerCloseMeta.fromXdr(ledger.metadataXdr, 'base64'),
      },
    ],
    latestLedger: ledger.sequence,
    latestLedgerCloseTime: Number(ledger.ledgerCloseTime),
    oldestLedger: ledger.sequence,
    oldestLedgerCloseTime: Number(ledger.ledgerCloseTime),
    cursor: '',
  });
  const records: LedgerCloseMetaRecord[] = [];
  for await (const record of source().ledgers(ledger.sequence, ledger.sequence)) {
    records.push(record);
  }
  expect(records).toHaveLength(1);
  expect(records[0]?.transactions).toHaveLength(25);
  expect(records[0]?.rawMetaXdr).toBe(ledger.metadataXdr);
  expect(getLedgers).toHaveBeenCalledExactlyOnceWith({
    startLedger: ledger.sequence,
    pagination: { limit: 1 },
  });
});
