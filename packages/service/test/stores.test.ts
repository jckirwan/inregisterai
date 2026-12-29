import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, relative, resolve, win32 } from 'node:path';
import postgres from 'postgres';
import { fileAuthStore, fileSealedStore, fileStore, filePath } from '../src/file-store.ts';
import { postgresAuthStore, postgresSealedStore, postgresStore } from '../src/postgres-store.ts';
import { MemorySealedStore } from '../src/sealed.ts';
import { chooseDatabase } from '../src/serve.ts';
import { sqliteAuthStore, sqlitePath, sqliteSealedStore, sqliteStore } from '../src/sqlite-store.ts';
import { MemoryAuthStore, MemoryStore } from '../src/store.ts';
import { kindOfAddress, loadStoreModule, openDatabase } from '../src/stores.ts';
import { authStoreContract, sealedStoreContract, storeContract } from './store-contract.ts';

setDefaultTimeout(60_000);

const tmp = mkdtempSync(join(tmpdir(), 'inregister-stores-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const memory = new Map<string, MemoryStore>();
const memoryAuth = new Map<string, MemoryAuthStore>();
storeContract('memory', {
  open: async key => {
    const store = memory.get(key) ?? new MemoryStore();
    memory.set(key, store);
    return store;
  },
});
authStoreContract('memory', {
  open: async key => {
    const store = memoryAuth.get(key) ?? new MemoryAuthStore();
    memoryAuth.set(key, store);
    return store;
  },
  clearsExpired: false,
});

const memorySealed = new Map<string, MemorySealedStore>();
sealedStoreContract('memory', {
  open: async key => {
    const store = memorySealed.get(key) ?? new MemorySealedStore();
    memorySealed.set(key, store);
    return store;
  },
});

storeContract('sqlite', { open: key => sqliteStore(`sqlite:${join(tmp, `${key}.db`)}`), closeFails: true });
authStoreContract('sqlite', { open: key => sqliteAuthStore(`sqlite:${join(tmp, `${key}-auth.db`)}`) });
sealedStoreContract('sqlite', { open: key => sqliteSealedStore(`sqlite:${join(tmp, `${key}-sealed.db`)}`) });

storeContract('files', { open: key => fileStore(`file:${join(tmp, key)}`) });
authStoreContract('files', { open: key => fileAuthStore(`file:${join(tmp, `${key}-auth`)}`) });
sealedStoreContract('files', { open: key => fileSealedStore(`file:${join(tmp, `${key}-sealed`)}`) });

// A store module: the same stores, reached through INREGISTER_STORE_MODULE.
const PLUGIN = join(import.meta.dir, 'plugin-store.ts');
const throughModule = async (key: string) => openDatabase(chooseDatabase({ DATABASE_URL: `anything://${key}`, INREGISTER_STORE_MODULE: PLUGIN }));
storeContract('store module', {
  open: async key => {
    const { store } = await throughModule(key);
    if (store === undefined) throw new Error('The module gave no store.');
    return store;
  },
});
authStoreContract('store module', {
  open: async key => {
    const { openAuth } = await throughModule(key);
    if (openAuth === undefined) throw new Error('The module gave no sign-in store.');
    return openAuth();
  },
  clearsExpired: false,
});

sealedStoreContract('store module', {
  open: async key => {
    const { openSealed } = await throughModule(key);
    if (openSealed === undefined) throw new Error('The module gave no sealed store.');
    return openSealed();
  },
});

// PostgreSQL runs only when TEST_DATABASE_URL names a database the tests may write to.
const url = process.env['TEST_DATABASE_URL'] ?? '';
const tables: string[] = [];
afterAll(async () => {
  if (url === '' || tables.length === 0) return;
  const sql = postgres(url, { onnotice: () => undefined });
  for (const table of tables) await sql.unsafe(`drop table if exists ${table}`);
  await sql.end();
});
const pgWhy = (): string | undefined => (url === '' ? 'TEST_DATABASE_URL is not set' : undefined);
storeContract('postgres', {
  open: async key => {
    const table = `t_${key}`.slice(0, 60);
    if (!tables.includes(table)) tables.push(table);
    return postgresStore(url, table);
  },
  closeFails: true,
  unavailable: pgWhy,
});
authStoreContract('postgres', {
  open: () => postgresAuthStore(url),
  reset: async () => {
    if (url === '') return;
    await (await postgresAuthStore(url)).close();
    const sql = postgres(url, { onnotice: () => undefined });
    await sql.unsafe('truncate auth_tokens, auth_clients, auth_logins');
    await sql.end();
  },
  unavailable: pgWhy,
});
sealedStoreContract('postgres', {
  open: async key => {
    const table = `s_${key}`.slice(0, 60);
    if (!tables.includes(table)) tables.push(table);
    return postgresSealedStore(url, table);
  },
  unavailable: pgWhy,
});

describe('store addresses', () => {
  const here = (path: string): string => posix.resolve(path);

  test('sqlite: reads the forms on a Unix-like system', () => {
    expect(sqlitePath('sqlite:data/r.db')).toBe(resolve('data/r.db'));
    expect(sqlitePath('sqlite:/var/lib/r.db', posix)).toBe('/var/lib/r.db');
    expect(sqlitePath('sqlite:///var/lib/r.db', posix)).toBe('/var/lib/r.db');
    expect(sqlitePath('sqlite:///var/lib/my%20dir/r.db', posix)).toBe('/var/lib/my dir/r.db');
    expect(sqlitePath('sqlite::memory:')).toBe(':memory:');
    expect(sqlitePath('sqlite:/x.db?mode=rw', posix)).toBe('/x.db');
    expect(() => sqlitePath('sqlite:')).toThrow(/needs a file/);
    expect(() => sqlitePath('sqlite://host/x.db')).toThrow(/host name/);
    expect(here('/a')).toBe('/a');
  });

  test('file: reads the forms on a Unix-like system', () => {
    expect(filePath('file:data/store')).toBe(resolve('data/store'));
    expect(filePath('file:/var/lib/store', posix)).toBe('/var/lib/store');
    expect(filePath('file:///var/lib/store', posix)).toBe('/var/lib/store');
    expect(filePath('file://localhost/var/lib/store', posix)).toBe('/var/lib/store');
    expect(() => filePath('file:')).toThrow(/needs a folder/);
  });

  test('Windows paths, read with Windows rules on any system', () => {
    expect(sqlitePath('sqlite:C:/data/registry.db', win32)).toBe('C:\\data\\registry.db');
    expect(sqlitePath('sqlite:C:\\data\\registry.db', win32)).toBe('C:\\data\\registry.db');
    expect(sqlitePath('sqlite:///C:/data/registry.db', win32)).toBe('C:\\data\\registry.db');
    expect(sqlitePath('sqlite:///c:/my%20data/registry.db', win32)).toBe('c:\\my data\\registry.db');
    expect(filePath('file:///C:/data/store', win32)).toBe('C:\\data\\store');
    expect(filePath('file:C:/data/store', win32)).toBe('C:\\data\\store');
    expect(filePath('file:C:\\data\\store', win32)).toBe('C:\\data\\store');
    expect(filePath('file:\\\\server\\share\\store', win32)).toBe('\\\\server\\share\\store');
  });

  test('a drive letter is not taken for a scheme', () => {
    expect(kindOfAddress('C:/data/r.db')).toBeUndefined();
    expect(() => chooseDatabase({ DATABASE_URL: 'C:\\data\\r.db' })).toThrow(/drive letter.*sqlite:C:/);
    expect(chooseDatabase({ DATABASE_URL: 'sqlite:C:/data/r.db' })).toEqual({ kind: 'sqlite', url: 'sqlite:C:/data/r.db' });
    expect(chooseDatabase({ DATABASE_URL: 'file:///C:/data/store' }).kind).toBe('files');
  });
});

describe('sqlite', () => {
  test('sqlite::memory: works, and makes a missing folder for a file', async () => {
    const store = await sqliteStore('sqlite::memory:');
    await store.save([{ path: 'a', content: 'a', base: '', version: 2, at: 'now' }]);
    expect((await store.load()).length).toBe(1);
    await store.close();
    const nested = join(tmp, 'deep', 'er', 'r.db');
    await (await sqliteStore(`sqlite://${nested}`)).close();
    expect(existsSync(nested)).toBe(true);
  });

  test('the same file serves the definition store and the sign-in store', async () => {
    const address = `sqlite:${join(tmp, 'both.db')}`;
    const files = await sqliteStore(address);
    const auth = await sqliteAuthStore(address);
    await files.save([{ path: 'a', content: 'a', base: '', version: 2, at: 'now' }]);
    await auth.saveBinding({ login: 'octo', githubId: 1 });
    expect((await files.load()).length).toBe(1);
    expect((await auth.load()).bindings.length).toBe(1);
    await files.close();
    await auth.close();
  });
});

describe('files', () => {
  test('one JSON file per stored file and per kind of sign-in record, and no temporary file is left behind', async () => {
    const dir = join(tmp, 'look');
    const store = await fileStore(`file:${dir}`);
    await store.save([{ path: 'pages/home.json', content: '{}', base: '', version: 2, at: 'now' }]);
    const auth = await fileAuthStore(`file:${dir}`);
    await auth.saveBinding({ login: 'octo', githubId: 1 });
    await auth.saveClient({ clientId: 'c', redirectUris: [], name: 'x', at: 1 });
    const names = readdirSync(dir, { recursive: true }).map(entry => relative(dir, join(dir, String(entry)))).sort();
    expect(names).toEqual(['auth', 'auth/clients.json', 'auth/logins.json', 'definition', 'definition/pages%2Fhome.json.json'].sort());
  });

  test('a damaged file is an error, not silently empty', async () => {
    const dir = join(tmp, 'damaged');
    const store = await fileStore(`file:${dir}`);
    writeFileSync(join(dir, 'definition', 'x.json'), '{ not json');
    await expect(store.load()).rejects.toThrow();
  });

  test('files that are not stored copies are ignored', async () => {
    const dir = join(tmp, 'noise');
    const store = await fileStore(`file:${dir}`);
    writeFileSync(join(dir, 'definition', 'a.json.1.2.tmp'), 'half');
    expect(await store.load()).toEqual([]);
  });
});

describe('INREGISTER_STORE_MODULE', () => {
  test('an address with any scheme goes to the module, as given', async () => {
    const { asked } = (await import('./plugin-store.ts')) as { asked: string[] };
    const opened = await throughModule('weird');
    expect(opened.store).toBeDefined();
    expect(asked).toContain('anything://weird');
  });

  test('a relative path is resolved from the folder the process runs in', async () => {
    const loaded = await loadStoreModule('./plugin-store.ts', import.meta.dir);
    expect(typeof loaded.openStore).toBe('function');
    expect(typeof loaded.openAuthStore).toBe('function');
  });

  test('a module that lacks one of the functions is a clear error', async () => {
    const path = join(tmp, 'half.mjs');
    writeFileSync(path, 'export async function openStore() { return {}; }\n');
    await expect(loadStoreModule(path)).rejects.toThrow(/must export both openStore\(url\) and openAuthStore\(url\)/);
  });

  test('a module may leave out openSealedStore: it then has no place for sealed tokens', async () => {
    const path = join(tmp, 'two.mjs');
    writeFileSync(path, 'export async function openStore() { return {}; }\nexport async function openAuthStore() { return {}; }\n');
    const opened = await openDatabase({ kind: 'module', url: '', module: path });
    expect(opened.store).toBeDefined();
    expect(opened.openSealed).toBeUndefined();
  });

  test('a module that cannot be found is a clear error that names it', async () => {
    await expect(loadStoreModule('./no-such-store-module.mjs', tmp)).rejects.toThrow(/INREGISTER_STORE_MODULE could not load "\.\/no-such-store-module\.mjs"/);
  });

  test('a CommonJS module with its exports under default still works', async () => {
    const path = join(tmp, 'cjs.cjs');
    writeFileSync(path, 'module.exports = { openStore: async () => ({}), openAuthStore: async () => ({}) };\n');
    expect(typeof (await loadStoreModule(path)).openStore).toBe('function');
  });
});
