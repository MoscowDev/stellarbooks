import type { Pool } from 'pg';
import { createChart, type ChartOfAccounts } from '@stellarbooks-dev/core';

/** Register a named book and its complete chart atomically. Replays must agree. */
export async function registerBook(
  pool: Pool,
  name: string,
  network: string,
  input: ChartOfAccounts,
): Promise<number> {
  if (!name.trim() || !network.trim()) throw new Error('Book name and network required');
  const chart = createChart(input.accounts, input.system);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query<{ id: number }>(
      `INSERT INTO book(name,network,system_accounts) VALUES($1,$2,$3)
 ON CONFLICT(network,name) WHERE system_accounts IS NOT NULL DO NOTHING RETURNING id`,
      [name, network, chart.system],
    );
    let id = result.rows[0]?.id;
    if (id !== undefined) {
      for (const a of chart.accounts)
        await client.query(
          'INSERT INTO ledger_account(book_id,code,name,type,parent_code,description) VALUES($1,$2,$3,$4,$5,$6)',
          [id, a.code, a.name, a.type, a.parent, a.description],
        );
    } else {
      const existing = await client.query<{ id: number }>(
        `SELECT id FROM book WHERE name=$1 AND network=$2 AND system_accounts=$3
 AND (SELECT jsonb_agg(jsonb_build_array(code,name,type,parent_code,description) ORDER BY id) FROM ledger_account WHERE book_id=book.id)=$4::jsonb FOR UPDATE`,
        [
          name,
          network,
          chart.system,
          JSON.stringify(
            chart.accounts.map((a) => [a.code, a.name, a.type, a.parent, a.description]),
          ),
        ],
      );
      id = existing.rows[0]?.id;
      if (id === undefined) throw new Error('Registered chart differs');
    }
    await client.query('COMMIT');
    return id;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
