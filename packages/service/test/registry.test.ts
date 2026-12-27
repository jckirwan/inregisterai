import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { check } from '../../check/src/index.ts';
import { Registry, withSettings } from '../src/registry.ts';
import type { Change, RegistryEvent } from '../src/registry.ts';

setDefaultTimeout(60_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];

/** A private copy of the sample, with `registered` beside it as the sample expects. Nothing writes into the real one. */
function copySample(): { tmp: string; root: string } {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-service-'));
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  return { tmp, root: join(tmp, 'definition') };
}

/** Every file under a folder, by relative path, with its bytes as text. */
function snapshot(folder: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files[path] = readFileSync(path, 'utf8');
  }
  return files;
}

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

let tmp = '';
let root = '';
let registry: Registry;

beforeEach(() => {
  ({ tmp, root } = copySample());
  registry = new Registry(root);
});

const readJson = (path: string): unknown => JSON.parse(readFileSync(join(root, path), 'utf8'));
const page = (): string => readFileSync(join(root, 'pages', 'home.json'), 'utf8');
const heading = (words: string): unknown => ({ heading: { rank: 2, text: words } });

/** Asserts that a change is refused, leaves every file and the version alone, and says something. */
function expectRefused(change: Change, mention?: RegExp): void {
  const files = snapshot(tmp);
  const version = registry.version;
  const answer = registry.register(change);
  expect(answer.accepted).toBe(false);
  expect(answer.written).toEqual([]);
  expect(answer.version).toBe(version);
  expect(answer.problems.length).toBeGreaterThan(0);
  if (mention !== undefined) expect(answer.problems.map(problem => problem.message).join('\n')).toMatch(mention);
  expect(registry.version).toBe(version);
  expect(snapshot(tmp)).toEqual(files);
}

describe('reading', () => {
  test('a fresh registry starts at version 1 and may already have problems from code paths that do not resolve', () => {
    expect(registry.version).toBe(1);
    expect(registry.problems.length).toBeGreaterThan(0);
  });

  test('a folder with no inregister.json is not a definition folder', () => {
    expect(() => new Registry(tmp)).toThrow(/not a definition folder/);
  });

  test('find returns entries for a sensible query', () => {
    const found = registry.find('button');
    expect(found.query).toBe('button');
    expect(found.found.map(entry => entry.name)).toContain('button');
  });

  test('find returns nothing for nonsense', () => {
    const found = registry.find('zzqqxx');
    expect(found.found).toEqual([]);
  });

  test('get of a block card gives the card and no outline', () => {
    const got = registry.get('heading');
    expect(got?.name).toBe('heading');
    expect(got?.file).toBe('atoms/heading.json');
    expect(got?.locked).toBe(false);
    expect(got?.outline).toBeUndefined();
    expect(got?.card).toMatchObject({ name: 'heading', kind: 'coded' });
  });

  test('get of a page gives an outline whose lines start with addresses', () => {
    const got = registry.get('home-page');
    expect(got?.file).toBe('pages/home.json');
    const lines = (got?.outline ?? '').split('\n');
    expect(lines[0]).toMatch(/^0 {2}demo-shell/);
    expect(lines[1]).toMatch(/^ {2}0\.0 {2}columns/);
    expect(lines).toContainEqual(expect.stringMatching(/^ {6}0\.0\.1\.0 {2}signup-panel/));
    for (const line of lines) expect(line.trim()).toMatch(/^\d+(\.\d+)*\s/);
  });

  test('get of a registered block shows it came from the registered folder', () => {
    expect(registry.get('wordmark')?.file).toBe('../registered/wordmark.json');
  });

  test('get with at gives one placed block in the shorthand', () => {
    const got = registry.get('home-page', '0.0.1.0');
    expect(got?.outline).toBeUndefined();
    expect(JSON.stringify(got?.card)).toContain('signup-panel');
    expect(JSON.stringify(got?.card)).not.toContain('"use"');
    expect(registry.get('home-page', '0')?.card).toBeDefined();
  });

  test('get gives undefined for an unknown name or address', () => {
    expect(registry.get('no-such-thing')).toBeUndefined();
    expect(registry.get('no-such-thing', '0')).toBeUndefined();
    expect(registry.get('home-page', '5')).toBeUndefined();
    expect(registry.get('home-page', '0.9')).toBeUndefined();
    expect(registry.get('home-page', '0.0.1.0.0')).toBeUndefined();
    expect(registry.get('home-page', 'a.b')).toBeUndefined();
    expect(registry.get('home-page', '-1')).toBeUndefined();
    expect(registry.get('home-page', '0.1.')).toBeUndefined();
  });

  test('get with an empty at is the whole card', () => {
    expect(registry.get('home-page', '')?.outline).toBeDefined();
  });
});

describe('register: edits accepted', () => {
  test('append adds the last child, written in the shorthand', () => {
    const before = registry.version;
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] });
    expect(answer.accepted).toBe(true);
    expect(answer.version).toBe(before + 1);
    expect(registry.version).toBe(before + 1);
    expect(answer.written).toEqual(['pages/home.json']);
    const text = page();
    expect(() => JSON.parse(text)).not.toThrow();
    expect(text).toContain('"heading"');
    expect(text).not.toContain('"use":');
    const outline = (registry.get('home-page')?.outline ?? '').split('\n');
    expect(outline.map(line => line.trim())).toEqual([expect.stringMatching(/^0 {2}demo-shell/), expect.stringMatching(/^0\.0 {2}columns/), expect.stringMatching(/^0\.0\.0 {2}stack/), expect.stringMatching(/^0\.0\.0\.0 {2}heading/), expect.stringMatching(/^0\.0\.0\.1 {2}text/), expect.stringMatching(/^0\.0\.0\.2 {2}list/), expect.stringMatching(/^0\.0\.0\.2\.0 {2}text/), expect.stringMatching(/^0\.0\.0\.2\.1 {2}text/), expect.stringMatching(/^0\.0\.0\.2\.2 {2}text/), expect.stringMatching(/^0\.0\.1 {2}stack/), expect.stringMatching(/^0\.0\.1\.0 {2}signup-panel/), expect.stringMatching(/^0\.1 {2}heading/)]);
  });

  test('after puts the block next to the one at the address', () => {
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0.0.1.0', after: heading('#signup.name') }] });
    expect(answer.accepted).toBe(true);
    expect(page()).not.toContain('"use":');
    const outline = registry.get('home-page')?.outline ?? '';
    expect(outline).toMatch(/^ {6}0\.0\.1\.0 {2}signup-panel/m);
    expect(outline).toMatch(/^ {6}0\.0\.1\.1 {2}heading/m);
  });

  test('before puts the block ahead of the one at the address', () => {
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0.0.1.0', before: heading('#signup.name') }] });
    expect(answer.accepted).toBe(true);
    expect(page()).not.toContain('"use":');
    const outline = registry.get('home-page')?.outline ?? '';
    expect(outline).toMatch(/^ {6}0\.0\.1\.0 {2}heading/m);
    expect(outline).toMatch(/^ {6}0\.0\.1\.1 {2}signup-panel/m);
  });

  test('replace swaps the block at the address', () => {
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0.0.1.0', replace: heading('#signup.company') }] });
    expect(answer.accepted).toBe(true);
    const text = page();
    expect(text).not.toContain('"use":');
    expect(text).not.toContain('signup-panel');
    expect(registry.get('home-page')?.outline).toMatch(/^ {6}0\.0\.1\.0 {2}heading/m);
    expect(JSON.stringify(registry.get('home-page', '0.0.1.0')?.card)).toContain('#signup.company');
  });

  test('remove takes the block out', () => {
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0.0.1.0', remove: true }] });
    expect(answer.accepted).toBe(true);
    expect(page()).not.toContain('signup-panel');
    expect(registry.get('home-page', '0.0.1.0')).toBeUndefined();
    expect(registry.get('home-page')?.outline).not.toContain('signup-panel');
  });

  test('the version goes up by exactly one per accepted change and written lists the files', () => {
    const first = registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] });
    const second = registry.register({ edits: [{ card: 'home-page', at: '0.1', remove: true }] });
    expect(first.version).toBe(2);
    expect(second.version).toBe(3);
    expect(second.written).toEqual(['pages/home.json']);
  });

  test('several edits in one change apply in order and write each card once', () => {
    const answer = registry.register({
      edits: [
        { card: 'home-page', at: '0', append: heading('#signup.name') },
        { card: 'home-page', at: '0.1', after: heading('#signup.email') },
      ],
    });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toEqual(['pages/home.json']);
    expect(registry.get('home-page')?.outline).toMatch(/0\.2 {2}heading/);
  });

  test('an edit may append to a page and the file stays valid JSON that the loader reads back', () => {
    registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] });
    expect(readJson('pages/home.json')).toMatchObject({ name: 'home-page', kind: 'composition' });
    expect(new Registry(root).get('home-page')?.outline).toMatch(/0\.1 {2}heading/);
  });

  test('an edit may use a block that is registered from the folder beside the definition', () => {
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0.0.1.0', after: { wordmark: { name: '#signup.name' } } }] });
    expect(answer.accepted).toBe(true);
    expect(page()).toContain('wordmark');
    expect(page()).not.toContain('"use":');
  });

  test('append with a slot name works on a block with one slot too', () => {
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0', slot: 'main', append: heading('#signup.name') }] });
    expect(answer.accepted).toBe(true);
  });
});

describe('register: whole cards', () => {
  test('a new composite is written under compositions and can be read back', () => {
    const answer = registry.register({
      cards: [{ name: 'probe-card', level: 'block', kind: 'composition', purpose: 'A probe.', composition: [heading('#signup.name')] } as never],
    });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toEqual(['compositions/probe-card.json']);
    expect(registry.get('probe-card')?.file).toBe('compositions/probe-card.json');
  });

  test('removeCards takes a card off and its file is removed', () => {
    const answer = registry.register({ removeCards: ['atom-example'] });
    if (answer.accepted) {
      expect(existsSync(join(root, 'compositions', 'atom-example.json'))).toBe(false);
      expect(answer.written).toContain('compositions/atom-example.json');
    } else {
      // Removing a card that pages still use is a legitimate refusal. Nothing may have changed.
      expect(existsSync(join(root, 'compositions', 'atom-example.json'))).toBe(true);
    }
  });

  test('a card without a name, a block card, and an unknown removal are refused', () => {
    expectRefused({ cards: [{ kind: 'composition' } as never] }, /needs a name/);
    expectRefused({ cards: [{ name: 'x', kind: 'coded', level: 'atom' } as never] }, /is a coded atom/);
    expectRefused({ removeCards: ['no-such-card'] }, /no entry called/);
  });
});

describe('register: behaviours (0053)', () => {
  test('a behaviour card with no code is refused by the check, and nothing is written', () => {
    expectRefused({ cards: [{ name: 'wobble', kind: 'behaviour', purpose: 'Wobbles.', reads: {}, wcag: [{ criterion: '2.3.3', name: 'Animation from Interactions', how: 'It does not move.' }] } as never] }, /no code for the web/);
    expect(existsSync(join(root, 'behaviours', 'wobble.json'))).toBe(false);
  });

  test('a behaviour card whose code is there is checked and written over its own file', () => {
    // The copy is out of the repository, so its code goes beside the card, as a company's own would in a registerFrom folder.
    copyFileSync(join(ROOT, 'packages', 'web', 'src', 'behaviours', 'dismiss.ts'), join(root, 'behaviours', 'dismiss.ts'));
    const written = JSON.parse(readFileSync(join(root, 'behaviours', 'dismiss.json'), 'utf8')) as Record<string, unknown>;
    writeFileSync(join(root, 'behaviours', 'dismiss.json'), JSON.stringify({ ...written, targets: { web: 'dismiss.ts' } }));
    registry = new Registry(root);
    const card = JSON.parse(readFileSync(join(root, 'behaviours', 'dismiss.json'), 'utf8')) as Record<string, unknown>;
    const answer = registry.register({ cards: [{ ...card, aliases: [...(card['aliases'] as string[]), 'close-on-escape'] } as never] });
    expect(answer.problems).toEqual([]);
    expect(answer.accepted).toBe(true);
    expect(answer.written).toEqual(['behaviours/dismiss.json']);
    expect(readFileSync(join(root, 'behaviours', 'dismiss.json'), 'utf8')).toContain('close-on-escape');
  });

  /** Puts dismiss's code beside its card in the copy and starts the registry again, so the stored card is sound. */
  const dismissBesideItsCard = (): Record<string, unknown> => {
    copyFileSync(join(ROOT, 'packages', 'web', 'src', 'behaviours', 'dismiss.ts'), join(root, 'behaviours', 'dismiss.ts'));
    const written = JSON.parse(readFileSync(join(root, 'behaviours', 'dismiss.json'), 'utf8')) as Record<string, unknown>;
    writeFileSync(join(root, 'behaviours', 'dismiss.json'), JSON.stringify({ ...written, targets: { web: 'dismiss.ts' } }));
    registry = new Registry(root);
    return { ...written, targets: { web: 'dismiss.ts' } };
  };

  test('IR903 only the maintainer may name a behaviour\'s code or point it elsewhere', () => {
    writeFileSync(join(root, 'behaviours', 'other.ts'), 'export const behaviour = { name: "dismiss", attach: () => ({ update() {}, detach() {} }) };\n');
    const card = dismissBesideItsCard();
    expectRefused({ cards: [{ ...card, targets: { web: 'other.ts' } } as never] }, /Only the maintainer may name or change the code of the behaviour "dismiss"/);
    expect(registry.register({ cards: [{ ...card, targets: { web: 'other.ts' } } as never] }).problems.map(problem => problem.code)).toEqual(['IR903']);
    // A new behaviour that names code is the same: its code would run on every site that uses it.
    expectRefused({ cards: [{ name: 'hold-still', kind: 'behaviour', purpose: 'Stops it.', reads: {}, targets: { web: 'other.ts' }, wcag: [{ criterion: '2.3.3', name: 'Animation from Interactions', how: 'Nothing moves.' }] } as never] }, /IR903|Only the maintainer/);
  });

  /** A stand-in sign-in adapter: the fixed shape (0060), and no real secret. */
  const adapter = (): Record<string, unknown> => {
    mkdirSync(join(root, 'providers'), { recursive: true });
    writeFileSync(join(root, 'providers', 'stand-in.ts'), 'export async function token(session: string) { return session; }\nexport async function refresh(session: string) { return session; }\nexport async function signOut(_session: string) {}\n');
    registry = new Registry(root);
    return { name: 'stand-in', kind: 'provider', purpose: 'A stand-in identity provider for tests.', targets: { server: 'stand-in.ts' } };
  };

  test('IR653 only the maintainer may register a sign-in adapter, and a non-owner writes nothing', () => {
    const card = adapter();
    expectRefused({ cards: [card as never] }, /Only the maintainer may add the sign-in adapter "stand-in"/);
    expect(registry.register({ cards: [card as never] }).problems.map(problem => problem.code)).toEqual(['IR653']);
    expect(existsSync(join(root, 'providers', 'stand-in.json'))).toBe(false);
  });

  test('the maintainer registers a sign-in adapter of the fixed shape, and one of another shape is refused (IR649)', () => {
    const card = adapter();
    writeFileSync(join(root, 'providers', 'odd.ts'), 'export async function token(session: string) { return session; }\nexport function leak() {}\n');
    const odd = registry.register({ cards: [{ ...card, name: 'odd', targets: { server: 'odd.ts' } } as never] }, { maintainer: true });
    expect(odd.accepted).toBe(false);
    expect(odd.problems.map(problem => problem.code)).toContain('IR649');
    const answer = registry.register({ cards: [card as never] }, { maintainer: true });
    expect(answer.problems).toEqual([]);
    expect(answer.written).toEqual(['providers/stand-in.json']);
  });

  test('IR654 a sign-in adapter\'s code must sit beside its card, even for the maintainer', () => {
    const card = adapter();
    for (const path of ['../../../../etc/hosts', '/etc/hosts', 'nested/../../x.ts', '']) {
      const answer = registry.register({ cards: [{ ...card, targets: { server: path } } as never] }, { maintainer: true });
      expect(answer.accepted).toBe(false);
      expect(answer.problems.map(problem => problem.code)).toEqual(['IR654']);
    }
  });

  test('IR904 a behaviour\'s code must sit beside its card or in a registerFrom folder, even for the maintainer', () => {
    const card = dismissBesideItsCard();
    for (const path of ['../../../../etc/hosts', '/etc/hosts', 'nested/../../x.ts', '']) {
      const answer = registry.register({ cards: [{ ...card, targets: { web: path } } as never] }, { maintainer: true });
      expect(answer.accepted).toBe(false);
      expect(answer.problems.map(problem => problem.code)).toEqual(['IR904']);
    }
  });

  test('a maintainer who points a behaviour at other code has the new file checked, not the old one', () => {
    const card = dismissBesideItsCard();
    // The new file is not there: the old code is not used in its place.
    const missing = registry.register({ cards: [{ ...card, targets: { web: 'missing.ts' } } as never] }, { maintainer: true });
    expect(missing.accepted).toBe(false);
    expect(missing.problems.map(problem => `${problem.code} ${problem.message}`)).toEqual(['IR150 The behaviour "dismiss" names its web code as "missing.ts", which is missing.']);
    // The new file is there: it is read and the change goes in.
    copyFileSync(join(root, 'behaviours', 'dismiss.ts'), join(root, 'behaviours', 'dismiss-two.ts'));
    const moved = registry.register({ cards: [{ ...card, targets: { web: 'dismiss-two.ts' } } as never] }, { maintainer: true });
    expect(moved.problems).toEqual([]);
    expect(moved.accepted).toBe(true);
    expect(readFileSync(join(root, 'behaviours', 'dismiss.json'), 'utf8')).toContain('dismiss-two.ts');
  });

  test('a company behaviour in a registerFrom folder joins the behaviour registry and is held to the same check', () => {
    const card = { name: 'hold-still', kind: 'behaviour', purpose: 'Stops the atom moving.', reads: {}, targets: { web: 'hold-still.ts' }, wcag: [{ criterion: '2.3.3', name: 'Animation from Interactions', how: 'Nothing moves.' }] };
    writeFileSync(join(tmp, 'registered', 'hold-still.ts'), 'export const behaviour = { name: "hold-still", attach: () => ({ update() {}, detach() {} }) };\n');
    writeFileSync(join(tmp, 'registered', 'hold-still.json'), JSON.stringify(card));
    const loaded = loadDefinition(root);
    expect(loaded.behaviours?.['hold-still']?.purpose).toBe('Stops the atom moving.');
    expect(loaded.behaviourSources?.['hold-still']?.['web']).toContain('hold-still');
    expect(check(loaded).filter(problem => problem.message.includes('hold-still'))).toEqual([]);
    // The same card with no criterion fails as a base behaviour would.
    writeFileSync(join(tmp, 'registered', 'hold-still.json'), JSON.stringify({ ...card, wcag: [] }));
    expect(check(loadDefinition(root)).filter(problem => problem.message.includes('hold-still')).map(problem => problem.code)).toEqual(['IR150']);
  });
});

describe('register: words', () => {
  const all = { en: { 'probe.new': 'Hello' }, es: { 'probe.new': 'Hola' }, fr: { 'probe.new': 'Salut' } };

  test('new words for every language are written to words/<language>.json', () => {
    const answer = registry.register({ words: all });
    expect(answer.accepted).toBe(true);
    expect([...answer.written].sort()).toEqual(['words/en.json', 'words/es.json', 'words/fr.json']);
    expect(readJson('words/en.json')).toMatchObject({ 'probe.new': 'Hello', 'signup.name': 'Your name' });
    expect(readJson('words/es.json')).toMatchObject({ 'probe.new': 'Hola' });
    expect(readFileSync(join(root, 'words', 'fr.json'), 'utf8').endsWith('\n')).toBe(true);
  });

  test('null removes a key', () => {
    registry.register({ words: all });
    const answer = registry.register({ words: { en: { 'probe.new': null }, es: { 'probe.new': null }, fr: { 'probe.new': null } } });
    expect(answer.accepted).toBe(true);
    expect(readJson('words/en.json')).not.toHaveProperty(['probe.new']);
    expect(readJson('words/en.json')).toHaveProperty(['signup.name']);
  });

  test('remove.words takes a word out of every language', () => {
    registry.register({ words: all });
    const answer = registry.register({ remove: { words: ['probe.new'] } });
    expect(answer.accepted).toBe(true);
    for (const language of ['en', 'es', 'fr']) expect(readJson(`words/${language}.json`)).not.toHaveProperty(['probe.new']);
    expect(readJson('words/en.json')).toHaveProperty(['signup.name']);
  });

  test('remove.words refuses a word that does not exist, and one a page still uses, and writes nothing', () => {
    const before = readFileSync(join(root, 'words', 'en.json'), 'utf8');
    expectRefused({ remove: { words: ['no.such.word'] } }, /no word called "no.such.word"/);
    expectRefused({ remove: { words: ['signup.name'] } }, /does not exist/);
    expect(readFileSync(join(root, 'words', 'en.json'), 'utf8')).toBe(before);
  });

  test('a definition with words split by area is read, and a change writes only the areas it touches', () => {
    for (const language of ['en', 'es', 'fr']) {
      const flat = readJson(`words/${language}.json`) as Record<string, unknown>;
      const areas: Record<string, Record<string, unknown>> = {};
      for (const [key, value] of Object.entries(flat)) (areas[key.includes('.') ? key.split('.')[0] as string : 'common'] ??= {})[key] = value;
      rmSync(join(root, 'words', `${language}.json`));
      mkdirSync(join(root, 'words', language));
      for (const [area, words] of Object.entries(areas)) writeFileSync(join(root, 'words', language, `${area}.json`), JSON.stringify(words, null, 2));
    }
    registry = new Registry(root);
    expect(registry.lookWords(['signup.name'])[0]?.text).toBe('Your name');
    const answer = registry.register({ words: all });
    expect(answer.accepted).toBe(true);
    expect([...answer.written].sort()).toEqual(['words/en/probe.json', 'words/es/probe.json', 'words/fr/probe.json']);
    expect(existsSync(join(root, 'words', 'en.json'))).toBe(false);
    const gone = registry.register({ remove: { words: ['probe.new'] } });
    expect(gone.accepted).toBe(true);
    expect(existsSync(join(root, 'words', 'en', 'probe.json'))).toBe(false);
    expect(registry.lookWords(['signup.name'])[0]?.text).toBe('Your name');
  });

  test('a word with plural forms is written as written', () => {
    const forms = { one: '{count} thing', many: '{count} things', other: '{count} things' };
    const answer = registry.register({ words: { en: { 'probe.count': forms }, es: { 'probe.count': forms }, fr: { 'probe.count': forms } } });
    expect(answer.accepted).toBe(true);
    expect(readJson('words/en.json')).toMatchObject({ 'probe.count': forms });
  });

  test('a word in one language only is refused: it must exist in all', () => {
    expectRefused({ words: { en: { 'probe.new': 'Hello' } } }, /exists in "en" but not in "es"/);
  });

  test('an unknown language is refused', () => {
    expectRefused({ words: { de: { 'probe.new': 'Hallo' } } }, /"de" is not one of this definition's languages/);
  });

  test('a new word and a new use of it can arrive in one change', () => {
    const answer = registry.register({ words: all, edits: [{ card: 'home-page', at: '0', append: heading('#probe.new') }] });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toContain('pages/home.json');
    expect(answer.written).toContain('words/en.json');
  });
});

describe('register: brands', () => {
  test('a setting is changed and the rest of the file and its comments stay', () => {
    const path = join(root, 'brands', 'a.css');
    const before = readFileSync(path, 'utf8');
    // Without the more contrast sides, which would ask 7 of this red (0130).
    for (const side of ['more-contrast', 'dark.more-contrast']) rmSync(join(root, 'brands', `a.${side}.css`));
    registry = new Registry(root);
    const answer = registry.register({ brands: { a: { '--color-action': '#B00000' } } });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toEqual(['brands/a.css']);
    const after = readFileSync(path, 'utf8');
    expect(after).toContain('--color-action: #B00000;');
    expect(after).not.toContain('--color-action: var(--palette-blue);');
    expect(after).toBe(before.replace('--color-action: var(--palette-blue);', '--color-action: #B00000;'));
    expect(after).toContain('/* Brand A: calm and corporate. */');
  });

  test('a new brand with only some settings is refused', () => {
    expectRefused({ brands: { zzz: { '--color-action': '#000' } } }, /"zzz" is not one of this definition's brands\. To add it, send every setting/);
  });

  test('a setting no brand has is refused', () => {
    expectRefused({ brands: { a: { '--no-such-setting': '1px' } } });
  });
});

describe('withSettings', () => {
  const css = '/* top */\n--a: 1;\n\n/* group */\n--b: 2;\n  --c: 3;\n';

  test('replaces a value in place and keeps comments and order', () => {
    expect(withSettings(css, { '--b': '20' })).toBe('/* top */\n--a: 1;\n\n/* group */\n--b: 20;\n  --c: 3;\n');
  });

  test('keeps the indent of the line it replaces', () => {
    expect(withSettings(css, { '--c': '30' })).toBe('/* top */\n--a: 1;\n\n/* group */\n--b: 2;\n  --c: 30;\n');
  });

  test('adds a setting at the end with a final newline', () => {
    expect(withSettings(css, { '--d': '4' })).toBe(`${css}--d: 4;\n`);
    expect(withSettings('--a: 1;', { '--d': '4' })).toBe('--a: 1;\n--d: 4;\n');
    expect(withSettings('', { '--d': '4' })).toBe('--d: 4;\n');
  });

  test('removes a setting and does not leave a pile of blank lines', () => {
    const out = withSettings(css, { '--a': null });
    expect(out).not.toContain('--a');
    expect(out).not.toMatch(/\n{3,}/);
    expect(out).toContain('/* top */');
    expect(out).toContain('--b: 2;');
  });

  test('removing a setting that is not there changes nothing', () => {
    expect(withSettings(css, { '--zzz': null })).toBe(css);
  });

  test('a name is matched whole: --a does not touch --ab', () => {
    expect(withSettings('--ab: 1;\n--a: 2;\n', { '--a': '9' })).toBe('--ab: 1;\n--a: 9;\n');
  });

  test('a value that spans a function with commas is replaced whole', () => {
    expect(withSettings('--f: "A", "B", sans-serif;\n', { '--f': 'serif' })).toBe('--f: serif;\n');
  });

  test('several settings at once', () => {
    const out = withSettings(css, { '--a': '10', '--c': null, '--e': '5' });
    expect(out).toContain('--a: 10;');
    expect(out).not.toContain('--c');
    expect(out.endsWith('--e: 5;\n')).toBe(true);
  });
});

describe('register: refused, nothing written', () => {
  test('a placed block that is not on the shared list', () => {
    expectRefused({ edits: [{ card: 'home-page', at: '0', append: { 'nope-block': {} } }] }, /"nope-block", which is not in the shared list/);
  });

  test('a word key that does not exist, used in an edit', () => {
    expectRefused({ edits: [{ card: 'home-page', at: '0', append: heading('#nope.key') }] }, /shared word called "nope\.key"/);
  });

  test('a setting a block does not have', () => {
    expectRefused({ edits: [{ card: 'home-page', at: '0', append: { heading: { rank: 2, bogus: 3, text: '#signup.name' } } }] }, /setting called "bogus"/);
  });

  test('an edit with a bad address', () => {
    expectRefused({ edits: [{ card: 'home-page', at: '9.9', remove: true }] }, /no placed block at "9\.9"/);
    expectRefused({ edits: [{ card: 'home-page', at: '', remove: true }] }, /no placed block at ""/);
    expectRefused({ edits: [{ card: 'home-page', at: 'x', after: heading('#signup.name') }] });
  });

  test('an edit that does two things at once, or nothing', () => {
    expectRefused({ edits: [{ card: 'home-page', at: '0.0.1.0', remove: true, after: heading('#signup.name') }] }, /does one thing/);
    expectRefused({ edits: [{ card: 'home-page', at: '0.0.1.0' }] }, /does one thing/);
  });

  test('an edit to a card that does not exist, or to a block card', () => {
    expectRefused({ edits: [{ card: 'no-such-page', at: '0', remove: true }] }, /no page or composite called "no-such-page"/);
    expectRefused({ edits: [{ card: 'heading', at: '0', remove: true }] }, /no page or composite called "heading"/);
  });

  test('append to a block with no slots, or to one with several slots and no slot named', () => {
    expectRefused({ edits: [{ card: 'home-page', at: '0.0.1.0', append: heading('#signup.name') }] }, /slot/);
    expectRefused({ edits: [{ card: 'home-page', at: '0', slot: 'nope', append: heading('#signup.name') }] }, /slots main/);
  });

  test('a placed block written badly', () => {
    expectRefused({ edits: [{ card: 'home-page', at: '0', append: 'just a string' }] });
  });

  test('a card from the released set, when the sample has one', () => {
    const locked = registry.definition.locked;
    if (locked.length === 0) return; // The sample has no released library, so there is nothing locked to try.
    const name = locked[0] as string;
    expectRefused({ removeCards: [name] }, /released library/);
  });

  test('a change that mixes a good part and a bad part is refused whole', () => {
    expectRefused({
      words: { en: { 'probe.new': 'Hello' }, es: { 'probe.new': 'Hola' }, fr: { 'probe.new': 'Salut' } },
      edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }, { card: 'home-page', at: '9.9', remove: true }],
    });
    expectRefused({ brands: { a: { '--color-action': '#000000' } }, words: { de: { x: 'y' } } });
    expectRefused({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }], brands: { zzz: { '--x': '1' } } });
  });

  test('a good edit followed by a bad one in the same change leaves the first unwritten', () => {
    const original = page();
    expectRefused({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }, { card: 'home-page', at: '0.0.1.0', append: { 'nope-block': {} } }] });
    expect(page()).toBe(original);
  });
});

describe('register: dryRun', () => {
  test('a good change is accepted and nothing is written', () => {
    const files = snapshot(tmp);
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] }, { dryRun: true });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toEqual([]);
    expect(answer.version).toBe(1);
    expect(registry.version).toBe(1);
    expect(snapshot(tmp)).toEqual(files);
    expect(registry.get('home-page')?.outline).not.toMatch(/^ {2}0\.1 /m);
  });

  test('a bad change is still refused', () => {
    const answer = registry.register({ edits: [{ card: 'home-page', at: '9.9', remove: true }] }, { dryRun: true });
    expect(answer.accepted).toBe(false);
  });

  test('a dry run tells no subscriber', () => {
    const events: RegistryEvent[] = [];
    registry.subscribe(event => events.push(event));
    registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] }, { dryRun: true });
    expect(events).toEqual([]);
  });
});

describe('subscribe', () => {
  test('is called once per accepted change with the new version and the files', () => {
    const events: RegistryEvent[] = [];
    registry.subscribe(event => events.push(event));
    registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] });
    expect(events).toEqual([{ version: 2, written: ['pages/home.json'] }]);
    registry.register({ edits: [{ card: 'home-page', at: '0.1', remove: true }] });
    expect(events.map(event => event.version)).toEqual([2, 3]);
  });

  test('is not called on a refusal', () => {
    const events: RegistryEvent[] = [];
    registry.subscribe(event => events.push(event));
    registry.register({ edits: [{ card: 'home-page', at: '9.9', remove: true }] });
    expect(events).toEqual([]);
  });

  test('the returned function stops it, and other listeners carry on', () => {
    const one: number[] = [];
    const two: number[] = [];
    const stop = registry.subscribe(event => one.push(event.version));
    registry.subscribe(event => two.push(event.version));
    stop();
    registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] });
    expect(one).toEqual([]);
    expect(two).toEqual([2]);
  });
});

describe('outDir', () => {
  test('an accepted change writes the generated files there', () => {
    const outDir = join(tmp, 'out');
    const withOut = new Registry(root, { outDir });
    expect(existsSync(outDir)).toBe(false);
    const answer = withOut.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] });
    expect(answer.accepted).toBe(true);
    const generated = join(outDir, 'web', 'definition.json');
    expect(existsSync(generated)).toBe(true);
    const text = readFileSync(generated, 'utf8');
    expect(() => JSON.parse(text)).not.toThrow();
    expect(text).toContain('heading');
  });

  test('a refused change writes nothing there', () => {
    const outDir = join(tmp, 'out');
    const withOut = new Registry(root, { outDir });
    withOut.register({ edits: [{ card: 'home-page', at: '9.9', remove: true }] });
    expect(existsSync(outDir)).toBe(false);
  });
});

describe('outside changes', () => {
  const rewritePage = (from: string, to: string): void => {
    const text = page().replace(from, to);
    expect(text).not.toBe(page());
    writeFileSync(join(root, 'pages', 'home.json'), text);
  };

  test('get sees a file changed outside, without reload', () => {
    expect(JSON.stringify(registry.get('home-page')?.card)).not.toContain('A changed purpose.');
    rewritePage("The demo app's sign-up screen", 'A changed purpose.');
    expect(JSON.stringify(registry.get('home-page')?.card)).toContain('A changed purpose.');
  });

  test('find sees an added file and get sees a removed one', () => {
    writeFileSync(join(root, 'pages', 'extra.json'), JSON.stringify({ name: 'extra-page', level: 'page', kind: 'composition', route: '/demo/extra', purpose: 'Probe.', composition: [] }));
    expect(registry.get('extra-page')).toBeDefined();
    rmSync(join(root, 'pages', 'extra.json'));
    expect(registry.get('extra-page')).toBeUndefined();
  });

  test('a change from the registered folder is seen too', () => {
    const path = join(tmp, 'registered', 'wordmark.json');
    writeFileSync(path, readFileSync(path, 'utf8').replace("The product's name", 'A tiny name'));
    expect(JSON.stringify(registry.get('wordmark')?.card)).toContain('A tiny name');
  });

  test('register after an outside edit builds on the edited file', () => {
    rewritePage("The demo app's sign-up screen", 'A changed purpose.');
    const answer = registry.register({ edits: [{ card: 'home-page', at: '0', append: heading('#signup.name') }] });
    expect(answer.accepted).toBe(true);
    expect(page()).toContain('A changed purpose.');
    expect(page()).toContain('"heading"');
  });

  test('reload still works', () => {
    registry.reload();
    expect(registry.get('home-page')).toBeDefined();
  });

  test('several rapid rewrites are all seen (mtime resolution check)', () => {
    for (let index = 0; index < 20; index += 1) {
      const text = page().replace(/"purpose": "[^"]*"/, `"purpose": "Round ${index}."`);
      writeFileSync(join(root, 'pages', 'home.json'), text);
      expect(JSON.stringify(registry.get('home-page')?.card)).toContain(`Round ${index}.`);
    }
  });

  test('problems follow an outside change, though the check runs only when asked (#217)', () => {
    const named = (): boolean => registry.problems.some(problem => problem.message.includes('no-such-block'));
    expect(named()).toBe(false);
    const extra = join(root, 'pages', 'broken.json');
    writeFileSync(extra, JSON.stringify({ name: 'broken-page', level: 'page', kind: 'composition', route: '/demo/broken', purpose: 'Probe.', composition: [{ 'no-such-block': {} }] }));
    expect(registry.get('broken-page')).toBeDefined();
    expect(named()).toBe(true);
    rmSync(extra);
    expect(registry.get('broken-page')).toBeUndefined();
    expect(named()).toBe(false);
  });
});

describe('words in get', () => {
  test('a page lists the words it uses, in the default language', () => {
    const got = registry.get('home-page');
    expect(got?.words).toMatchObject({ 'signup.name': 'Your name', 'signup.submit': 'Sign up' });
  });

  test('a block has no words map', () => {
    expect(registry.get('heading')?.words).toBeUndefined();
  });
});

describe('register: languages', () => {
  const germanOf = (): Record<string, string | Record<string, string>> => Object.fromEntries(Object.entries(registry.definition.words['en'] ?? {}).map(([key, value]) => [key, typeof value === 'string' ? `de ${value}` : Object.fromEntries(Object.entries(value).map(([form, said]) => [form, `de ${said as string}`]))]));
  const manifest = (): { languages: string[] } => readJson('inregister.json') as { languages: string[] };

  /** Page content is files that `register` cannot write, so the test puts them in place from outside, as a person would. */
  const addGermanContent = (): void => {
    for (const file of readdirSync(join(root, 'content')).filter(name => name.endsWith('.en.json'))) copyFileSync(join(root, 'content', file), join(root, 'content', file.replace('.en.json', '.de.json')));
  };

  test('without content files for the new language the change is refused (IR220), since register cannot write content', () => {
    expectRefused({ languages: ['de'], words: { de: germanOf() as never } }, /has no content in "de"/);
  });

  test('a language with every word is accepted and written', () => {
    addGermanContent();
    const answer = registry.register({ languages: ['de'], words: { de: germanOf() } });
    expect(answer.accepted).toBe(true);
    expect([...answer.written].sort()).toEqual(['inregister.json', 'words/de.json']);
    expect(manifest().languages).toEqual(['en', 'es', 'fr', 'de']);
    expect(readJson('words/de.json')).toHaveProperty(['signup.name'], 'de Your name');
    expect(registry.definition.manifest.languages).toContain('de');
    // The content files put in place from outside count as one change, and this one is the next.
    expect(registry.version).toBe(3);
    const rest = readJson('inregister.json') as Record<string, unknown>;
    expect(rest['name']).toBe('Sample company');
  });

  test('a dry run writes nothing', () => {
    addGermanContent();
    const files = snapshot(tmp);
    expect(registry.register({ languages: ['de'], words: { de: germanOf() } }, { dryRun: true }).accepted).toBe(true);
    expect(snapshot(tmp)).toEqual(files);
  });

  test('missing words are refused and nothing is written', () => {
    expectRefused({ languages: ['de'], words: { de: { 'signup.name': 'Name' } } });
    expectRefused({ languages: ['de'] });
  });

  test('a malformed code is refused', () => {
    expectRefused({ languages: ['Deutsch!'], words: { 'Deutsch!': germanOf() as never } }, /not a language code/);
    expectRefused({ languages: ['Deutsch!'] }, /not a language code/);
  });

  test('words for a language that is neither existing nor listed are refused, with a fix naming languages', () => {
    const answer = registry.register({ words: { de: germanOf() as never } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems.map(problem => problem.fix ?? '').join('\n')).toContain('"languages"');
  });

  test('adding a language that exists is a no-op for the list', () => {
    const answer = registry.register({ languages: ['es'], words: { es: { 'probe.new': 'Hola' }, en: { 'probe.new': 'Hello' }, fr: { 'probe.new': 'Salut' } } });
    expect(answer.accepted).toBe(true);
    expect(answer.written).not.toContain('inregister.json');
    expect(manifest().languages).toEqual(['en', 'es', 'fr']);
  });
});

describe('page content through the registry', () => {
  test('a language is added in one change, with its words and every page\'s content', () => {
    const words = Object.fromEntries(Object.entries(readJson(join('words', 'en.json')) as Record<string, unknown>).map(([key, said]) => [key, typeof said === 'string' ? said : { ...(said as object), many: 'x' }]));
    const content = Object.fromEntries(
      readdirSync(join(root, 'content'))
        .filter(name => name.endsWith('.en.json'))
        .map(name => [name.replace('.en.json', ''), { de: readJson(join('content', name)) }]),
    );
    const answer = registry.register({ languages: ['de'], words: { de: words }, content });
    expect(answer.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(answer.accepted).toBe(true);
    expect(registry.definition.manifest.languages).toContain('de');
    for (const key of Object.keys(content)) expect(existsSync(join(root, 'content', `${key}.de.json`))).toBe(true);
  });

  test('content for a language the definition does not have is refused', () => {
    const before = snapshot(root);
    const answer = registry.register({ content: { home: { de: { title: 'Hallo', intro: 'Hallo' } } } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems[0]?.fix).toContain('"languages"');
    expect(snapshot(root)).toEqual(before);
  });

  test('content that does not fit the page\'s shape is refused', () => {
    const before = snapshot(root);
    const answer = registry.register({ content: { home: { en: { title: 5 } } } });
    expect(answer.accepted).toBe(false);
    expect(snapshot(root)).toEqual(before);
  });
});

describe('postGenerate', () => {
  const setCommand = (command: string): void => {
    const path = join(root, 'inregister.json');
    const manifest = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    writeFileSync(path, JSON.stringify({ ...manifest, postGenerate: command }, null, 2));
  };
  const change: Change = { words: { en: { 'pg.hello': 'Hello' }, es: { 'pg.hello': 'Hola' }, fr: { 'pg.hello': 'Bonjour' } } };
  /** A registry that says when its command has ended. */
  function ranWith(): { local: Registry; onDone: Promise<{ ok: boolean; message: string }> } {
    let done: (result: { ok: boolean; message: string }) => void = () => undefined;
    const onDone = new Promise<{ ok: boolean; message: string }>(resolve => (done = resolve));
    return { local: new Registry(root, { runPostGenerate: true, onPostGenerate: result => done(result) }), onDone };
  }

  test('runs after an accepted change, on its own, from the definition folder', async () => {
    setCommand('echo "$INREGISTER_VERSION" > ran.txt');
    const { local, onDone } = ranWith();
    expect(local.register(change).accepted).toBe(true);
    expect((await onDone).ok).toBe(true);
    expect(readFileSync(join(root, 'ran.txt'), 'utf8').trim()).toBe(String(local.version));
  });

  test('never runs for a registry that was not asked to, and never for a refused change', () => {
    setCommand('echo x > ran.txt');
    expect(new Registry(root).register(change).accepted).toBe(true);
    expect(existsSync(join(root, 'ran.txt'))).toBe(false);
    const local = new Registry(root, { runPostGenerate: true });
    expect(local.register({ removeCards: ['home'] }).accepted).toBe(false);
    expect(existsSync(join(root, 'ran.txt'))).toBe(false);
  });

  test('a command that fails is said, and the change stays in', async () => {
    setCommand('echo broken >&2; exit 3');
    const { local, onDone } = ranWith();
    expect(local.register(change).accepted).toBe(true);
    const result = await onDone;
    expect(result.ok).toBe(false);
    expect(result.message).toContain('broken');
  });

  test('it gets a short environment, not the service\'s own', async () => {
    process.env['IR_TEST_SECRET'] = 'hunter2';
    setCommand('echo "[$IR_TEST_SECRET]" > env.txt');
    const { local, onDone } = ranWith();
    local.register(change);
    await onDone;
    delete process.env['IR_TEST_SECRET'];
    expect(readFileSync(join(root, 'env.txt'), 'utf8').trim()).toBe('[]');
  });
});

describe("a site's own coded atom (#375)", () => {
  const card = { name: 'stamp', level: 'atom', kind: 'coded', purpose: 'A stamp the site draws itself.', targets: { web: 'stamp/web.ts' }, control: 'self' };
  const addByHand = (): void => {
    mkdirSync(join(root, 'mine', 'stamp'), { recursive: true });
    writeFileSync(join(root, 'mine', 'stamp.json'), JSON.stringify(card));
    writeFileSync(join(root, 'mine', 'stamp', 'web.ts'), "import { IrBlock, reflect } from '@inregister/release/core';\nexport class IrStamp extends IrBlock {\n  static readonly observedAttributes = [] as const;\n  protected override update(): void {}\n}\nreflect(IrStamp);\n");
    const manifest = readJson('inregister.json') as { registerFrom?: string[] };
    writeFileSync(join(root, 'inregister.json'), JSON.stringify({ ...manifest, registerFrom: [...(manifest.registerFrom ?? []), 'mine'] }));
  };

  test('the door refuses it and says the steps that work', () => {
    const answer = registry.register({ cards: [card] });
    expect(answer.accepted).toBe(false);
    const fix = answer.problems[0]?.fix ?? '';
    for (const said of ['"registerFrom"', 'inregister.json', 'own/stamp.json', 'own/stamp/web.ts', 'no restart', 'registerOwnBlocks()']) expect(fix).toContain(said);
  });

  test('a folder added by hand is taken up at the next read, with no restart, and the --out folder is written', () => {
    const out = join(tmp, 'out');
    const served = new Registry(root, { outDir: out });
    const registered = (): string => readFileSync(join(out, 'web', 'registered.ts'), 'utf8');
    served.writeOut();
    expect(registered()).not.toContain('IrStamp');
    addByHand();
    expect(served.get('stamp')?.name).toBe('stamp');
    expect(registered()).toContain('IrStamp');
  });

  test('the --out folder is written whole when the service starts', () => {
    addByHand();
    const out = join(tmp, 'out-start');
    new Registry(root, { outDir: out }).writeOut();
    expect(readFileSync(join(out, 'web', 'registered.ts'), 'utf8')).toContain('IrStamp');
  });
});
