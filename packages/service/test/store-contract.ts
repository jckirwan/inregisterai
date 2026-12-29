/**
 * What every store must do. Written once, and run against each store: memory, SQLite, files, PostgreSQL, MongoDB,
 * and any store module you write. To test your own, call `storeContract` and `authStoreContract` from a `.test.ts`
 * file with a way to open your store, and `sealedStoreContract` if it keeps the gateway's tokens. See packages/service/STORES.md.
 */
import { afterAll, describe, expect, test } from 'bun:test';
import { parseTokens } from '@inregister/definition';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import { restore } from '../src/store.ts';
import type { SealedStore } from '../src/sealed.ts';
import type { AuthStore, Store, StoredFile } from '../src/store.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');

export interface StoreHarness {
  /**
   * Opens a store. The same key must reach the same data, so two opens with one key share files.
   * A different key must be separate data.
   */
  open(key: string): Promise<Store>;
  /** True when a closed store must fail on its next call. */
  closeFails?: boolean;
  /** Says why the store cannot be tested here (and the tests pass without running), or nothing when it can. */
  unavailable?: () => string | undefined;
}

export interface AuthHarness {
  open(key: string): Promise<AuthStore>;
  /** Empties the store before each test, for a store that cannot be told apart by key. */
  reset?: () => Promise<void>;
  /** False for a store that hands back expired records until something else clears them. Default true. */
  clearsExpired?: boolean;
  unavailable?: () => string | undefined;
}

export interface SealedHarness {
  /** The same key must reach the same data. A different key must be separate data. */
  open(key: string): Promise<SealedStore>;
  unavailable?: () => string | undefined;
}

let sequence = 0;
const nextKey = (name: string): string => {
  sequence += 1;
  return `${name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_${Math.random().toString(36).slice(2, 8)}_${sequence}`;
};

const file = (path: string, content: string | null, version = 2): StoredFile => ({ path, content, base: content === null ? 'abc' : '', version, at: new Date().toISOString() });
const byPath = (a: StoredFile, b: StoredFile): number => a.path.localeCompare(b.path);

export function storeContract(name: string, harness: StoreHarness): void {
  const folders: string[] = [];
  const opened: Store[] = [];
  afterAll(async () => {
    for (const store of opened) await store.close().catch(() => undefined);
    for (const path of folders) rmSync(path, { recursive: true, force: true });
  });
  const open = async (key: string): Promise<Store> => {
    const store = await harness.open(key);
    opened.push(store);
    return store;
  };
  const it = (title: string, body: (key: string) => Promise<void>): void => {
    test(title, async () => {
      const why = harness.unavailable?.();
      if (why !== undefined) {
        console.warn(`SKIPPED "${name}: ${title}": ${why}`);
        return;
      }
      await body(nextKey(name));
    });
  };

  describe(`${name}: the store contract`, () => {
    it('starts empty', async key => {
      expect(await (await open(key)).load()).toEqual([]);
    });

    it('save then load gives the same files, with who made the change', async key => {
      const store = await open(key);
      const files = [file('pages/home.json', '{"a":1}\n'), { ...file('words/en.json', '{}\n', 3), by: 'someone' }];
      await store.save(files);
      expect((await store.load()).sort(byPath)).toEqual(files);
    });

    it('save and drop with nothing do nothing', async key => {
      const store = await open(key);
      await store.save([]);
      await store.drop([]);
      expect(await store.load()).toEqual([]);
    });

    it('save replaces an earlier copy of the same path, and the last of a repeated path in one call wins', async key => {
      const store = await open(key);
      await store.save([{ ...file('pages/home.json', 'one', 2), by: 'a' }]);
      await store.save([file('pages/home.json', 'two', 3), file('pages/other.json', 'x', 3), file('pages/other.json', 'y', 4)]);
      const loaded = await store.load();
      expect(loaded.length).toBe(2);
      const home = loaded.find(entry => entry.path === 'pages/home.json');
      expect(home?.content).toBe('two');
      expect(home?.version).toBe(3);
      expect(home?.by).toBeUndefined();
      expect(loaded.find(entry => entry.path === 'pages/other.json')?.content).toBe('y');
    });

    it('content null stays null and an empty string stays empty', async key => {
      const store = await open(key);
      await store.save([file('gone.json', null), { path: 'a.txt', content: '', base: '', version: 2, at: new Date().toISOString() }]);
      const loaded = await store.load();
      expect(loaded.find(entry => entry.path === 'gone.json')?.content).toBeNull();
      expect(loaded.find(entry => entry.path === 'gone.json')?.base).toBe('abc');
      expect(loaded.find(entry => entry.path === 'a.txt')?.content).toBe('');
    });

    it('paths with slashes, spaces, percent signs and non-ASCII letters come back exactly', async key => {
      const store = await open(key);
      const files = [file('pages/a b.json', 'one'), file('words/100%.json', 'two'), file('words/é/日本.json', 'three'), file('a%2Fb', 'four')];
      await store.save(files);
      expect((await store.load()).sort(byPath)).toEqual([...files].sort(byPath));
      await store.drop(['words/é/日本.json', 'a%2Fb']);
      expect((await store.load()).map(entry => entry.path).sort()).toEqual(['pages/a b.json', 'words/100%.json']);
    });

    it('content is kept byte for byte, including quotes, newlines and Unicode', async key => {
      const store = await open(key);
      const content = '{"a":"line\\nbreak","b":"é日本😀","c":"it\'s"}\r\n\n';
      await store.save([file('x.json', content)]);
      expect((await store.load())[0]?.content).toBe(content);
    });

    it('drop forgets the named paths only', async key => {
      const store = await open(key);
      await store.save([file('a', 'a'), file('b', 'b'), file('c', 'c')]);
      await store.drop(['a', 'c', 'never-there']);
      expect((await store.load()).map(entry => entry.path)).toEqual(['b']);
    });

    it('one save is all or nothing: if a file in it cannot be written, none of it is', async key => {
      const store = await open(key);
      await store.save([file('before.json', 'before')]);
      // A file whose content cannot be read fails part way through the save, after the files before it.
      const broken = { ...file('broken.json', 'x'), get content(): string {
        throw new Error('cannot read this file');
      } } as StoredFile;
      let failed = false;
      await store.save([file('first.json', 'first'), file('second.json', 'second'), broken]).catch(() => {
        failed = true;
      });
      expect(failed).toBe(true);
      expect((await store.load()).map(entry => entry.path)).toEqual(['before.json']);
    });

    it('two stores opened on the same place share the files, and a different place is separate', async key => {
      const one = await open(key);
      const two = await open(key);
      const other = await open(`${key}_other`);
      await one.save([file('a', 'a')]);
      expect((await two.load()).map(entry => entry.path)).toEqual(['a']);
      expect(await other.load()).toEqual([]);
    });

    it('what was saved is still there after the store is closed and opened again', async key => {
      const store = await open(key);
      await store.save([file('a', 'a'), file('b', null)]);
      await store.close();
      const again = await open(key);
      expect((await again.load()).sort(byPath).map(entry => [entry.path, entry.content])).toEqual([
        ['a', 'a'],
        ['b', null],
      ]);
    });

    if (harness.closeFails === true) {
      it('close closes: a later call fails', async key => {
        const store = await open(key);
        await store.close();
        await expect(store.load()).rejects.toThrow();
      });
    }

    it('a full restore round trip: a change survives a wiped disk', async key => {
      const tmp = mkdtempSync(join(tmpdir(), 'inregister-contract-'));
      folders.push(tmp);
      const place = (): void => {
        rmSync(join(tmp, 'definition'), { recursive: true, force: true });
        rmSync(join(tmp, 'registered'), { recursive: true, force: true });
        cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
        cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
        cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
      };
      place();
      const root = join(tmp, 'definition');
      const store = await open(key);
      const first = await restore(root, store);
      expect(first.restored).toEqual([]);
      const registry = new Registry(root);
      first.follow(registry);
      const words = { en: { 'probe.new': 'Hello' }, es: { 'probe.new': 'Hola' }, fr: { 'probe.new': 'Salut' } };
      expect(registry.register({ words, brands: { a: { '--color-action': '#123456' }, 'draft-dark': parseTokens(readFileSync(join(root, 'brands', 'a.css'), 'utf8')).tokens }, edits: [{ card: 'home-page', at: '0', append: { heading: { rank: 2, text: '#probe.new' } } }] }).accepted).toBe(true);
      await first.settled();
      const changedPage = readFileSync(join(root, 'pages', 'home.json'), 'utf8');
      // The machine's disk is wiped. A new process starts from the repository, with a new connection to the same place.
      place();
      const again = await open(key);
      const lines: string[] = [];
      const second = await restore(root, again, line => lines.push(line));
      expect([...second.restored].sort()).toEqual(['brands/a.css', 'brands/draft-dark.css', 'inregister.json', 'pages/home.json', 'words/en.json', 'words/es.json', 'words/fr.json']);
      expect(second.dropped).toEqual([]);
      expect(readFileSync(join(root, 'pages', 'home.json'), 'utf8')).toBe(changedPage);
      const fresh = new Registry(root);
      expect(fresh.get('home-page')?.outline).toMatch(/0\.1 {2}heading/);
      expect(fresh.definition.words['es']?.['probe.new']).toBe('Hola');
      expect(readFileSync(join(root, 'brands', 'a.css'), 'utf8')).toContain('--color-action: #123456;');
      expect(fresh.definition.manifest.brands).toContain('draft-dark');
      expect(lines.some(line => line.includes('laid 7 saved file(s)'))).toBe(true);
    });

    it('a font file kept as base64 round trips and is laid back byte for byte', async key => {
      // Bytes that are not valid text in any encoding, so a copy that went through text would be spoiled.
      const bytes = Buffer.from([0x77, 0x4f, 0x46, 0x32, 0x00, 0xff, 0xfe, 0x80, 0xc3, 0x28, 0x0d, 0x0a, 0x00, 0x1a]);
      const hash = createHash('sha256').update(bytes).digest('hex');
      const path = `assets/files/${hash}.woff2`;
      const store = await open(key);
      await store.save([file(path, bytes.toString('base64'), 3)]);
      const loaded = await (await open(key)).load();
      expect(Buffer.from(loaded[0]?.content ?? '', 'base64')).toEqual(bytes);
      const tmp = mkdtempSync(join(tmpdir(), 'inregister-contract-file-'));
      folders.push(tmp);
      cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
      const kept = await restore(join(tmp, 'definition'), store);
      expect(kept.restored).toEqual([path]);
      expect(new Uint8Array(readFileSync(join(tmp, 'definition', path)))).toEqual(new Uint8Array(bytes));
      // A copy whose bytes do not match the hash in its name is damaged, and is not laid back.
      const bad = `assets/files/${'a'.repeat(64)}.woff2`;
      await store.save([file(bad, bytes.toString('base64'), 4)]);
      const second = await restore(join(tmp, 'definition'), store);
      expect(second.dropped).toEqual([bad]);
      expect(existsSync(join(tmp, 'definition', bad))).toBe(false);
    });

    it('a stale copy is dropped from the store too', async key => {
      const tmp = mkdtempSync(join(tmpdir(), 'inregister-contract-stale-'));
      folders.push(tmp);
      cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
      const store = await open(key);
      await store.save([{ path: 'pages/home.json', content: '{"old":true}', base: 'not-the-fingerprint', version: 2, at: new Date().toISOString() }]);
      const kept = await restore(join(tmp, 'definition'), store);
      expect(kept.dropped).toEqual(['pages/home.json']);
      expect(await store.load()).toEqual([]);
    });
  });
}

const token = (hash: string, expiresAt: number, kind: 'access' | 'refresh' | 'spent' = 'access') => ({ hash, kind, login: 'octo', githubId: 42, clientId: 'c1', family: 'f1', expiresAt });
/** An hour from now, on a whole second, so a store that keeps only seconds still agrees. */
const later = (): number => Math.floor(Date.now() / 1000) * 1000 + 3_600_000;

export function authStoreContract(name: string, harness: AuthHarness): void {
  const opened: AuthStore[] = [];
  afterAll(async () => {
    for (const store of opened) await store.close().catch(() => undefined);
  });
  const open = async (key: string): Promise<AuthStore> => {
    const store = await harness.open(key);
    opened.push(store);
    return store;
  };
  const it = (title: string, body: (key: string) => Promise<void>): void => {
    test(title, async () => {
      const why = harness.unavailable?.();
      if (why !== undefined) {
        console.warn(`SKIPPED "${name}: ${title}": ${why}`);
        return;
      }
      await harness.reset?.();
      await body(nextKey(name));
    });
  };

  describe(`${name}: the sign-in store contract`, () => {
    it('starts empty', async key => {
      expect(await (await open(key)).load()).toEqual({ tokens: [], clients: [], bindings: [] });
    });

    it('tokens, clients and bindings round trip', async key => {
      const store = await open(key);
      const t = token('h1', later());
      await store.saveTokens([t]);
      await store.saveClient({ clientId: 'c1', redirectUris: ['http://localhost/cb', 'http://x/y'], name: 'Tool', at: 123 });
      await store.saveClient({ clientId: 'c2', redirectUris: [], name: 'Fresh', at: 124, expiresAt: later() });
      await store.saveBinding({ login: 'octo', githubId: 42 });
      const loaded = await store.load();
      expect(loaded.tokens).toEqual([t]);
      expect(loaded.clients.find(c => c.clientId === 'c1')).toEqual({ clientId: 'c1', redirectUris: ['http://localhost/cb', 'http://x/y'], name: 'Tool', at: 123 });
      expect(loaded.clients.find(c => c.clientId === 'c2')?.expiresAt).toBeGreaterThan(Date.now());
      expect(loaded.clients.find(c => c.clientId === 'c2')?.redirectUris).toEqual([]);
      expect(loaded.bindings).toEqual([{ login: 'octo', githubId: 42 }]);
    });

    it('saving again replaces, and a client loses its expiry once a token is issued', async key => {
      const store = await open(key);
      await store.saveTokens([token('h1', later(), 'refresh')]);
      await store.saveTokens([token('h1', later(), 'spent')]);
      await store.saveClient({ clientId: 'c2', redirectUris: ['http://a'], name: 'Fresh', at: 1, expiresAt: later() });
      await store.saveClient({ clientId: 'c2', redirectUris: ['http://a'], name: 'Fresh', at: 1 });
      await store.saveBinding({ login: 'octo', githubId: 1 });
      await store.saveBinding({ login: 'octo', githubId: 2 });
      const loaded = await store.load();
      expect(loaded.tokens.map(t => t.kind)).toEqual(['spent']);
      expect(loaded.clients[0]?.expiresAt).toBeUndefined();
      expect(loaded.bindings).toEqual([{ login: 'octo', githubId: 2 }]);
    });

    it('the last of a repeated token in one call wins', async key => {
      const store = await open(key);
      await store.saveTokens([token('h1', later(), 'refresh'), token('h1', later(), 'spent')]);
      expect((await store.load()).tokens.map(t => t.kind)).toEqual(['spent']);
    });

    if (harness.clearsExpired !== false) {
      it('expired tokens and clients are not loaded', async key => {
        const store = await open(key);
        await store.saveTokens([token('old', Date.now() - 1000), token('new', later())]);
        await store.saveClient({ clientId: 'gone', redirectUris: [], name: 'x', at: 1, expiresAt: Date.now() - 1000 });
        const loaded = await store.load();
        expect(loaded.tokens.map(t => t.hash)).toEqual(['new']);
        expect(loaded.clients).toEqual([]);
      });
    }

    it('drop removes the named ones only, and nothing is fine', async key => {
      const store = await open(key);
      await store.saveTokens([token('a', later()), token('b', later())]);
      await store.saveClient({ clientId: 'c1', redirectUris: [], name: 'x', at: 1 });
      await store.saveClient({ clientId: 'c2', redirectUris: [], name: 'y', at: 1 });
      await store.saveTokens([]);
      await store.dropTokens([]);
      await store.dropClients([]);
      await store.dropTokens(['a', 'never']);
      await store.dropClients(['c1']);
      const loaded = await store.load();
      expect(loaded.tokens.map(t => t.hash)).toEqual(['b']);
      expect(loaded.clients.map(c => c.clientId)).toEqual(['c2']);
    });

    it('what was saved is still there after the store is closed and opened again', async key => {
      const store = await open(key);
      const t = token('h1', later());
      await store.saveTokens([t]);
      await store.saveBinding({ login: 'octo', githubId: 42 });
      await store.close();
      const loaded = await (await open(key)).load();
      expect(loaded.tokens).toEqual([t]);
      expect(loaded.bindings).toEqual([{ login: 'octo', githubId: 42 }]);
    });
  });
}

/** The store of the gateway's sealed tokens (record 0136). It is given sealed text only, so any text stands for it here. */
export function sealedStoreContract(name: string, harness: SealedHarness): void {
  const opened: SealedStore[] = [];
  afterAll(async () => {
    for (const store of opened) await store.close().catch(() => undefined);
  });
  const open = async (key: string): Promise<SealedStore> => {
    const store = await harness.open(key);
    opened.push(store);
    return store;
  };
  const it = (title: string, body: (key: string) => Promise<void>): void => {
    test(title, async () => {
      const why = harness.unavailable?.();
      if (why !== undefined) {
        console.warn(`SKIPPED "${name}: ${title}": ${why}`);
        return;
      }
      await body(nextKey(name));
    });
  };

  describe(`${name}: the sealed store contract`, () => {
    it('starts with nothing', async key => {
      expect(await (await open(key)).load('registry')).toBeUndefined();
    });

    it('keeps one text for each name, exactly, and a later one takes its place', async key => {
      const store = await open(key);
      await store.save('registry', 'v1.a.b.c');
      await store.save('project:acme', 'v1.d-e_f.g.h');
      await store.save('registry', `v1.${'x'.repeat(100_000)}`);
      expect(await store.load('registry')).toBe(`v1.${'x'.repeat(100_000)}`);
      expect(await store.load('project:acme')).toBe('v1.d-e_f.g.h');
      expect(await store.load('project:other')).toBeUndefined();
    });

    it('drop forgets that name only, and a name that is not there is fine', async key => {
      const store = await open(key);
      await store.save('registry', 'one');
      await store.save('project:acme', 'two');
      await store.drop('registry');
      await store.drop('never-there');
      expect(await store.load('registry')).toBeUndefined();
      expect(await store.load('project:acme')).toBe('two');
    });

    it('what was saved is still there after the store is closed and opened again', async key => {
      const store = await open(key);
      await store.save('registry', 'one');
      await store.close();
      expect(await (await open(key)).load('registry')).toBe('one');
    });
  });
}
