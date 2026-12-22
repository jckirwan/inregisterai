/**
 * Every recipe is taken by a registry that holds nothing yet, exactly as `get` hands it out (0062). What a recipe is made
 * with comes with it, or the site is refused for a card it was never told about.
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { libraryFiles } from '../../release/src/library.ts';
import { formatRecipe, loadRecipes } from '../src/recipes.ts';
import { Registry } from '../src/registry.ts';

setDefaultTimeout(60_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
const RECIPES = join(ROOT, 'recipes');
const recipes = loadRecipes(RECIPES);
type Sent = Parameters<Registry['register']>[0];

let tmp = '';
let registry: Registry;

/** A site on a release, with a brand and nothing registered: the product's atoms and behaviours, and no composition. */
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-recipes-door-'));
  const write = (path: string, content: string | Uint8Array): void => {
    mkdirSync(dirname(join(tmp, path)), { recursive: true });
    writeFileSync(join(tmp, path), content);
  };
  for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), '')) write(file.path, file.content);
  write('site/inregister.json', JSON.stringify({ name: 'Empty site', brands: ['a'], defaultBrand: 'a', brandNames: { a: 'A' }, languages: ['en', 'es', 'fr'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: '../library' }));
  write('site/brands/a.css', readFileSync(join(ROOT, 'definition', 'brands', 'a.css')));
  for (const language of ['en', 'es', 'fr']) write(`site/words/${language}.json`, '{}\n');
  registry = new Registry(join(tmp, 'site'), { recipes: RECIPES });
});

afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** What a tool sends: every card and the wiring, read out of the text `get` answers with and nothing else. */
function asGiven(name: string): Sent {
  const said = formatRecipe(registry.recipe(name)!, false);
  const [cards = '', wiring] = said.slice(said.indexOf('\nCard:\n')).split('\nWiring: ');
  const read = (text: string): Record<string, unknown>[] => [...text.matchAll(/^\{\n[\s\S]*?\n\}$/gm)].map(match => JSON.parse(match[0]) as Record<string, unknown>);
  const wired = (wiring === undefined ? {} : read(wiring)[0]) as { cards?: unknown[] };
  return { ...wired, cards: [...read(cards), ...(wired.cards ?? [])] } as unknown as Sent;
}

describe('a recipe, as get gives it, in a registry that holds nothing', () => {
  test('the registry holds no composition', () => {
    expect(Object.values(registry.definition.entries).filter(card => card.composition !== undefined).map(card => card.name)).toEqual([]);
  });

  // What only the site can write: its shared words (IR204, IR208), and its own API's description of a wired call (IR601).
  const SITES_OWN = ['IR204', 'IR208', 'IR601'];
  // The product site's own frame: its links and its logo are that site's routes (IR114) and picture (IR824), and its notes say to change them.
  const FRAME = [...SITES_OWN, 'IR114', 'IR824'];

  test.each(recipes.map(recipe => [recipe.name]))('%s is taken, or refused only for what the site must write', name => {
    const answer = registry.register(asGiven(name), { dryRun: true });
    const refused = answer.problems.filter(one => one.severity === 'error');
    expect(refused.filter(one => !(name === 'page-shell' ? FRAME : SITES_OWN).includes(one.code)).map(one => `${one.code} ${one.message}`)).toEqual([]);
    for (const one of refused) expect(one.fix).not.toBe('');
  });
});

describe('a card that uses a recipe the registry does not hold', () => {
  const held = recipes.flatMap(recipe => [recipe.card, ...recipe.parts].map(card => card as { name: string; kind: string })).filter(card => card.kind === 'composition');

  test.each([...new Set(held.map(card => card.name))].map(name => [name]))('%s is refused with the recipe to get', name => {
    const page = { name: 'probe', level: 'block', kind: 'composition', purpose: 'Holds one block.', composition: [{ [name]: {} }] };
    const answer = registry.register({ cards: [page] } as unknown as Sent, { dryRun: true });
    const problem = answer.problems.find(one => one.code === 'IR101');
    const owner = recipes.find(recipe => recipe.name === name) ?? recipes.find(recipe => recipe.parts.some(part => part['name'] === name));
    expect(problem?.fix).toContain(`get "${owner?.name}"`);
    expect(problem?.fix).toContain('register');
  });
});
