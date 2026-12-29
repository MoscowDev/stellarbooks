import { mapEvents, type MappingContext, type RuleSet } from '@stellarbooks-dev/core';
import { extractEvents, type LedgerSource } from '@stellarbooks-dev/stellar-ingest';
import type { JournalRepository } from '@stellarbooks/storage-postgres';

/** Inputs for a bounded, resumable journal backfill. */
export interface BackfillOptions {
  readonly source: LedgerSource;
  readonly repository: Pick<JournalRepository, 'getCheckpoint' | 'postEntries'>;
  readonly bookId: number;
  readonly network: string;
  readonly startLedger: number;
  readonly endLedger: number;
  readonly ruleSet: RuleSet;
  readonly mapping: MappingContext;
}

/** Resumes after the saved checkpoint and commits complete ledgers individually. */
export async function backfill({
  source,
  repository,
  bookId,
  network,
  startLedger,
  endLedger,
  ruleSet,
  mapping,
}: BackfillOptions): Promise<void> {
  if (
    !Number.isInteger(startLedger) ||
    !Number.isInteger(endLedger) ||
    startLedger < 1 ||
    endLedger < startLedger ||
    endLedger > 2147483647
  ) {
    throw new RangeError('Expected a valid inclusive ledger range');
  }

  const checkpoint = await repository.getCheckpoint(bookId);
  let next = checkpoint === null ? startLedger : checkpoint + 1;
  if (next < startLedger) {
    throw new Error(
      `Backfill starts at ledger ${String(startLedger)}, but ledger ${String(next)} is next`,
    );
  }
  if (next > endLedger) return;

  for await (const ledger of source.ledgers(next, endLedger)) {
    if (ledger.sequence !== next || next > endLedger) {
      throw new Error(
        `Unexpected ledger ${String(ledger.sequence)} while reading from ${String(next)} through ${String(endLedger)}`,
      );
    }
    if (ledger.network !== network) {
      throw new Error(
        `Ledger ${String(next)} belongs to network "${ledger.network}", expected "${network}"`,
      );
    }
    const result = mapEvents(extractEvents(ledger, mapping.trackedWallets), ruleSet, mapping);
    if (result.failures.length > 0 || result.unmatched.length > 0) {
      throw new Error(`Could not map all events for ledger ${String(next)}`);
    }
    await repository.postEntries(bookId, result.entries, next);
    next++;
  }
  if (next <= endLedger) throw new Error(`Missing ledger ${String(next)} in backfill`);
}
