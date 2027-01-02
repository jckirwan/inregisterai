import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAX_CHANGE_BYTES, MAX_CHANGE_CARDS, MAX_CHANGE_RECIPES, Registry } from '../src/registry.ts';
import type { Answer, Change } from '../src/registry.ts';

/** One process answers for every project, so one change may hold only so much, and the check stops when it finds too much. */

setDefaultTimeout(60_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
let tmp = '';
let registry: Registry;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-limits-'));
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  registry = new Registry(join(tmp, 'definition'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const files = (folder: string): string[] => readdirSync(join(tmp, folder), { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)).sort();
const written = (): string => files('definition').map(file => `${file}\n${readFileSync(file, 'utf8')}`).join('\n');

/** Refused with one problem, nothing written, and the version where it was. */
function refusedWhole(change: Change): Answer {
  const [before, version] = [written(), registry.version];
  const answer = registry.register(change);
  expect(answer).toMatchObject({ accepted: false, version, written: [] });
  expect(registry.version).toBe(version);
  expect(written() === before).toBe(true);
  expect(answer.problems).toHaveLength(1);
  return answer;
}

const card = (name: string, children: readonly unknown[] = [{ text: { text: '#nav.pricing' } }]): NonNullable<Change['cards']>[number] => ({ name, level: 'block', kind: 'composition', purpose: 'Made for a test.', composition: [{ stack: { children } }] }) as unknown as NonNullable<Change['cards']>[number];
const cards = (count: number): NonNullable<Change['cards']> => Array.from({ length: count }, (_, index) => card(`made-${index}`));

describe('the most one change may hold', () => {
  test('is well above ten times the sample', () => {
    // The atoms' cards and the list of their helpers are left out: they come with the product, and the door takes no coded atom.
    const own = [join(tmp, 'definition', 'atoms'), join(tmp, 'definition', 'helpers.json')];
    const json = files('definition').filter(file => file.endsWith('.json') && !own.some(path => file.startsWith(path)));
    expect(json.length).toBeGreaterThan(50);
    const bytes = json.reduce((sum, file) => sum + JSON.stringify(JSON.parse(readFileSync(file, 'utf8'))).length, 0);
    const cards = Object.values(registry.definition.entries).filter(card => card.kind !== 'coded');
    expect(cards.length * 10).toBeLessThan(MAX_CHANGE_CARDS);
    expect(bytes * 10).toBeLessThan(MAX_CHANGE_BYTES);
  });

  test('cards, edits and removals are counted together, before the check', () => {
    const answer = refusedWhole({
      cards: cards(MAX_CHANGE_CARDS - 1),
      edits: [{ card: 'home-page', at: '', append: { text: { text: '#nav.pricing' } } }],
      removeCards: ['nothing-here'],
    });
    expect(answer.problems[0]).toMatchObject({ code: 'IR900', where: '(the change)', message: `This change holds ${MAX_CHANGE_CARDS + 1} cards, edits and removals. The most in one change is ${MAX_CHANGE_CARDS}.` });
    expect(answer.problems[0]?.fix).toStartWith('Send it in parts');
  });

  test('recipes asked for by name are counted before any becomes a card', () => {
    const recipes = Array.from({ length: MAX_CHANGE_RECIPES + 1 }, (_, index) => ({ name: 'dialog', as: `made-${index}` }));
    const answer = refusedWhole({ recipes });
    expect(answer.problems[0]).toMatchObject({ code: 'IR900', where: '(the change)', message: `This change names ${MAX_CHANGE_RECIPES + 1} recipes. The most in one change is ${MAX_CHANGE_RECIPES}.` });
  });

  test('so are bytes, wherever they are in the change', () => {
    const answer = refusedWhole({ words: { en: { 'nav.pricing': 'x'.repeat(MAX_CHANGE_BYTES) } } });
    expect(answer.problems[0]).toMatchObject({ code: 'IR900', message: 'This change is too large. The most in one change is 8 MB.' });
    expect(answer.problems[0]?.fix).toStartWith('Send it in parts');
  });
});

test('a change with more problems than anyone could read is refused in one sentence', () => {
  const alike = Array.from({ length: 200 }, (_, index) => card(`alike-${index}`, [{ text: { text: '#nav.pricing' } }, { link: { to: '/', label: '#nav.pricing' } }, { image: {} }]));
  const answer = refusedWhole({ cards: alike });
  expect(answer.problems[0]).toMatchObject({ code: 'IR900', message: 'This change has more than 10000 problems, too many to list.' });
  expect(answer.problems[0]?.fix).toStartWith('Send a few of its cards first');
  // A few of them say what is wrong.
  expect(registry.register({ cards: alike.slice(0, 3) }, { dryRun: true }).problems.map(problem => problem.code)).toContain('IR403');
});

test('edits to one card, sent together, give what they give one after another', () => {
  const edits: NonNullable<Change['edits']> = [
    { card: 'edited', at: '0', append: { stack: { children: [{ text: { text: '#nav.pricing' } }] } } },
    { card: 'edited', at: '0.1', append: { link: { to: '/', label: '#nav.pricing' } } },
    { card: 'edited', at: '0.1.0', before: { heading: { rank: 2, text: '#nav.pricing' } } },
    { card: 'edited', at: '0.0', remove: true },
  ];
  const sent = structuredClone(edits);
  const read = (): unknown => JSON.parse(readFileSync(join(tmp, 'definition', 'compositions', 'edited.json'), 'utf8'));
  expect(registry.register({ cards: [card('edited')] }).problems.filter(problem => problem.severity === 'error')).toEqual([]);
  for (const edit of edits) expect(registry.register({ edits: [edit] }).accepted).toBe(true);
  const oneByOne = read();
  expect(registry.register({ cards: [card('edited')], edits }).accepted).toBe(true);
  expect(read()).toEqual(oneByOne);
  // What was sent is the caller's, and is left as it was.
  expect(edits).toEqual(sent);
});
