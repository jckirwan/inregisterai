/**
 * Opening the stores a database choice names: by the scheme of its address, or through a module of the owner's own.
 */
import { createRequire } from 'node:module';
import { isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileAuthStore, fileStore } from './file-store.ts';
import { postgresAuthStore, postgresStore } from './postgres-store.ts';
import { sqliteAuthStore, sqliteStore } from './sqlite-store.ts';
import { mongoAuthStore, mongoStore } from './store.ts';
import type { AuthStore, Store, StoreModule } from './store.ts';

/** Where a hosted registry keeps what is registered. */
export type Database =
  | { readonly kind: 'postgres' | 'mongodb' | 'sqlite' | 'files'; readonly url: string }
  | { readonly kind: 'module'; readonly url: string; readonly module: string }
  | { readonly kind: 'memory' };

export const SCHEMES = 'postgres:// or postgresql://, mongodb:// or mongodb+srv://, sqlite:<path>, file:<folder>';

/** What the address names, by its scheme. Anything else is `undefined`. */
export function kindOfAddress(url: string): 'postgres' | 'mongodb' | 'sqlite' | 'files' | undefined {
  if (/^postgres(ql)?:\/\//i.test(url)) return 'postgres';
  if (/^mongodb(\+srv)?:\/\//i.test(url)) return 'mongodb';
  if (/^sqlite:/i.test(url)) return 'sqlite';
  if (/^file:/i.test(url)) return 'files';
  return undefined;
}

/** A person-readable name for logs. */
export function describeDatabase(database: Database): string {
  switch (database.kind) {
    case 'postgres':
      return 'PostgreSQL';
    case 'mongodb':
      return 'MongoDB';
    case 'sqlite':
      return 'SQLite';
    case 'files':
      return 'JSON files';
    case 'module':
      return `the store module ${database.module}`;
    case 'memory':
      return 'memory';
  }
}

/** Loads the owner's store module, resolving a relative path or a package name from the folder the process runs in. */
export async function loadStoreModule(name: string, cwd: string = process.cwd()): Promise<StoreModule> {
  let target: string;
  if (name.startsWith('file:')) target = name;
  else if (name.startsWith('.') || isAbsolute(name)) target = pathToFileURL(resolve(cwd, name)).href;
  else {
    try {
      target = pathToFileURL(createRequire(join(cwd, 'noop.js')).resolve(name)).href;
    } catch {
      target = name;
    }
  }
  let loaded: Record<string, unknown>;
  try {
    loaded = (await import(target)) as Record<string, unknown>;
  } catch (problem) {
    throw new Error(`INREGISTER_STORE_MODULE could not load "${name}": ${problem instanceof Error ? problem.message : String(problem)}`);
  }
  // A module written as CommonJS arrives with its exports under `default`.
  const source = typeof loaded['openStore'] === 'function' ? loaded : ((loaded['default'] ?? {}) as Record<string, unknown>);
  const openStore = source['openStore'];
  const openAuthStore = source['openAuthStore'];
  if (typeof openStore !== 'function' || typeof openAuthStore !== 'function') {
    throw new Error(`INREGISTER_STORE_MODULE "${name}" must export both openStore(url) and openAuthStore(url). See packages/service/STORES.md.`);
  }
  return { openStore: openStore as StoreModule['openStore'], openAuthStore: openAuthStore as StoreModule['openAuthStore'] };
}

export interface Opened {
  /** The store for accepted changes, or `undefined` when nothing is kept. */
  readonly store: Store | undefined;
  /** Opens the sign-in store on the same database, or `undefined` when nothing is kept. */
  readonly openAuth: (() => Promise<AuthStore>) | undefined;
}

/** Opens the store the database names. For a module, the module is loaded first, so a bad one stops the start-up early. */
export async function openDatabase(database: Database): Promise<Opened> {
  switch (database.kind) {
    case 'postgres':
      return { store: await postgresStore(database.url), openAuth: () => postgresAuthStore(database.url) };
    case 'mongodb':
      return { store: await mongoStore(database.url), openAuth: () => mongoAuthStore(database.url) };
    case 'sqlite':
      return { store: await sqliteStore(database.url), openAuth: () => sqliteAuthStore(database.url) };
    case 'files':
      return { store: await fileStore(database.url), openAuth: () => fileAuthStore(database.url) };
    case 'module': {
      const loaded = await loadStoreModule(database.module);
      return { store: await loaded.openStore(database.url), openAuth: () => loaded.openAuthStore(database.url) };
    }
    case 'memory':
      return { store: undefined, openAuth: undefined };
  }
}
