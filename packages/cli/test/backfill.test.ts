import { freelancerTemplate } from '@stellarbooks-dev/core';
import { createInMemoryRepository } from '@stellarbooks/storage-postgres';
import { expect, it, vi } from 'vitest';
import { backfill, type BackfillOptions } from '../src/index.js';

const { chart, ruleSet } = freelancerTemplate();

function setup(): BackfillOptions {
  return {
    source: {
      // eslint-disable-next-line @typescript-eslint/require-await -- Simulate an in-memory ledger source.
      async *ledgers(start, end) {
        for (let sequence = start; sequence <= (end ?? start); sequence++) {
          yield {
            sequence,
            network: 'testnet',
            ledgerCloseTime: '2026-11-18T13:21:34.000Z',
            transactions: [],
          };
        }
      },
    },
    repository: createInMemoryRepository(),
    bookId: 1,
    network: 'testnet',
    startLedger: 100,
    endLedger: 102,
    ruleSet,
    mapping: { chart, trackedWallets: new Set() },
  };
}

it('commits empty ledgers, resumes after an interruption, and skips a completed range', async () => {
  const options = setup();
  const repository = options.repository;
  const original = repository.postEntries.bind(repository);
  const post = vi.spyOn(repository, 'postEntries');
  const read = vi.spyOn(options.source, 'ledgers');
  post.mockImplementationOnce(original).mockRejectedValueOnce(new Error('Connection lost'));
  await expect(backfill(options)).rejects.toThrow('Connection lost');
  expect(await repository.getCheckpoint(1)).toBe(100);

  await backfill(options);
  expect(read.mock.calls).toEqual([
    [100, 102],
    [101, 102],
  ]);
  expect(await repository.getCheckpoint(1)).toBe(102);
  await backfill(options);
  expect(read).toHaveBeenCalledTimes(2);
});

it('reports a missing ledger and refuses to jump past the checkpoint', async () => {
  const options = setup();
  const original = options.source.ledgers.bind(options.source);
  vi.spyOn(options.source, 'ledgers').mockImplementation((start) => original(start, start));
  await expect(backfill(options)).rejects.toThrow('Missing ledger 101');
  expect(await options.repository.getCheckpoint(1)).toBe(100);
  await expect(backfill({ ...options, startLedger: 102 })).rejects.toThrow('ledger 101 is next');
});

it('rejects out-of-order data before advancing the book checkpoint', async () => {
  const options = setup();
  const original = options.source.ledgers.bind(options.source);
  vi.spyOn(options.source, 'ledgers').mockImplementation((start, end) => original(start + 1, end));
  await expect(backfill(options)).rejects.toThrow('Unexpected ledger 101 while reading from 100');
  expect(await options.repository.getCheckpoint(1)).toBeNull();
});

it('rejects a ledger from a different network before posting any entries', async () => {
  const options = setup();
  const post = vi.spyOn(options.repository, 'postEntries');
  await expect(backfill({ ...options, network: 'pubnet' })).rejects.toThrow(
    'belongs to network "testnet", expected "pubnet"',
  );
  expect(post).not.toHaveBeenCalled();
  expect(await options.repository.getCheckpoint(1)).toBeNull();
});
