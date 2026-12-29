#!/usr/bin/env node
import { runPaymentDemo } from './payment-demo.js';

import { readFileSync } from 'node:fs';
import type { IssuedSnapshot } from '@stellarbooks-dev/sdk';
import { trialBalance, toJson } from '@stellarbooks-dev/reports';

function json(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}
function output(value: object) {
  process.stdout.write(toJson(value) + '\n');
}
const args = process.argv.slice(2);
const usage = `Usage: stellarbooks demo [--mismatch]
  ingest FILE WALLET | reconcile FILE WALLET OPENING CLOSING
  snapshot WALLET [CODE ISSUER] | register NAME | report BOOK_ID`;
if (args.length === 0 || (args.length === 1 && args[0] === '--help')) {
  process.stdout.write(usage + '\n');
} else if (
  args[0] === 'demo' &&
  (args.length === 1 || (args.length === 2 && args[1] === '--mismatch'))
) {
  try {
    const { output, matched } = runPaymentDemo(args[1] === '--mismatch');
    process.stdout.write(output + '\n');
    if (!matched) process.exitCode = 1;
  } catch {
    process.stderr.write('The offline payment demo failed.\n');
    process.exitCode = 1;
  }
} else {
  const [command, arg, wallet, third, fourth] = args;
  try {
    if (command === 'register' || command === 'report') {
      if (!arg || args.length !== 2 || (command === 'report' && !/^[1-9]\d*$/.test(arg))) {
        process.stderr.write(usage + '\n');
        process.exitCode = 2;
      } else {
        const { Pool } = await import('pg');
        const { registerBook, runMigrations, createPostgresRepository } =
          await import('@stellarbooks/storage-postgres');
        const { freelancerTemplate } = await import('@stellarbooks-dev/core');
        const connectionString = process.env['DATABASE_URL'];
        if (!connectionString) throw new Error('DATABASE_URL required');
        const pool = new Pool({ connectionString });
        try {
          if (command === 'register') {
            await runMigrations(pool);
            output({
              bookId: await registerBook(pool, arg, 'testnet', freelancerTemplate().chart),
            });
          } else {
            if (!(await pool.query('SELECT id FROM book WHERE id=$1', [arg])).rowCount)
              throw new Error('Unknown book');
            output(trialBalance(await createPostgresRepository(pool).getEntries(Number(arg))));
          }
        } finally {
          await pool.end();
        }
      }
    } else {
      const { capture, inspect, verifyNative, verifyIssued, issuedSnapshot, nativeSnapshot } =
        await import('@stellarbooks-dev/sdk');
      if (
        command === 'snapshot' &&
        arg &&
        (args.length === 2 || (args.length === 4 && wallet && third))
      ) {
        output(
          wallet && third ? await issuedSnapshot(arg, wallet, third) : await nativeSnapshot(arg),
        );
      } else if (
        arg &&
        wallet &&
        ((command === 'ingest' && args.length === 3) ||
          (command === 'reconcile' && third && fourth && args.length === 5))
      ) {
        const fixture = json(arg) as { ledger: { metadataXdr: string } };
        const report = inspect([capture(fixture.ledger.metadataXdr)], wallet);
        if (third && fourth) {
          const read = (file: string) => {
            const value = json(file) as Omit<IssuedSnapshot, 'units'> & { units: string | null };
            if (
              value.units !== null &&
              (typeof value.units !== 'string' || !/^\d+$/.test(value.units))
            )
              throw new Error('Invalid units');
            return { ...value, units: value.units === null ? null : BigInt(value.units) };
          };
          const a = read(third),
            b = read(fourth);
          const issued = Object.hasOwn(a, 'asset') || Object.hasOwn(b, 'asset');
          const native = (s: typeof a) => {
            if (s.units === null || (Object.hasOwn(s, 'network') && s.network !== 'testnet'))
              throw new Error('Invalid native snapshot');
            return { ...s, units: s.units };
          };
          const result = issued
            ? verifyIssued(report, a, b)
            : verifyNative(report, native(a), native(b));
          output(result);
          if (!result.matched) process.exitCode = 1;
        } else output(report);
      } else {
        process.stderr.write(usage + '\n');
        process.exitCode = 2;
      }
    }
  } catch {
    process.stderr.write('Command failed. Check inputs, RPC or DATABASE_URL.\n');
    process.exitCode = 1;
  }
}
