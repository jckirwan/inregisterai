/**
 * The registry's stores in SQLite. No database server and no new dependency: they use the SQLite that comes with the
 * runtime. That is `node:sqlite` on Node 22.5 and later, and `bun:sqlite` on Bun. One tiny adapter hides the difference.
 *
 * The stores do the same job as the PostgreSQL ones, with the same tables and the same behaviour. Tables are made when
 * the store starts, if they are not there yet.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { addressToPath } from './address.ts';
import type { PathRules } from './address.ts';
import type { SealedStore } from './sealed.ts';
import type { AuthStore, ClientRecord, LoginBinding, Store, TokenRecord } from './store.ts';

type Value = string | number | null;
type Row = Record<string, Value>;

/** The few things the stores need from a SQLite database. */
interface Sqlite {
  exec(sql: string): void;
  run(sql: string, params?: readonly Value[]): void;
  all(sql: string, params?: readonly Value[]): Row[];
  /** Runs `body` as one transaction: all of it lands, or none of it. */
  transaction(body: () => void): void;
  close(): void;
}

interface Statement {
  run(...params: Value[]): unknown;
  all(...params: Value[]): unknown[];
}
interface Native {
  exec(sql: string): unknown;
  prepare(sql: string): Statement;
  close(): void;
}

function adapt(native: Native): Sqlite {
  return {
    exec: sql => void native.exec(sql),
    run: (sql, params = []) => void native.prepare(sql).run(...params),
    all: (sql, params = []) => native.prepare(sql).all(...params).map(row => ({ ...(row as Row) })),
    transaction(body) {
      native.exec('begin immediate');
      try {
        body();
        native.exec('commit');
      } catch (problem) {
        native.exec('rollback');
        throw problem;
      }
    },
    close: () => native.close(),
  };
}

/** Where a `sqlite:` address points: `sqlite:data/r.db`, `sqlite:C:/data/r.db`, `sqlite:///abs/r.db` or `sqlite::memory:`. */
export function sqlitePath(url: string, rules?: PathRules): string {
  return addressToPath(url, 'sqlite', rules);
}

async function openSqlite(path: string): Promise<Sqlite> {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  let native: Native;
  if (typeof Bun !== 'undefined') {
    // The name is held in a variable so that a build for Node does not try to bundle Bun's module.
    const name = 'bun:sqlite';
    const { Database } = (await import(name)) as { Database: new (path: string, options: { create: boolean }) => Native };
    native = new Database(path, { create: true });
  } else {
    try {
      const name = 'node:sqlite';
      const { DatabaseSync } = (await import(name)) as { DatabaseSync: new (path: string) => Native };
      native = new DatabaseSync(path);
    } catch (problem) {
      throw new Error(`SQLite needs Node 22.5 or later, or Bun. ${problem instanceof Error ? problem.message : String(problem)}`);
    }
  }
  const db = adapt(native);
  try {
    db.exec('pragma busy_timeout = 5000');
    if (path !== ':memory:') db.exec('pragma journal_mode = wal');
  } catch (problem) {
    db.close();
    throw problem;
  }
  return db;
}

async function openPrepared(url: string, statements: readonly string[]): Promise<Sqlite> {
  const db = await openSqlite(sqlitePath(url));
  try {
    for (const statement of statements) db.exec(statement);
  } catch (problem) {
    db.close();
    throw problem;
  }
  return db;
}

const marks = (count: number): string => Array.from({ length: count }, () => '?').join(', ');

/** A store in a SQLite file. The files are kept in one table, one row per file, with the file's path as its key. */
export async function sqliteStore(url: string): Promise<Store> {
  const db = await openPrepared(url, [`create table if not exists definition_files (path text primary key, content text, base text not null default '', version integer not null, "by" text, at text not null)`]);
  return {
    async load() {
      return db.all('select path, content, base, version, "by", at from definition_files order by path').map(row => ({
        path: String(row['path']),
        content: row['content'] === null ? null : String(row['content']),
        base: String(row['base']),
        version: Number(row['version']),
        ...(row['by'] === null ? {} : { by: String(row['by']) }),
        at: String(row['at']),
      }));
    },
    async save(files) {
      if (files.length === 0) return;
      db.transaction(() => {
        for (const file of files) {
          db.run(
            `insert into definition_files (path, content, base, version, "by", at) values (?, ?, ?, ?, ?, ?)
             on conflict (path) do update set content = excluded.content, base = excluded.base, version = excluded.version, "by" = excluded."by", at = excluded.at`,
            [file.path, file.content, file.base, file.version, file.by ?? null, file.at],
          );
        }
      });
    },
    async drop(paths) {
      if (paths.length > 0) db.run(`delete from definition_files where path in (${marks(paths.length)})`, paths);
    },
    async close() {
      db.close();
    },
  };
}

/**
 * Sign-in's store in a SQLite file, in three tables of their own: `auth_tokens`, `auth_clients` and `auth_logins`.
 * Expired tokens, and tools that never signed anyone in for a day, are cleared out when the store loads.
 */
export async function sqliteAuthStore(url: string): Promise<AuthStore> {
  const db = await openPrepared(url, [
    'create table if not exists auth_tokens (hash text primary key, kind text not null, login text not null, github_id integer not null, client_id text not null, family text not null, expires_at integer not null)',
    'create index if not exists auth_tokens_expires_at on auth_tokens (expires_at)',
    'create index if not exists auth_tokens_family on auth_tokens (family)',
    'create table if not exists auth_clients (client_id text primary key, redirect_uris text not null, name text not null, at integer not null, expires_at integer)',
    'create table if not exists auth_logins (login text primary key, github_id integer not null)',
  ]);
  return {
    async load() {
      const now = Date.now();
      db.run('delete from auth_tokens where expires_at <= ?', [now]);
      db.run('delete from auth_clients where expires_at <= ?', [now]);
      return {
        tokens: db.all('select hash, kind, login, github_id, client_id, family, expires_at from auth_tokens').map(
          (row): TokenRecord => ({ hash: String(row['hash']), kind: String(row['kind']) as TokenRecord['kind'], login: String(row['login']), githubId: Number(row['github_id']), clientId: String(row['client_id']), family: String(row['family']), expiresAt: Number(row['expires_at']) }),
        ),
        clients: db.all('select client_id, redirect_uris, name, at, expires_at from auth_clients').map(
          (row): ClientRecord => ({ clientId: String(row['client_id']), redirectUris: JSON.parse(String(row['redirect_uris'])) as string[], name: String(row['name']), at: Number(row['at']), ...(row['expires_at'] === null ? {} : { expiresAt: Number(row['expires_at']) }) }),
        ),
        bindings: db.all('select login, github_id from auth_logins').map((row): LoginBinding => ({ login: String(row['login']), githubId: Number(row['github_id']) })),
      };
    },
    async saveTokens(records) {
      if (records.length === 0) return;
      db.transaction(() => {
        for (const record of records) {
          db.run(
            `insert into auth_tokens (hash, kind, login, github_id, client_id, family, expires_at) values (?, ?, ?, ?, ?, ?, ?)
             on conflict (hash) do update set kind = excluded.kind, login = excluded.login, github_id = excluded.github_id, client_id = excluded.client_id, family = excluded.family, expires_at = excluded.expires_at`,
            [record.hash, record.kind, record.login, record.githubId, record.clientId, record.family, record.expiresAt],
          );
        }
      });
    },
    async dropTokens(hashes) {
      if (hashes.length > 0) db.run(`delete from auth_tokens where hash in (${marks(hashes.length)})`, hashes);
    },
    async saveClient({ clientId, redirectUris, name, at, expiresAt }) {
      db.run(
        `insert into auth_clients (client_id, redirect_uris, name, at, expires_at) values (?, ?, ?, ?, ?)
         on conflict (client_id) do update set redirect_uris = excluded.redirect_uris, name = excluded.name, at = excluded.at, expires_at = excluded.expires_at`,
        [clientId, JSON.stringify([...redirectUris]), name, at, expiresAt ?? null],
      );
    },
    async dropClients(ids) {
      if (ids.length > 0) db.run(`delete from auth_clients where client_id in (${marks(ids.length)})`, ids);
    },
    async saveBinding({ login, githubId }) {
      db.run('insert into auth_logins (login, github_id) values (?, ?) on conflict (login) do update set github_id = excluded.github_id', [login, githubId]);
    },
    async close() {
      db.close();
    },
  };
}

/** The gateway's sealed records in a SQLite file, one row for each registry, in a table of their own (record 0136). */
export async function sqliteSealedStore(url: string): Promise<SealedStore> {
  const db = await openPrepared(url, ['create table if not exists gateway_sealed (name text primary key, sealed text not null, at text not null)']);
  return {
    async load(name) {
      const row = db.all('select sealed from gateway_sealed where name = ?', [name])[0];
      return row === undefined ? undefined : String(row['sealed']);
    },
    async save(name, sealed) {
      db.run('insert into gateway_sealed (name, sealed, at) values (?, ?, ?) on conflict (name) do update set sealed = excluded.sealed, at = excluded.at', [name, sealed, new Date().toISOString()]);
    },
    async drop(name) {
      db.run('delete from gateway_sealed where name = ?', [name]);
    },
    async close() {
      db.close();
    },
  };
}
