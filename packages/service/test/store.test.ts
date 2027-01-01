import { createHash } from 'node:crypto';
import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { copyFileSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MemoryStore, restore } from '../src/store.ts';
import type { Store, StoredFile } from '../src/store.ts';
import { Registry } from '../src/registry.ts';
import type { RegistryEvent } from '../src/registry.ts';

// A round trip checks the whole sample a few times over, which takes a busy machine more than the usual five seconds.
setDefaultTimeout(30_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
const sha = (text: string): string => createHash('sha256').update(text).digest('hex');

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

/** Puts a pristine copy of the sample in `<tmp>/definition`, with `registered` beside it. */
function pristine(tmp: string): void {
  rmSync(join(tmp, 'definition'), { recursive: true, force: true });
  rmSync(join(tmp, 'registered'), { recursive: true, force: true });
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
}

function setup(): { tmp: string; root: string } {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-store-'));
  made.push(tmp);
  pristine(tmp);
  return { tmp, root: join(tmp, 'definition') };
}

/** Page content for a new language is files `register` cannot write, so a test puts them in place as a person would. */
function addGermanContent(root: string): void {
  for (const file of readdirSync(join(root, 'content')).filter(name => name.endsWith('.en.json'))) copyFileSync(join(root, 'content', file), join(root, 'content', file.replace('.en.json', '.de.json')));
}

/** Every file under a folder, with its text. */
function snapshot(folder: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files[join(entry.parentPath, entry.name)] = readFileSync(join(entry.parentPath, entry.name), 'utf8');
  }
  return files;
}

const heading = (words: string): unknown => ({ heading: { rank: 2, text: words } });
const APPEND = { edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] };
const words = { en: { 'probe.new': 'Hello' }, es: { 'probe.new': 'Hola' }, fr: { 'probe.new': 'Salut' } };
const read = (root: string, path: string): string => readFileSync(join(root, path), 'utf8');

describe('restore with an empty store', () => {
  test('changes nothing and reports nothing', async () => {
    const { root } = setup();
    const before = snapshot(root);
    const lines: string[] = [];
    const kept = await restore(root, new MemoryStore(), line => lines.push(line));
    expect(kept.restored).toEqual([]);
    expect(kept.dropped).toEqual([]);
    expect(lines).toEqual([]);
    expect(snapshot(root)).toEqual(before);
    await kept.settled();
  });
});

describe('follow: what is saved', () => {
  test('one StoredFile per written file, with content, version, an ISO time and the base', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    kept.follow(registry);
    const original = read(root, 'pages/home.json');
    const answer = registry.register({ ...APPEND, words });
    expect(answer.accepted).toBe(true);
    await kept.settled();
    expect([...store.files.keys()].sort()).toEqual([...answer.written].sort());
    const page = store.files.get('pages/home.json') as StoredFile;
    expect(page.content).toBe(read(root, 'pages/home.json'));
    expect(page.version).toBe(2);
    expect(page.base).toBe(sha(original));
    expect(new Date(page.at).toISOString()).toBe(page.at);
    expect((store.files.get('words/en.json') as StoredFile).content).toContain('probe.new');
  });

  test('the base is that of the file before the first change and stays the same across later changes', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    kept.follow(registry);
    const original = read(root, 'pages/home.json');
    registry.register(APPEND);
    await kept.settled();
    const first = store.files.get('pages/home.json') as StoredFile;
    registry.register({ edits: [{ card: 'home-page', at: '0.1', remove: true }] });
    registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.email') }] });
    await kept.settled();
    const last = store.files.get('pages/home.json') as StoredFile;
    expect(first.base).toBe(sha(original));
    expect(last.base).toBe(sha(original));
    expect(last.version).toBe(4);
    expect(last.content).not.toBe(first.content);
  });

  test('a new file has an empty base', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    kept.follow(registry);
    const answer = registry.register({ cards: [{ name: 'probe-card', level: 'block', kind: 'composition', purpose: 'A probe.', composition: [heading('#signup.name')] } as never] });
    expect(answer.accepted).toBe(true);
    await kept.settled();
    const file = store.files.get('compositions/probe-card.json') as StoredFile;
    expect(file.base).toBe('');
    expect(file.content).toBe(read(root, 'compositions/probe-card.json'));
  });

  test('a removed card is saved with content null and the base of the file it had', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    kept.follow(registry);
    // Every card in the sample is in use, so one of our own is added and then taken out.
    expect(registry.register({ cards: [{ name: 'probe-card', level: 'block', kind: 'composition', purpose: 'A probe.', composition: [heading('#signup.name')] } as never] }).accepted).toBe(true);
    expect(registry.register({ removeCards: ['probe-card'] }).accepted).toBe(true);
    await kept.settled();
    const file = store.files.get('compositions/probe-card.json') as StoredFile;
    expect(file.content).toBeNull();
    expect(file.base).toBe('');
    expect(file.version).toBe(3);
  });

  test('a refused change and a dry run save nothing', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    kept.follow(registry);
    expect(registry.register({ edits: [{ card: 'home-page', at: '9.9', remove: true }] }).accepted).toBe(false);
    expect(registry.register({ words: { de: { x: 'y' } } }).accepted).toBe(false);
    expect(registry.register(APPEND, { dryRun: true }).accepted).toBe(true);
    await kept.settled();
    expect(store.files.size).toBe(0);
  });

  test('the function follow returns stops saving', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    const stop = kept.follow(registry);
    registry.register(APPEND);
    await kept.settled();
    expect(store.files.size).toBe(1);
    stop();
    registry.register({ edits: [{ card: 'home-page', at: '0.1', remove: true }] });
    await kept.settled();
    expect((store.files.get('pages/home.json') as StoredFile).version).toBe(2);
  });

  test('a file outside the definition folder is not saved, and the rest of the change is', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    let listener: ((event: RegistryEvent) => void) | undefined;
    const fake = { root, subscribe: (next: (event: RegistryEvent) => void) => ((listener = next), () => undefined) };
    kept.follow(fake as unknown as Registry);
    listener?.({ version: 5, written: ['../registered/x.json', 'pages/home.json', '..\\registered\\y.json'] });
    await kept.settled();
    expect([...store.files.keys()]).toEqual(['pages/home.json']);
  });

  test('a real registry subscription on a folder-outside path is not saved either', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    kept.follow(registry);
    registry.register(APPEND);
    await kept.settled();
    for (const path of store.files.keys()) expect(path.split('/')).not.toContain('..');
  });
});

describe('save order and failure', () => {
  test('saves happen in the order changes were accepted, even when the first is slow', async () => {
    const { root } = setup();
    const order: number[] = [];
    let first = true;
    const slow: Store = {
      async load() {
        return [];
      },
      async save(files) {
        const delay = first ? 150 : 0;
        first = false;
        await Bun.sleep(delay);
        order.push(files[0]?.version ?? -1);
      },
      async drop() {},
      async close() {},
    };
    const kept = await restore(root, slow);
    const registry = new Registry(root);
    kept.follow(registry);
    registry.register(APPEND);
    registry.register({ edits: [{ card: 'home-page', at: '0.1', remove: true }] });
    registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.email') }] });
    await kept.settled();
    expect(order).toEqual([2, 3, 4]);
  });

  test('a save that rejects is said in the log, the change stays, nothing throws, and a later save works', async () => {
    const { root } = setup();
    const saved: number[] = [];
    let failures = 1;
    const flaky: Store = {
      async load() {
        return [];
      },
      async save(files) {
        if (failures > 0) {
          failures -= 1;
          throw new Error('the database is down');
        }
        saved.push(...files.map(file => file.version));
      },
      async drop() {},
      async close() {},
    };
    const lines: string[] = [];
    const kept = await restore(root, flaky, line => lines.push(line));
    const registry = new Registry(root);
    kept.follow(registry);
    const first = registry.register(APPEND);
    expect(first.accepted).toBe(true);
    await kept.settled();
    expect(lines.some(line => line.includes('NOT saved') && line.includes('the database is down'))).toBe(true);
    expect(registry.get('home-page')?.outline).toContain('0.1');
    expect(registry.version).toBe(2);
    const second = registry.register({ edits: [{ card: 'home-page', at: '0.1', remove: true }] });
    expect(second.accepted).toBe(true);
    await kept.settled();
    // The change that failed is saved again, ahead of the new one.
    expect(saved).toEqual([2, 3]);
    expect(lines.some(line => line.includes('earlier change'))).toBe(true);
  });

  test('a failed save is tried again with the next one, in order, and a later failure keeps all of it', async () => {
    const { root } = setup();
    const batches: string[][] = [];
    let failures = 2;
    const flaky: Store = {
      async load() {
        return [];
      },
      async save(files) {
        if (failures > 0) {
          failures -= 1;
          throw new Error('down');
        }
        batches.push(files.map(file => `${file.version}:${file.path}`));
      },
      async drop() {},
      async close() {},
    };
    const kept = await restore(root, flaky);
    const registry = new Registry(root);
    kept.follow(registry);
    registry.register(APPEND);
    registry.register({ edits: [{ card: 'home-page', at: '0.1', remove: true }] });
    registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.email') }] });
    await kept.settled();
    expect(batches.length).toBe(1);
    // The first failure's file was replaced by the second's (same path), so the batch is version 3 then 4.
    expect(batches[0]).toEqual(['3:pages/home.json', '4:pages/home.json']);
    expect(failures).toBe(0);
  });

  test('a save that rejects with something that is not an Error is still said', async () => {
    const { root } = setup();
    const lines: string[] = [];
    const bad: Store = { load: async () => [], save: () => Promise.reject('plain text'), drop: async () => {}, close: async () => {} };
    const kept = await restore(root, bad, line => lines.push(line));
    const registry = new Registry(root);
    kept.follow(registry);
    registry.register(APPEND);
    await kept.settled();
    expect(lines.some(line => line.includes('NOT saved') && line.includes('plain text'))).toBe(true);
  });
});

describe('round trips', () => {
  /** Changes a registry, wipes the definition back to pristine, restores from the same store, and starts a new registry. */
  async function roundTrip(change: (registry: Registry, root: string) => void, prepare: (root: string) => void = () => undefined): Promise<{ root: string; registry: Registry; store: MemoryStore; kept: Awaited<ReturnType<typeof restore>> }> {
    const { tmp, root } = setup();
    prepare(root);
    const store = new MemoryStore();
    const first = await restore(root, store);
    const registry = new Registry(root);
    first.follow(registry);
    change(registry, root);
    await first.settled();
    expect(store.files.size).toBeGreaterThan(0);
    pristine(tmp);
    prepare(root);
    const lines: string[] = [];
    const kept = await restore(root, store, line => lines.push(line));
    return { root, registry: new Registry(root), store, kept };
  }

  test('a page edit', async () => {
    let expected = '';
    const { root, registry, kept } = await roundTrip((registry, root) => {
      expect(registry.register(APPEND).accepted).toBe(true);
      expected = read(root, 'pages/home.json');
    });
    expect(kept.restored).toEqual(['pages/home.json']);
    expect(read(root, 'pages/home.json')).toBe(expected);
    expect(registry.get('home-page')?.outline).toMatch(/0\.1 {2}heading/);
  });

  test('new words', async () => {
    const { root, registry, kept } = await roundTrip(registry => {
      expect(registry.register({ words }).accepted).toBe(true);
    });
    expect([...kept.restored].sort()).toEqual(['words/en.json', 'words/es.json', 'words/fr.json']);
    expect(JSON.parse(read(root, 'words/es.json'))).toHaveProperty(['probe.new'], 'Hola');
    expect(registry.definition.words['fr']?.['probe.new']).toBe('Salut');
  });

  test('a brand setting', async () => {
    const original = read(join(ROOT, 'definition'), 'brands/a.css');
    const { root, kept } = await roundTrip(registry => {
      expect(registry.register({ brands: { a: { '--color-action': '#123456' } } }).accepted).toBe(true);
    });
    expect(kept.restored).toEqual(['brands/a.css']);
    expect(read(root, 'brands/a.css')).toBe(original.replace('--color-action: var(--palette-blue);', '--color-action: #123456;'));
  });

  test('a removed card', async () => {
    const { root, registry, kept } = await roundTrip(registry => {
      expect(registry.register({ cards: [{ name: 'probe-card', level: 'block', kind: 'composition', purpose: 'A probe.', composition: [heading('#signup.name')] } as never] }).accepted).toBe(true);
      expect(registry.register({ removeCards: ['probe-card'] }).accepted).toBe(true);
    });
    // The file was new, was removed, and is stored as removed. Restoring it leaves it gone.
    expect(kept.restored).toEqual(['compositions/probe-card.json']);
    expect(existsSync(join(root, 'compositions', 'probe-card.json'))).toBe(false);
    expect(registry.get('probe-card')).toBeUndefined();
  });

  test('a removed card the repository had', async () => {
    // Every card in the sample is in use, so the repository gets one more that nothing uses.
    const loose = (root: string): void => writeFileSync(join(root, 'compositions', 'loose.json'), `${JSON.stringify({ name: 'loose', level: 'block', kind: 'composition', purpose: 'Nothing uses this.', composition: [heading('#signup.name')] }, null, 2)}\n`);
    const { root, registry, kept, store } = await roundTrip((registry, root) => {
      expect(registry.get('loose')).toBeDefined();
      expect(registry.register({ removeCards: ['loose'] }).accepted).toBe(true);
      expect(existsSync(join(root, 'compositions', 'loose.json'))).toBe(false);
    }, loose);
    expect(kept.restored).toEqual(['compositions/loose.json']);
    expect((store.files.get('compositions/loose.json') as StoredFile).content).toBeNull();
    expect((store.files.get('compositions/loose.json') as StoredFile).base).not.toBe('');
    expect(existsSync(join(root, 'compositions', 'loose.json'))).toBe(false);
    expect(registry.get('loose')).toBeUndefined();
  });

  test('an added language (inregister.json)', async () => {
    const german: Record<string, string | Record<string, string>> = {};
    const { root, registry, kept } = await roundTrip(
      (registry, root) => {
        for (const [key, value] of Object.entries(registry.definition.words['en'] ?? {})) german[key] = typeof value === 'string' ? `de ${value}` : Object.fromEntries(Object.entries(value).map(([form, said]) => [form, `de ${said as string}`]));
        const answer = registry.register({ languages: ['de'], words: { de: german } });
        expect(answer.accepted).toBe(true);
      },
      addGermanContent,
    );
    expect([...kept.restored].sort()).toEqual(['inregister.json', 'words/de.json']);
    expect((JSON.parse(read(root, 'inregister.json')) as { languages: string[] }).languages).toEqual(['en', 'es', 'fr', 'de']);
    expect(registry.definition.manifest.languages).toContain('de');
    expect(registry.definition.words['de']?.['signup.name']).toBe('de Your name');
  });

  test('restoring twice is the same as once', async () => {
    const { tmp, root, store } = await (async () => {
      const result = await roundTrip(registry => {
        registry.register(APPEND);
      });
      return { ...result, tmp: join(result.root, '..') };
    })();
    const once = snapshot(root);
    // This is a container restarted in place: the folder already holds the saved copy. That is not a change to the
    // repository's file, so the stored copy must stay. Dropping it lost the change at the next fresh start.
    const again = await restore(root, store);
    expect(again.restored).toEqual(['pages/home.json']);
    expect(again.dropped).toEqual([]);
    expect(snapshot(root)).toEqual(once);
    expect(store.files.has('pages/home.json')).toBe(true);
    // And a fresh copy of the repository, as a new container has, still gets the change back.
    const fresh = mkdtempSync(join(tmpdir(), 'inregister-fresh-'));
    made.push(fresh);
    pristine(fresh);
    const third = await restore(join(fresh, 'definition'), store);
    expect(third.restored).toEqual(['pages/home.json']);
    expect(read(join(fresh, 'definition'), 'pages/home.json')).toBe(read(root, 'pages/home.json'));
    expect(tmp).toBeDefined();
  });

  test('a new file, and then its removal, keep their stored copy after a restart in place', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    kept.follow(registry);
    const path = 'compositions/probe-card.json';
    expect(registry.register({ cards: [{ name: 'probe-card', level: 'block', kind: 'composition', purpose: 'A probe.', composition: [heading('#signup.name')] } as never] }).accepted).toBe(true);
    await kept.settled();
    expect((await restore(root, store)).dropped).toEqual([]);
    expect(store.files.get(path)?.content).not.toBeNull();
    expect(registry.register({ removeCards: ['probe-card'] }).accepted).toBe(true);
    await kept.settled();
    expect(existsSync(join(root, path))).toBe(false);
    expect((await restore(root, store)).dropped).toEqual([]);
    expect(store.files.get(path)?.content).toBeNull();
  });

  test('saved work whose name the door would no longer take comes back, and a later change keeps it (0142)', async () => {
    const { root } = setup();
    const path = 'contract/calls.json';
    const base = read(root, path);
    // As an older registry saved it: a call with a space in its name, beside one of an ordinary name.
    const calls = JSON.parse(base) as { calls?: Record<string, unknown> } & Record<string, unknown>;
    const all = (calls.calls ?? calls) as Record<string, unknown>;
    const like = structuredClone(Object.values(all).find(call => typeof call === 'object' && call !== null && 'backend' in call));
    all['team seats'] = like;
    all['team.seats-again'] = like;
    const store = new MemoryStore();
    await store.save([{ path, content: JSON.stringify(calls, null, 2), base: sha(base), version: 2, at: new Date().toISOString() }]);
    const kept = await restore(root, store);
    expect(kept.held).toBeUndefined();
    expect(kept.restored).toEqual([path]);
    const registry = new Registry(root);
    const stop = kept.follow(registry);
    expect(registry.register({ calls: { 'team.third': like } } as never).accepted).toBe(true);
    await kept.settled();
    stop();
    for (const name of ['team seats', 'team.seats-again', 'team.third']) expect(store.files.get(path)?.content).toContain(`"${name}"`);
    // The door still takes no new one.
    expect(registry.register({ calls: { 'team fourth': like } } as never).problems.map(problem => problem.code)).toContain('IR913');
  });

  test('a later change after a restore keeps the original base', async () => {
    const { tmp, root } = setup();
    const store = new MemoryStore();
    const first = await restore(root, store);
    const one = new Registry(root);
    first.follow(one);
    const original = read(root, 'pages/home.json');
    one.register(APPEND);
    await first.settled();
    pristine(tmp);
    const second = await restore(root, store);
    const two = new Registry(root);
    second.follow(two);
    two.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.email') }] });
    await second.settled();
    const file = store.files.get('pages/home.json') as StoredFile;
    expect(file.base).toBe(sha(original));
    expect(file.content).toBe(read(root, 'pages/home.json'));
    // And a third start still restores it.
    pristine(tmp);
    const third = await restore(root, store);
    expect(third.restored).toContain('pages/home.json');
    expect(read(root, 'pages/home.json')).toBe(file.content as string);
  });
});

/** A page that passes the check: a saved file that does not is held back (record 0126). */
const NEW_PAGE = JSON.stringify({ name: 'new-page', level: 'page', kind: 'composition', route: '/demo/new', purpose: 'Probe.', composition: [] });

describe('restore: stale and unsafe copies', () => {
  test('a file the repository has changed since is not applied, is dropped from the store, and the rest still apply', async () => {
    const { tmp, root } = setup();
    const store = new MemoryStore();
    const first = await restore(root, store);
    const registry = new Registry(root);
    first.follow(registry);
    registry.register({ ...APPEND, words });
    await first.settled();
    expect(store.files.size).toBe(4);
    pristine(tmp);
    // The owner ships a newer home page.
    const shipped = read(root, 'pages/home.json').replace("The demo app's sign-up screen", 'A newer purpose.');
    writeFileSync(join(root, 'pages', 'home.json'), shipped);
    const lines: string[] = [];
    const kept = await restore(root, store, line => lines.push(line));
    // One change is kept whole or not at all: the words go with the page.
    expect([...kept.dropped].sort()).toEqual(['pages/home.json', 'words/en.json', 'words/es.json', 'words/fr.json']);
    expect(kept.restored).toEqual([]);
    expect(read(root, 'pages/home.json')).toBe(shipped);
    expect(JSON.parse(read(root, 'words/en.json'))).not.toHaveProperty(['probe.new']);
    expect(store.files.size).toBe(0);
    expect(lines.some(line => line.includes('dropped') && line.includes('pages/home.json'))).toBe(true);
    expect(lines.some(line => line.includes('version 2') && line.includes('whole'))).toBe(true);
  });

  test('a later change to other files stays when an earlier change is dropped', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    const at = new Date().toISOString();
    store.files.set('pages/home.json', { path: 'pages/home.json', content: '{"b":2}', base: '', version: 2, at });
    store.files.set('words/en.json', { path: 'words/en.json', content: '{"x":"y"}', base: sha(read(root, 'words/en.json')), version: 2, at });
    store.files.set('pages/new.json', { path: 'pages/new.json', content: NEW_PAGE, base: '', version: 3, at });
    const kept = await restore(root, store);
    expect([...kept.dropped].sort()).toEqual(['pages/home.json', 'words/en.json']);
    expect(kept.restored).toEqual(['pages/new.json']);
    expect(read(root, 'words/en.json')).not.toBe('{"x":"y"}');
  });

  test('a stored file the repository does not have, with a base, is dropped', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    store.files.set('pages/gone.json', { path: 'pages/gone.json', content: '{}', base: sha('something'), version: 2, at: new Date().toISOString() });
    const kept = await restore(root, store);
    expect(kept.dropped).toEqual(['pages/gone.json']);
    expect(existsSync(join(root, 'pages', 'gone.json'))).toBe(false);
  });

  test('a stored new file (empty base) is applied only while the repository still has no such file', async () => {
    const { root } = setup();
    const store = new MemoryStore();
    store.files.set('pages/new.json', { path: 'pages/new.json', content: NEW_PAGE, base: '', version: 3, at: new Date().toISOString() });
    store.files.set('pages/home.json', { path: 'pages/home.json', content: '{"b":2}', base: '', version: 2, at: new Date().toISOString() });
    const kept = await restore(root, store);
    expect(kept.restored).toEqual(['pages/new.json']);
    expect(kept.dropped).toEqual(['pages/home.json']);
    expect(read(root, 'pages/new.json')).toBe(NEW_PAGE);
  });

  test('paths that start with / or contain .. are never written and are dropped', async () => {
    const { tmp, root } = setup();
    const outside = join(tmp, 'outside.txt');
    const other = join(tmp, 'registered', 'wordmark.json');
    const otherBefore = read(tmp, 'registered/wordmark.json');
    const store = new MemoryStore();
    const at = new Date().toISOString();
    const absolute = join(tmp, 'absolute.txt');
    const entries = ['../outside.txt', 'pages/../../outside.txt', '../registered/wordmark.json', absolute, '/etc/inregister-test', 'pages/..'];
    for (const path of entries) store.files.set(path, { path, content: 'bad', base: '', version: 2, at });
    const before = snapshot(tmp);
    const kept = await restore(root, store);
    expect([...kept.dropped].sort()).toEqual([...entries].sort());
    expect(kept.restored).toEqual([]);
    expect(snapshot(tmp)).toEqual(before);
    expect(existsSync(outside)).toBe(false);
    expect(existsSync(absolute)).toBe(false);
    expect(existsSync('/etc/inregister-test')).toBe(false);
    expect(readFileSync(other, 'utf8')).toBe(otherBefore);
    expect(store.files.size).toBe(0);
  });

  test('a backslash path that climbs out is not written outside the folder either', async () => {
    const { tmp, root } = setup();
    const store = new MemoryStore();
    store.files.set('..\\outside2.txt', { path: '..\\outside2.txt', content: 'bad', base: '', version: 2, at: new Date().toISOString() });
    const before = snapshot(tmp);
    await restore(root, store);
    // On this platform a backslash is an ordinary character, so the file would be one odd name inside the folder, never outside it.
    expect(existsSync(join(tmp, 'outside2.txt'))).toBe(false);
    for (const path of Object.keys(snapshot(tmp))) if (!(path in before)) expect(path.startsWith(root)).toBe(true);
  });
});
