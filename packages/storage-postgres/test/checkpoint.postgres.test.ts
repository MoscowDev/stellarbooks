import { randomUUID } from 'node:crypto';
import {
  freelancerTemplate,
  amount,
  NATIVE_ASSET,
  reverseEntry,
  type JournalEntry,
} from '@stellarbooks-dev/core';
import { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  registerBook,
  createInMemoryRepository,
  createPostgresRepository,
  runMigrations,
} from '../src/index.js';

const connectionString = process.env['STELLARBOOKS_TEST_DATABASE_URL'] ?? '';

describe.skipIf(connectionString === '')('PostgreSQL posting checkpoints', () => {
  it('commits concurrent replays once and rolls back journal and checkpoint on failure', async () => {
    const schema = 'stellarbooks_test_' + randomUUID().replaceAll('-', '');
    const admin = new Pool({ connectionString });
    const pool = new Pool({ connectionString, options: '-c search_path=' + schema });
    try {
      await admin.query('CREATE SCHEMA ' + schema);
      await runMigrations(pool);
      const { chart } = freelancerTemplate();
      const register = () => registerBook(pool, 'Test', 'testnet', chart);
      const [first, second] = await Promise.all([register(), register()]);
      expect(first).toBe(second);
      await expect(
        registerBook(pool, 'Test', 'testnet', {
          ...chart,
          accounts: chart.accounts.map((a) => ({ ...a, name: a.name + ' changed' })),
        }),
      ).rejects.toThrow(/differs/);
      expect(await register()).toBe(first);
      const book = await pool.query<{ id: number }>(
        "INSERT INTO book (name, network) VALUES ('Integration test', 'offline') RETURNING id",
      );
      const bookId = book.rows[0]?.id;
      if (bookId === undefined) throw new Error('Missing integration test book');
      const repo = createPostgresRepository(pool);
      const entry: JournalEntry = {
        postingKey: 'manual/test',
        sourceKey: 'manual/test',
        date: '2026-11-18T00:00:00Z',
        description: 'Integration test opening balance',
        source: {
          network: 'offline',
          ledger: 100,
          txIndex: 0,
          txHash: 'a'.repeat(64),
          stage: 'operation',
          opIndex: 0,
          eventIndex: 0,
        },
        lines: [
          { account: '1000', amount: amount(NATIVE_ASSET, 1n), wallet: 'wallet-a' },
          { account: '3000', amount: amount(NATIVE_ASSET, -1n) },
        ],
      };
      const results = await Promise.all([
        repo.postEntries(bookId, [entry], 100),
        repo.postEntries(bookId, [entry], 100),
      ]);
      expect(results.map(({ posted }) => posted).sort()).toEqual([0, 1]);
      const invalid = {
        ...entry,
        postingKey: 'manual/unbalanced',
        lines: [...entry.lines, { account: '1000', amount: amount(NATIVE_ASSET, 1n) }],
      };
      await expect(repo.postEntries(bookId, [invalid], 101)).rejects.toThrow('does not balance');
      expect(await repo.getCheckpoint(bookId)).toBe(100);
      expect((await repo.getEntries(bookId)).map(({ postingKey }) => postingKey)).toEqual([
        entry.postingKey,
      ]);

      await Promise.all([
        repo.closePeriod(bookId, '2026-11', entry.date),
        repo.closePeriod(bookId, '2026-11', entry.date),
      ]);
      const periods = await pool.query("SELECT id FROM period WHERE name = '2026-11'");
      expect(periods.rowCount).toBe(1);
      await expect(
        repo.postEntries(bookId, [{ ...entry, postingKey: 'manual/late' }], 102),
      ).rejects.toThrow('Cannot post into closed period');
      expect(await repo.getCheckpoint(bookId)).toBe(100);
      expect(await repo.postEntries(bookId, [entry])).toEqual({ posted: 0, duplicates: 1 });
      await expect(
        pool.query(
          `INSERT INTO journal_line (entry_id, account_code, asset_id, units)
         SELECT id, '1000', 'native', 1 FROM journal_entry WHERE posting_key = $1`,
          [entry.postingKey],
        ),
      ).rejects.toThrow('sealed or missing');
      const reversal = reverseEntry(entry, {
        date: '2026-11-19T00:00:00Z',
        reason: 'Test correction',
      });
      await repo.postEntries(bookId, [reversal]);
      const journal = await repo.getEntries(bookId);
      expect(journal[0]?.source).toEqual(entry.source);
      expect(journal[1]?.reverses).toBe(entry.postingKey);

      await runMigrations(pool);
      const secondBook = await pool.query<{ id: number }>(
        "INSERT INTO book (name, network) VALUES ('Second book', 'offline') RETURNING id",
      );
      const secondBookId = secondBook.rows[0]?.id;
      if (secondBookId === undefined) throw new Error('Missing second test book');
      await expect(repo.postEntries(secondBookId, [reversal])).rejects.toThrow(
        'Reversal target is missing from this book',
      );
      expect(await repo.postEntries(secondBookId, [entry, reversal])).toEqual({
        posted: 2,
        duplicates: 0,
      });
      expect(await repo.postEntries(secondBookId, [entry])).toEqual({ posted: 0, duplicates: 1 });
      const changed = {
        ...entry,
        lines: [
          { account: '1000', amount: amount(NATIVE_ASSET, 2n), wallet: 'wallet-a' },
          { account: '3000', amount: amount(NATIVE_ASSET, -2n) },
        ],
      };
      await expect(repo.postEntries(bookId, [changed], 101)).rejects.toThrow(
        'Replay changed journal entry',
      );
      expect(await repo.getCheckpoint(bookId)).toBe(100);
      const memory = createInMemoryRepository();
      await memory.postEntries(bookId, [entry, reversal]);
      const matchingFilters = [
        { fromLedger: 100, toLedger: 100 },
        { accountCode: '3000', wallet: 'wallet-a', fromLedger: 100 },
      ];
      for (const options of matchingFilters) {
        const expected = await memory.getEntries(bookId, options);
        expect(expected).toHaveLength(1);
        const actual = await repo.getEntries(bookId, options);
        expect(actual.map(({ postingKey, lines }) => ({ postingKey, lines }))).toEqual(
          expected.map(({ postingKey, lines }) => ({ postingKey, lines })),
        );
      }
      for (const options of [
        { fromLedger: 101 },
        { toLedger: 99 },
        { accountCode: 'missing' },
        { wallet: 'missing' },
      ]) {
        expect(await repo.getEntries(bookId, options)).toEqual([]);
        expect(await memory.getEntries(bookId, options)).toEqual([]);
      }
      const legacy = {
        ...entry,
        postingKey: 'manual/legacy',
        sourceKey: 'manual/legacy',
        date: '2026-11-20T00:00:00Z',
        lines: [
          { account: '1000', amount: amount(NATIVE_ASSET, 1n), note: '' },
          { account: '3000', amount: amount(NATIVE_ASSET, -1n) },
        ],
      };
      const legacyClient = await pool.connect();
      try {
        await legacyClient.query('BEGIN');
        const header = await legacyClient.query<{ id: string }>(
          `INSERT INTO journal_entry (book_id, posting_key, source_key, entry_date, description, source_position)
           VALUES ($1, $2, $2, $3, $4, $5) RETURNING id`,
          [bookId, legacy.postingKey, legacy.date, legacy.description, legacy.source],
        );
        const legacyId = header.rows[0]?.id;
        if (legacyId === undefined) throw new Error('Missing legacy entry ID');
        await legacyClient.query(
          `INSERT INTO journal_line (entry_id, account_code, asset_id, units, note)
           VALUES ($1, '1000', 'native', 1, ''), ($1, '3000', 'native', -1, NULL)`,
          [legacyId],
        );
        await legacyClient.query('COMMIT');
      } catch (error) {
        await legacyClient.query('ROLLBACK');
        throw error;
      } finally {
        legacyClient.release();
      }
      expect(await repo.postEntries(bookId, [legacy])).toEqual({ posted: 0, duplicates: 1 });
      await expect(
        repo.postEntries(bookId, [{ ...legacy, description: 'Changed legacy entry' }]),
      ).rejects.toThrow('Replay changed journal entry');
    } finally {
      try {
        await pool.end();
        await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      } finally {
        await admin.end();
      }
    }
  });
});
