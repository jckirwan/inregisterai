import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { SOURCE_LIVE } from '../src/cli.ts';
import { placeIn, saidWithin } from '../src/place.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';
import { MemoryStore, restore } from '../src/store.ts';

/** A change writes inside its own definition, and nowhere else (IR913 to IR916). */

setDefaultTimeout(120_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'inregister-places-')));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

/** A copy of the sample in a folder of its own. */
function sample(name: string): string {
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(scratch, name, folder), { recursive: true });
  return join(scratch, name, 'definition');
}
/** Every file under a folder, with a mark of what it holds. */
const held = (folder: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => join(entry.parentPath, entry.name))
      .sort()
      .map(path => [path, createHash('sha1').update(readFileSync(path)).digest('hex')]),
  );
const card = (name: string, more: Record<string, unknown> = {}) => ({ name, level: 'block', kind: 'composition', purpose: 'A line with room for more.', slots: ['line'], composition: [{ use: 'stack', slots: { items: [{ outlet: 'line' }] } }], ...more });
const change = (registry: Registry, given: unknown) => registry.register(given as Change, { maintainer: true });

describe('a name that becomes a file', () => {
  const long = 'a'.repeat(300);
  let registry: Registry;
  beforeAll(() => {
    registry = new Registry(sample('names'));
  });

  const named: Readonly<Record<string, (name: string) => unknown>> = {
    card: name => ({ cards: [card(name)] }),
    page: name => ({ cards: [card(name, { level: 'page', route: '/made' })] }),
    behaviour: name => ({ cards: [{ name, kind: 'behaviour', purpose: 'Made for a test.' }] }),
    provider: name => ({ cards: [{ name, kind: 'provider', purpose: 'Made for a test.', targets: {} }] }),
    variants: name => ({ cards: [{ name, kind: 'variants', block: 'button', variants: {} }] }),
    recipe: name => ({ recipes: [{ name: 'dialog', as: name }] }),
    content: name => ({ content: { [name]: { en: {}, es: {}, fr: {} } } }),
    call: name => ({ calls: { [name]: { purpose: 'Made for a test.', backend: { method: 'GET', path: '/v2/made' }, returns: {} } } }),
    'canned answer': name => ({ mocks: { [name]: {} } }),
    slice: name => ({ state: { [name]: { purpose: 'Made for a test.', type: 'string' } } }),
    action: name => ({ actions: { [name]: { purpose: 'Made for a test.' } } }),
    owner: name => ({ owners: { [name]: { purpose: 'Made for a test.' } } }),
    api: name => ({ apis: { [name]: { purpose: 'Made for a test.' } } }),
    map: name => ({ maps: { [name]: { purpose: 'Made for a test.' } } }),
    formatter: name => ({ formatters: { [name]: { purpose: 'Made for a test.' } } }),
    helper: name => ({ helpers: { [name]: { purpose: 'Made for a test.' } } }),
    language: name => ({ languages: [name] }),
    'words of a language': name => ({ words: { [name]: { 'made.word': 'Made' } } }),
    brand: name => ({ brands: { [name]: {} } }),
    'side of a brand': name => ({ dark: { [name]: { '--color-text': '#000000' } } }),
    'icon set': name => ({ assets: { iconSets: [{ name, icons: {} }] } }),
    image: name => ({ assets: { images: [{ name }] } }),
    font: name => ({ assets: { fonts: [{ name }] } }),
  };
  for (const [what, given] of Object.entries(named)) {
    test(`is refused for a ${what} when no file can have it, and nothing is written`, () => {
      const before = held(join(scratch, 'names'));
      for (const name of ['../uploads', '../../../other/definition/made', '/made', long]) {
        const answer = change(registry, given(name));
        expect(answer.accepted).toBe(false);
        expect(JSON.stringify(answer)).not.toContain(scratch);
      }
      expect(held(join(scratch, 'names'))).toEqual(before);
      expect(registry.version).toBe(1);
    });
  }

  test('is refused for an area of words too long for a file', () => {
    const words = { [`${long}.made`]: 'Made' };
    expect(change(registry, { words: { en: words, es: words, fr: words } }).problems[0]?.code).toBe('IR913');
  });

  test('may have dots, as a call does', () => {
    expect(change(registry, { cards: [card('made.line')] })).toMatchObject({ accepted: true, written: ['compositions/made.line.json'] });
  });
});

describe('the place a change writes to', () => {
  test('is inside the definition when a folder of it is a link', () => {
    const root = sample('linked');
    const away = join(scratch, 'linked', 'away');
    renameSync(join(root, 'content'), away);
    symlinkSync(away, join(root, 'content'));
    const registry = new Registry(root);
    const before = held(away);
    const answer = change(registry, { content: { made: { en: {}, es: {}, fr: {} } } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems.map(problem => problem.code)).toContain('IR914');
    expect(JSON.stringify(answer)).not.toContain(scratch);
    expect(held(away)).toEqual(before);
    expect(registry.version).toBe(1);
  });

  test('is inside for every path placeIn answers', () => {
    const root = join(scratch, 'wall');
    mkdirSync(join(root, 'cards'), { recursive: true });
    symlinkSync(join(scratch, 'nowhere'), join(root, 'lost'));
    expect(placeIn(root, 'cards/made.json')).toBe(join(root, 'cards', 'made.json'));
    expect(placeIn(root, 'new/folder/made.json')).toBe(join(root, 'new', 'folder', 'made.json'));
    for (const path of ['', '.', '..', '../made.json', 'cards/../../made.json', join(scratch, 'made.json'), join(root, 'cards', 'made.json'), 'lost/made.json', 'a\0b']) expect(() => placeIn(root, path)).toThrow('not a place inside');
    expect(saidWithin(root, new Error(`no file ${root}/cards/made.json in ${root}`))).toBe('no file cards/made.json in .');
  });

  test('is kept to when saved files are laid back', async () => {
    const root = sample('restored');
    mkdirSync(join(scratch, 'restored', 'away'));
    symlinkSync(join(scratch, 'restored', 'away'), join(root, 'linked'));
    const store = new MemoryStore();
    const at = new Date().toISOString();
    await store.save([{ path: '../made.json', content: '{}', base: '', version: 2, at }, { path: 'linked/made.json', content: '{}', base: '', version: 3, at }]);
    const kept = await restore(root, store);
    expect(kept.restored).toEqual([]);
    expect(existsSync(join(scratch, 'restored', 'made.json'))).toBe(false);
    expect(existsSync(join(scratch, 'restored', 'away', 'made.json'))).toBe(false);
  });
});

describe('names that differ only in capital letters', () => {
  test('are not both written, and taking one out leaves the other', () => {
    const root = sample('capitals');
    const registry = new Registry(root);
    const kept = registry.definition.contract.calls['plans.list'];
    const answer = registry.definition.mocks?.['plans.list'];
    expect(change(registry, { cards: [card('made')] }).accepted).toBe(true);
    expect(change(registry, { cards: [card('Made')] }).problems.map(problem => problem.code)).toEqual(['IR915']);
    expect(change(registry, { cards: [card('new-one'), card('New-one', { purpose: 'Another line, for a test.' })] }).accepted).toBe(false);

    expect(change(registry, { calls: { 't.free': kept, 'T.FREE': kept }, mocks: { 't.free': answer } }).accepted).toBe(true);
    expect(change(registry, { mocks: { 'T.FREE': answer } }).problems.map(problem => problem.code)).toEqual(['IR915']);
    expect(change(registry, { calls: { 'T.FREE': null } }).written).toEqual(['contract/calls.json']);
    expect(existsSync(join(root, 'contract', 'mock', 't.free.json'))).toBe(true);
    expect(registry.cannedAnswer('t.free')).toEqual(answer);
  });
});

describe('what a card may name, and a value may hold', () => {
  test('code is not named by a card that is not coded', () => {
    const registry = new Registry(sample('targets'));
    expect(change(registry, { cards: [card('made', { targets: { web: '../../made.txt' } })] }).problems.map(problem => problem.code)).toEqual(['IR916']);
    // A coded card is not sent through the door at all, by anyone.
    expect(change(registry, { cards: [{ name: 'made', level: 'atom', kind: 'coded', purpose: 'Made for a test.', targets: { web: 'made.ts' } }] }).accepted).toBe(false);
    expect(registry.version).toBe(1);
  });

  test('a brand setting is written as it was sent', () => {
    const root = sample('settings');
    const registry = new Registry(root);
    for (const value of ['"$&", serif', '"$1", serif', '"$\'", serif']) {
      expect(change(registry, { brands: { a: { '--font-body': value } } }).accepted).toBe(true);
      expect(loadDefinition(root).brands['a']?.['--font-body']).toBe(value);
    }
  });
});

describe('/backend', () => {
  test('serves the definition\'s own canned answers and nothing else, as they are now', async () => {
    const root = sample('served');
    const calls = JSON.parse(readFileSync(join(root, 'contract', 'calls.json'), 'utf8')) as Record<string, { backend: { method: string; path: string } }>;
    const plans = calls['plans.list']!;
    // A definition whose own file names a call by a path.
    calls['../../../private'] = { ...plans, backend: { method: 'GET', path: '/v2/other' } };
    writeFileSync(join(root, 'contract', 'calls.json'), JSON.stringify(calls));
    writeFileSync(join(scratch, 'served', 'private.json'), '{"private":true}');
    const live = await startLiveFor(new Registry(root), SOURCE_LIVE, {});
    try {
      const get = (path: string): Promise<Response> => fetch(`http://127.0.0.1:${live.port}/backend${path}`);
      const answer = await get(plans.backend.path);
      expect(answer.status).toBe(200);
      expect(answer.headers.get('x-content-type-options')).toBe('nosniff');
      expect(await answer.json()).toEqual(JSON.parse(readFileSync(join(root, 'contract', 'mock', 'plans.list.json'), 'utf8')));
      const other = await get('/v2/other');
      expect(other.status).toBe(404);
      expect(await other.text()).not.toContain('private":true');
      // A file changed by hand is served at the next call.
      writeFileSync(join(root, 'contract', 'mock', 'plans.list.json'), '[]');
      expect(await (await get(plans.backend.path)).json()).toEqual([]);
    } finally {
      await live.close();
    }
  });
});
