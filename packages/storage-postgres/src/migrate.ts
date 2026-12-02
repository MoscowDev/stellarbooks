/**
 * Database migration runner for PostgreSQL.
 *
 * @module
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pool } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Runs the idempotent, numbered SQL migrations in order against a Postgres pool.
 *
 * @param pool - A connected pg Pool instance.
 */
export async function runMigrations(pool: Pool): Promise<void> {
  const directory = join(__dirname, '..', 'src', 'migrations');
  const migrations = readdirSync(directory)
    .filter((name) => /^\d{3}-[a-z0-9-]+\.sql$/.test(name))
    .sort();
  for (const migration of migrations) {
    await pool.query(readFileSync(join(directory, migration), 'utf8'));
  }
}
