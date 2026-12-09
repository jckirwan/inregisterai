import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import postgres from 'postgres';
import { postgresStore } from '../src/postgres-store.ts';
import type { Store } from '../src/store.ts';

// What only PostgreSQL has to prove. The shared expectations every store meets are in store-contract.ts, and run
// against PostgreSQL from stores.test.ts. These run only when TEST_DATABASE_URL names a PostgreSQL database the tests
// may write to. Without it they pass and say so.
setDefaultTimeout(60_000);

const url = process.env['TEST_DATABASE_URL'] ?? '';
const run = Math.random().toString(36).slice(2, 8);
const stores: Store[] = [];
const tables: string[] = [];

afterAll(async () => {
  for (const store of stores) await store.close().catch(() => undefined);
  if (url !== '' && tables.length > 0) {
    const sql = postgres(url, { onnotice: () => undefined });
    for (const table of tables) await sql.unsafe(`drop table if exists ${table}`);
    await sql.end();
  }
});

const needs = (name: string, body: () => Promise<void>): void => {
  test(name, async () => {
    if (url === '') {
      console.warn(`SKIPPED "${name}": TEST_DATABASE_URL is not set`);
      return;
    }
    await body();
  });
};

describe('postgresStore (a real PostgreSQL)', () => {
  needs('tables made at the same moment do not clash', async () => {
    const table = `t_${run}_race`;
    tables.push(table);
    const made = await Promise.all([1, 2, 3, 4].map(() => postgresStore(url, table)));
    stores.push(...made);
    expect(made).toHaveLength(4);
  });

  needs('a table name that is not plain is refused', async () => {
    await expect(postgresStore(url, 'x; drop table y')).rejects.toThrow(/plain table name/);
  });

  needs('a bad address fails to connect with an error', async () => {
    await expect(postgresStore('postgres://nobody:x@127.0.0.1:1/none?connect_timeout=1')).rejects.toThrow();
  });
});
