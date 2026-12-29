/**
 * The registry's stores as plain JSON files in a folder: no database at all. Good for one small registry, and for
 * seeing exactly what is kept.
 *
 *   <dir>/definition/<one file per stored definition file>.json
 *   <dir>/auth/tokens.json, clients.json, logins.json   (one file per kind of sign-in record)
 *   <dir>/gateway/<one file per registry>.json           (the gateway's tokens, sealed, only with INREGISTER_TOKEN_KEY)
 *
 * Every write goes to a temporary file in the same folder and is then renamed over the real one, so a crash never
 * leaves half a file. One save writes all its files to temporary files first, then renames them into place.
 * One registry process should own a folder.
 */
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { addressToPath } from './address.ts';
import type { PathRules } from './address.ts';
import type { SealedStore } from './sealed.ts';
import type { AuthStore, ClientRecord, LoginBinding, Store, StoredFile, TokenRecord } from './store.ts';

/** Where a `file:` address points: `file:data/store`, `file:C:/data/store` or `file:///abs/store`. */
export function filePath(url: string, rules?: PathRules): string {
  return addressToPath(url, 'file', rules);
}

let counter = 0;

/**
 * Renames over an existing file. On Windows that can fail for a moment when something else (a virus scanner, an
 * indexer) has the file open, so one failure of that kind is waited out and tried again.
 */
function renameReplacing(from: string, to: string): void {
  try {
    renameSync(from, to);
  } catch (problem) {
    const code = (problem as { code?: string }).code;
    if (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES') throw problem;
    // A short, blocking wait: these writes are small and rare.
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    renameSync(from, to);
  }
}

/**
 * Writes several files so that either all of them land or none do, as far as a plain folder can: every file goes to
 * a temporary file first, and only when all of those are written are they renamed into place. A failure while
 * writing leaves the real files untouched. A crash in the middle of the renames can still leave some files new and
 * some old, because a folder has no way to rename many files at once.
 */
function writeAllAtomic(items: readonly { path: string; text: string }[]): void {
  const staged: { temp: string; path: string }[] = [];
  try {
    for (const { path, text } of items) {
      counter += 1;
      const temp = `${path}.${process.pid}.${counter}.tmp`;
      staged.push({ temp, path });
      writeFileSync(temp, text);
    }
    for (const { temp, path } of staged) renameReplacing(temp, path);
  } catch (problem) {
    for (const { temp } of staged) rmSync(temp, { force: true });
    throw problem;
  }
}

/** Writes a file whole or not at all. `mode` is who may read it, on a system that has such a thing. */
function writeAtomic(path: string, text: string, mode?: number): void {
  counter += 1;
  const temp = `${path}.${process.pid}.${counter}.tmp`;
  try {
    writeFileSync(temp, text, mode === undefined ? {} : { mode });
    renameReplacing(temp, path);
  } catch (problem) {
    rmSync(temp, { force: true });
    throw problem;
  }
}

function readJson<T>(path: string): T | undefined {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch (problem) {
    if ((problem as { code?: string }).code === 'ENOENT') return undefined;
    throw problem;
  }
}

/** Does one thing at a time, in the order asked. */
function queue(): <T>(job: () => T) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve();
  return job => {
    const run = last.then(job);
    last = run.catch(() => undefined);
    return run;
  };
}

/** A store of JSON files in `<dir>/definition`. A file's path is its name, with each slash written as %2F. */
export async function fileStore(url: string): Promise<Store> {
  const dir = join(filePath(url), 'definition');
  mkdirSync(dir, { recursive: true });
  const name = (path: string): string => join(dir, `${encodeURIComponent(path)}.json`);
  const once = queue();
  return {
    load: () =>
      once(() => {
        const files: StoredFile[] = [];
        for (const entry of readdirSync(dir)) {
          if (!entry.endsWith('.json')) continue;
          const file = readJson<StoredFile>(join(dir, entry));
          if (file !== undefined) files.push(file);
        }
        return files.sort((a, b) => a.path.localeCompare(b.path));
      }),
    save: files =>
      once(() => {
        // Turn every file into text first, so one that cannot be read fails before anything is written.
        const items = files.map(file => ({ path: name(file.path), text: `${JSON.stringify(file, null, 2)}\n` }));
        writeAllAtomic(items);
      }),
    drop: paths =>
      once(() => {
        for (const path of paths) rmSync(name(path), { force: true });
      }),
    close: () => once(() => undefined),
  };
}

/** Sign-in's store as three JSON files in `<dir>/auth`. Expired records are cleared out when the store loads. */
export async function fileAuthStore(url: string): Promise<AuthStore> {
  const dir = join(filePath(url), 'auth');
  mkdirSync(dir, { recursive: true });
  const once = queue();
  const table = <T>(kind: string): { read(): T[]; write(rows: readonly T[]): void } => ({
    read: () => readJson<T[]>(join(dir, `${kind}.json`)) ?? [],
    write: rows => writeAtomic(join(dir, `${kind}.json`), `${JSON.stringify(rows, null, 2)}\n`),
  });
  const tokens = table<TokenRecord>('tokens');
  const clients = table<ClientRecord>('clients');
  const logins = table<LoginBinding>('logins');
  return {
    load: () =>
      once(() => {
        const now = Date.now();
        const liveTokens = tokens.read().filter(token => token.expiresAt > now);
        const liveClients = clients.read().filter(client => client.expiresAt === undefined || client.expiresAt > now);
        tokens.write(liveTokens);
        clients.write(liveClients);
        return { tokens: liveTokens, clients: liveClients, bindings: logins.read() };
      }),
    saveTokens: records =>
      once(() => {
        if (records.length === 0) return;
        const kept = new Map(tokens.read().map(token => [token.hash, token]));
        for (const record of records) kept.set(record.hash, record);
        tokens.write([...kept.values()]);
      }),
    dropTokens: hashes =>
      once(() => {
        if (hashes.length > 0) tokens.write(tokens.read().filter(token => !hashes.includes(token.hash)));
      }),
    saveClient: client =>
      once(() => {
        clients.write([...clients.read().filter(other => other.clientId !== client.clientId), client]);
      }),
    dropClients: ids =>
      once(() => {
        if (ids.length > 0) clients.write(clients.read().filter(client => !ids.includes(client.clientId)));
      }),
    saveBinding: binding =>
      once(() => {
        logins.write([...logins.read().filter(other => other.login !== binding.login), binding]);
      }),
    close: () => once(() => undefined),
  };
}

/** The gateway's sealed records as JSON files in `<dir>/gateway`, one for each registry (record 0136). Only this user may read them. */
export async function fileSealedStore(url: string): Promise<SealedStore> {
  const dir = join(filePath(url), 'gateway');
  mkdirSync(dir, { recursive: true });
  const place = (name: string): string => join(dir, `${encodeURIComponent(name)}.json`);
  const once = queue();
  return {
    load: name => once(() => readJson<{ readonly sealed: string }>(place(name))?.sealed),
    save: (name, sealed) => once(() => writeAtomic(place(name), `${JSON.stringify({ name, sealed, at: new Date().toISOString() }, null, 2)}\n`, 0o600)),
    drop: name => once(() => rmSync(place(name), { force: true })),
    close: () => once(() => undefined),
  };
}
