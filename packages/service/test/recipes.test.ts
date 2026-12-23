import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { findRecipes, formatRecipe, formatRecipes, loadRecipes } from '../src/recipes.ts';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const ROOT = join(import.meta.dir, '..', '..', '..');
const RECIPES = join(ROOT, 'recipes');

describe('the recipes (0062)', () => {
  const recipes = loadRecipes(RECIPES);

  test('every composition the product once shipped is a recipe, and the product ships none in its base', () => {
    expect(recipes.map(recipe => recipe.name)).toEqual(['accordion', 'alert', 'breadcrumb', 'calendar', 'carousel', 'close-button', 'combobox', 'data-grid', 'date-range', 'dialog', 'drawer', 'hidden-text', 'icon-button', 'lightbox', 'linked-image', 'listbox-select', 'menu', 'menubar', 'mui-button-variants', 'mui-chip-variants', 'mui-control-variants', 'mui-field-variants', 'nav-disclosure', 'navbar', 'page-shell', 'paged-list', 'pagination', 'popover', 'removable-tag', 'segmented', 'shadcn-badge-variants', 'shadcn-button-variants', 'shadcn-card-variants', 'shadcn-control-variants', 'shadcn-field-variants', 'shadcn-toggle-variants', 'sidebar', 'sidebar-group', 'sortable-list', 'step-marker', 'tabs', 'toast', 'toggle-group', 'tooltip']);
    const definition = loadDefinition(join(ROOT, 'definition'));
    const inBase = Object.values(definition.entries).filter(card => card.kind === 'composition' && card.file.startsWith('blocks/'));
    expect(inBase.map(card => card.name)).toEqual([]);
    // A recipe is a composition, or a variant set (0063): named looks for one atom.
    for (const recipe of recipes) expect(['composition', 'variants']).toContain(String(recipe.card['kind']));
  });

  test('each recipe names what it matches, with figures from the harness, and two small pictures a match', () => {
    for (const recipe of recipes) {
      expect(typeof recipe.notes).toBe('string');
      for (const match of recipe.matches) {
        expect(['shadcn', 'mui', 'mui-x']).toContain(match.library);
        expect(match.component).not.toBe('');
        expect(match.importFrom).not.toBe('');
        if (match.parity === null) continue;
        expect(match.parity.visual).toBeGreaterThanOrEqual(0);
        for (const picture of Object.values(match.screenshots ?? {})) {
          const file = join(RECIPES, recipe.name, picture);
          expect(existsSync(file)).toBe(true);
          expect(statSync(file).size).toBeLessThan(60_000);
        }
        expect(Object.keys(match.screenshots ?? {}).sort()).toEqual(['inregisterai', 'reference']);
      }
    }
    expect(recipes.find(recipe => recipe.name === 'dialog')?.matches.map(match => `${match.library} ${match.component}`)).toContain('shadcn Dialog');
    expect(recipes.find(recipe => recipe.name === 'lightbox')?.matches).toEqual([]);
  });

  test('a search finds a recipe by its name, another name, or the library component it matches', () => {
    expect(findRecipes(recipes, 'dialog')[0]?.name).toBe('dialog');
    expect(findRecipes(recipes, 'Autocomplete')[0]?.name).toBe('combobox');
    expect(findRecipes(recipes, 'Sheet')[0]?.name).toBe('drawer');
    expect(findRecipes(recipes, 'zzqqxx')).toEqual([]);
  });

  test('the answer says whether the registry has it, what it matches and the card to send', () => {
    const dialog = recipes.find(recipe => recipe.name === 'dialog');
    if (dialog === undefined) throw new Error('no dialog recipe');
    expect(formatRecipes([dialog], () => false)).toContain('a recipe: not registered here');
    expect(formatRecipes([dialog], () => true)).toContain('already registered here');
    const full = formatRecipe(dialog, false);
    expect(full).toContain('shadcn/ui Dialog (import from @/components/ui/dialog)');
    expect(full).toContain('"kind": "composition"');
    expect(full).toContain('send the card below with register');
  });
});

describe('a registry that has not registered a recipe', () => {
  let tmp = '';
  let client: Client;
  let transport: StdioClientTransport;

  beforeAll(async () => {
    tmp = mkdtempSync(join(tmpdir(), 'inregister-recipes-'));
    cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
    cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
    cpSync(RECIPES, join(tmp, 'recipes'), { recursive: true });
    // This site has not registered the segmented recipe, though the product's sample has.
    const manifest = join(tmp, 'definition', 'inregister.json');
    writeFileSync(manifest, readFileSync(manifest, 'utf8').replace('    "../recipes/segmented/blocks",\n', ''));
    transport = new StdioClientTransport({ command: process.execPath, args: [join(import.meta.dir, '..', 'src', 'cli.ts'), join(tmp, 'definition')], stderr: 'ignore' });
    client = new Client({ name: 'recipes-test', version: '0.0.0' });
    await client.connect(transport);
  }, 30_000);

  afterAll(async () => {
    await client?.close();
    if (transport?.pid != null) {
      try {
        process.kill(transport.pid, 'SIGKILL');
      } catch {
        // Already gone.
      }
    }
    rmSync(tmp, { recursive: true, force: true });
  });

  const call = async (name: string, args: Record<string, unknown>): Promise<string> => {
    const result = await client.callTool({ name, arguments: args });
    return result.content.map(part => (part.type === 'text' ? part.text : '')).join('\n');
  };

  test('find lists the recipe beside the blocks, and says it is not registered', async () => {
    const answer = await call('find', { query: 'segmented' });
    expect(answer).toContain('Recipes (a composition a site registers');
    expect(answer).toContain('- segmented (a recipe: not registered here)');
  });

  test('find says a recipe the site registered is already there', async () => {
    expect(await call('find', { query: 'dialog' })).toContain('- dialog (already registered here)');
  });

  test('get gives the recipe card and register takes it', async () => {
    const answer = await call('get', { names: ['segmented'] });
    expect(answer).toContain('segmented: a recipe, not registered in this registry.');
    const start = answer.indexOf('Card:\n') + 'Card:\n'.length;
    const card = JSON.parse(answer.slice(start)) as Record<string, unknown>;
    expect(card['name']).toBe('segmented');
    const registered = await call('register', { cards: [card] });
    expect(registered).toContain('Accepted');
    expect(await call('get', { names: ['segmented'] })).toContain('This is the segmented recipe (0062)');
  });
});
