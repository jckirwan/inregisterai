/**
 * A tool with only `get` and `register` builds a list its API searches and pages (issue 366, record 0088): it sends back what
 * `get` gave it, and the same with one piece left out is refused with a fix.
 */
import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { formatRecipe } from '../src/recipes.ts';
import { Registry } from '../src/registry.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];

function fresh(): Registry {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-paged-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  // The site's API has the path: its own description of itself, which no tool writes.
  const at = join(tmp, 'definition', 'contract', 'backend.json');
  const backend = JSON.parse(readFileSync(at, 'utf8')) as { paths: Record<string, unknown> };
  const sample = JSON.parse(readFileSync(join(ROOT, 'packages', 'web', 'test', 'dom', 'paged-list-sample.json'), 'utf8')) as { backend: unknown };
  writeFileSync(at, JSON.stringify({ ...backend, paths: { ...backend.paths, '/v2/books': { get: sample.backend } } }));
  return new Registry(join(tmp, 'definition'));
}

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

interface Wiring {
  owners: { books: { slices: { books: { address: Record<string, string> } }; actions: Record<string, { sets?: Record<string, unknown> }> } };
  cards: unknown[];
  [key: string]: unknown;
}

/** What the tool sends: the card, the cards it is made with, and the wiring, as `get` gave them. */
function change(registry: Registry, spoil: (wiring: Wiring) => void = () => {}): Parameters<Registry['register']>[0] {
  const recipe = registry.recipe('paged-list');
  if (recipe === undefined) throw new Error('no paged-list recipe');
  const wiring = structuredClone(recipe.wiring) as unknown as Wiring;
  spoil(wiring);
  return { ...wiring, cards: [...recipe.parts, recipe.card, ...wiring.cards] } as unknown as Parameters<Registry['register']>[0];
}

describe('the paged list at the door', () => {
  test('get gives the card, every card it is made with and the wiring', () => {
    const registry = fresh();
    const said = formatRecipe(registry.recipe('paged-list')!, false);
    for (const wanted of ['"data-grid-head"', '"data-grid-row"', '"pagination-pages"', '"books.sortBy"', '"address"']) expect(said).toContain(wanted);
  });

  test('what get gave is accepted as it is', () => {
    const registry = fresh();
    const answer = registry.register(change(registry));
    // IR712 warns only that this bare copy holds no web code for the atoms.
    expect(answer.problems.filter(one => one.severity === 'error')).toEqual([]);
    expect(answer.accepted).toBe(true);
  });

  test.each([
    ['the page number left out of the address', 'IR666', (wiring: Wiring) => void delete wiring.owners.books.slices.books.address['page']],
    ['a search that keeps the page number', 'IR667', (wiring: Wiring) => void delete wiring.owners.books.actions['books.find']!.sets!['books.page']],
  ])('%s is refused with %s and a fix', (_story, code, spoil) => {
    const registry = fresh();
    const answer = registry.register(change(registry, spoil));
    expect(answer.accepted).toBe(false);
    const problem = answer.problems.find(one => one.code === code);
    expect(problem?.fix).toBeString();
  });

  // A signed-in person's own list: their rows, searched, sorted and paged by their API.
  test('the same over a signed-in visitor\'s call asks for the slice to be marked, and is then accepted as it is', () => {
    const theirs = (wiring: Wiring): void => void ((wiring['calls'] as Record<string, { visitor?: boolean }>)['books.search']!.visitor = true);
    const unmarked = fresh();
    const refused = unmarked.register(change(unmarked, theirs));
    expect(refused.problems.filter(one => one.severity === 'error').map(one => [one.code, one.fix])).toEqual([['IR670', expect.stringContaining('Add "visitor": true to "books"')]]);
    const registry = fresh();
    const answer = registry.register(
      change(registry, wiring => {
        theirs(wiring);
        (wiring.owners.books.slices.books as { visitor?: boolean }).visitor = true;
      }),
    );
    expect(answer.problems.filter(one => one.severity === 'error')).toEqual([]);
    expect(answer.accepted).toBe(true);
  });
});
