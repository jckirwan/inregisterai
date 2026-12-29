/**
 * The registry's stores in PostgreSQL: the open-source way to keep accepted changes and sign-ins.
 *
 * They do the same job as the MongoDB stores in `store.ts`, with the same behaviour. Tables are made when the store
 * starts, if they are not there yet, so there is nothing to set up first and no migration tool.
 */
import postgres from 'postgres';
import type { Sql } from 'postgres';
import type { SealedStore } from './sealed.ts';
import type { AuthStore, ClientRecord, LoginBinding, Store, StoredFile, TokenRecord } from './store.ts';

/** A table name is put into the statement as an identifier, so it must be plain. */
function plain(name: string): string {
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(name)) throw new Error(`"${name}" is not a plain table name: use lower case letters, digits and underscores.`);
  return name;
}

function connect(url: string): Sql {
  // The server's notices (such as "table already exists, skipping") are not for a person running the registry.
  return postgres(url, { max: 4, connect_timeout: 10, idle_timeout: 60, onnotice: () => undefined });
}

/** Makes the tables once, even when two services start at the same moment. */
async function prepare(sql: Sql, statements: readonly string[]): Promise<void> {
  await sql.begin(async tx => {
    await tx`select pg_advisory_xact_lock(7311025)`;
    for (const statement of statements) await tx.unsafe(statement);
  });
}

/** Keeps the last of each key, so one statement never writes the same row twice. */
function lastOfEach<T>(items: readonly T[], key: (item: T) => string): T[] {
  const kept = new Map<string, T>();
  for (const item of items) kept.set(key(item), item);
  return [...kept.values()];
}

interface FileRow {
  readonly path: string;
  readonly content: string | null;
  readonly base: string;
  readonly version: number;
  readonly by: string | null;
  readonly at: string;
}

/**
 * A store in PostgreSQL. `url` is the usual connection string. The files are kept in one table, one row per file,
 * with the file's path as its key.
 */
export async function postgresStore(url: string, tableName = 'definition_files'): Promise<Store> {
  const table = plain(tableName);
  const sql = connect(url);
  try {
    await prepare(sql, [`create table if not exists ${table} (path text primary key, content text, base text not null default '', version integer not null, "by" text, at text not null)`]);
  } catch (problem) {
    await sql.end({ timeout: 1 }).catch(() => undefined);
    throw problem;
  }
  return {
    async load() {
      const rows = await sql<FileRow[]>`select path, content, base, version, "by", at from ${sql(table)} order by path`;
      return rows.map(({ by, ...rest }) => ({ ...rest, ...(by === null ? {} : { by }) }));
    },
    async save(files) {
      if (files.length === 0) return;
      const rows: FileRow[] = lastOfEach(files, file => file.path).map(file => ({ path: file.path, content: file.content, base: file.base, version: file.version, by: file.by ?? null, at: file.at }));
      // One insert statement is one transaction in PostgreSQL: every row lands, or none does.
      await sql`
        insert into ${sql(table)} ${sql(rows)}
        on conflict (path) do update set content = excluded.content, base = excluded.base, version = excluded.version, "by" = excluded."by", at = excluded.at`;
    },
    async drop(paths) {
      if (paths.length > 0) await sql`delete from ${sql(table)} where path in ${sql([...paths])}`;
    },
    async close() {
      await sql.end({ timeout: 5 });
    },
  };
}

interface TokenRow {
  readonly hash: string;
  readonly kind: 'access' | 'refresh' | 'spent';
  readonly login: string;
  readonly github_id: string | number;
  readonly client_id: string;
  readonly family: string;
  readonly expires_at: Date;
}

interface ClientRow {
  readonly client_id: string;
  readonly redirect_uris: string[];
  readonly name: string;
  readonly at: string | number;
  readonly expires_at: Date | null;
}

interface BindingRow {
  readonly login: string;
  readonly github_id: string | number;
}

/**
 * Sign-in's store in PostgreSQL, in three tables of their own: `auth_tokens` (one row per token hash), `auth_clients`
 * (a tool that registered) and `auth_logins` (the GitHub id each login was first seen with). Expired tokens, and tools
 * that never signed anyone in for a day, are cleared out when the service starts. It makes its own connection.
 */
export async function postgresAuthStore(url: string): Promise<AuthStore> {
  const sql = connect(url);
  try {
    await prepare(sql, [
      'create table if not exists auth_tokens (hash text primary key, kind text not null, login text not null, github_id bigint not null, client_id text not null, family text not null, expires_at timestamptz not null)',
      'create index if not exists auth_tokens_expires_at on auth_tokens (expires_at)',
      'create index if not exists auth_tokens_family on auth_tokens (family)',
      'create table if not exists auth_clients (client_id text primary key, redirect_uris text[] not null, name text not null, at bigint not null, expires_at timestamptz)',
      'create table if not exists auth_logins (login text primary key, github_id bigint not null)',
    ]);
  } catch (problem) {
    await sql.end({ timeout: 1 }).catch(() => undefined);
    throw problem;
  }
  return {
    async load() {
      await sql`delete from auth_tokens where expires_at <= now()`;
      await sql`delete from auth_clients where expires_at <= now()`;
      const tokens = await sql<TokenRow[]>`select hash, kind, login, github_id, client_id, family, expires_at from auth_tokens where expires_at > now()`;
      const clients = await sql<ClientRow[]>`select client_id, redirect_uris, name, at, expires_at from auth_clients`;
      const bindings = await sql<BindingRow[]>`select login, github_id from auth_logins`;
      return {
        tokens: tokens.map((row): TokenRecord => ({ hash: row.hash, kind: row.kind, login: row.login, githubId: Number(row.github_id), clientId: row.client_id, family: row.family, expiresAt: row.expires_at.getTime() })),
        clients: clients.map((row): ClientRecord => ({ clientId: row.client_id, redirectUris: [...row.redirect_uris], name: row.name, at: Number(row.at), ...(row.expires_at === null ? {} : { expiresAt: row.expires_at.getTime() }) })),
        bindings: bindings.map((row): LoginBinding => ({ login: row.login, githubId: Number(row.github_id) })),
      };
    },
    async saveTokens(records) {
      if (records.length === 0) return;
      const rows = lastOfEach(records, record => record.hash).map(record => ({ hash: record.hash, kind: record.kind, login: record.login, github_id: record.githubId, client_id: record.clientId, family: record.family, expires_at: new Date(record.expiresAt) }));
      await sql`
        insert into auth_tokens ${sql(rows)}
        on conflict (hash) do update set kind = excluded.kind, login = excluded.login, github_id = excluded.github_id, client_id = excluded.client_id, family = excluded.family, expires_at = excluded.expires_at`;
    },
    async dropTokens(hashes) {
      if (hashes.length > 0) await sql`delete from auth_tokens where hash in ${sql([...hashes])}`;
    },
    async saveClient({ clientId, redirectUris, name, at, expiresAt }) {
      const expires = expiresAt === undefined ? null : new Date(expiresAt);
      await sql`
        insert into auth_clients (client_id, redirect_uris, name, at, expires_at) values (${clientId}, ${[...redirectUris]}::text[], ${name}, ${at}, ${expires})
        on conflict (client_id) do update set redirect_uris = excluded.redirect_uris, name = excluded.name, at = excluded.at, expires_at = excluded.expires_at`;
    },
    async dropClients(ids) {
      if (ids.length > 0) await sql`delete from auth_clients where client_id in ${sql([...ids])}`;
    },
    async saveBinding({ login, githubId }) {
      await sql`insert into auth_logins (login, github_id) values (${login}, ${githubId}) on conflict (login) do update set github_id = excluded.github_id`;
    },
    async close() {
      await sql.end({ timeout: 5 });
    },
  };
}

/**
 * The gateway's sealed records in PostgreSQL, one row for each registry, in a table of their own (record 0136). It makes
 * its own connection.
 */
export async function postgresSealedStore(url: string, tableName = 'gateway_sealed'): Promise<SealedStore> {
  const table = plain(tableName);
  const sql = connect(url);
  try {
    await prepare(sql, [`create table if not exists ${table} (name text primary key, sealed text not null, at text not null)`]);
  } catch (problem) {
    await sql.end({ timeout: 1 }).catch(() => undefined);
    throw problem;
  }
  return {
    async load(name) {
      const rows = await sql<{ readonly sealed: string }[]>`select sealed from ${sql(table)} where name = ${name}`;
      return rows[0]?.sealed;
    },
    async save(name, sealed) {
      await sql`insert into ${sql(table)} (name, sealed, at) values (${name}, ${sealed}, ${new Date().toISOString()}) on conflict (name) do update set sealed = excluded.sealed, at = excluded.at`;
    },
    async drop(name) {
      await sql`delete from ${sql(table)} where name = ${name}`;
    },
    async close() {
      await sql.end({ timeout: 5 });
    },
  };
}
