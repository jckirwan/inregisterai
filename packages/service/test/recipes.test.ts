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

  test('every recipe is on this list, and the product ships no composition in its base', () => {
    expect(recipes.map(recipe => recipe.name)).toEqual(['accordion', 'action-chip', 'action-row', 'alert', 'all-ticks', 'appearance', 'ask-notice', 'back-to-top', 'board', 'booking-schedule', 'breadcrumb', 'calendar', 'carousel', 'chart-card', 'checked-address', 'checked-form', 'chips-field', 'choice-tags', 'clearing-search', 'close-button', 'code-check', 'colour-fields', 'colour-panel', 'column-table', 'combobox', 'compare-picture', 'context-menu', 'copy-button', 'counted-text-area', 'data-grid', 'date-range', 'dialog', 'drawer', 'drop-area', 'drop-zone', 'edit-form', 'event-editor', 'expandable-table', 'floating-window', 'focus-spot', 'gradient-editor', 'hidden-text', 'icon-button', 'inline-edit', 'ir-amount-variants', 'ir-date-time-variants', 'ir-divider-variants', 'ir-image-variants', 'ir-quote-variants', 'ir-rich-text-variants', 'ir-stack-variants', 'ir-video-variants', 'jump-to-part', 'keyed-list', 'lightbox', 'linked-image', 'listbox-select', 'load-at-end', 'load-bar', 'load-more-list', 'long-list', 'marked-code', 'marquee-row', 'media-strip', 'mention-field', 'menu', 'menubar', 'message-box', 'moment-clock', 'moment-range', 'mui-avatar-variants', 'mui-bar-variants', 'mui-button-variants', 'mui-chip-variants', 'mui-control-variants', 'mui-field-variants', 'mui-icon-variants', 'mui-label-variants', 'mui-link-variants', 'mui-list-variants', 'mui-overlay-variants', 'mui-table-variants', 'mui-text-variants', 'multi-select-chips', 'narrow-watch', 'nav-disclosure', 'navbar', 'noted-stars', 'notices', 'option-list', 'page-contents', 'page-shell', 'paged-list', 'pagination', 'part-export', 'pivot-table', 'popover', 'popup-offer', 'price-bands', 'range-slider', 'read-more', 'removable-tag', 'resizable-head', 'rich-editor', 'screen-colour', 'scroll-arrows', 'search-select', 'segmented', 'shadcn-badge-variants', 'shadcn-button-variants', 'shadcn-card-variants', 'shadcn-control-variants', 'shadcn-field-variants', 'shadcn-heading-variants', 'shadcn-label-variants', 'shadcn-list-variants', 'shadcn-overlay-variants', 'shadcn-table-variants', 'shadcn-text-variants', 'shadcn-toggle-variants', 'share-bar', 'shared-panels', 'show-password', 'side-actions-form', 'sidebar', 'sidebar-group', 'sliding-toggles', 'snap-sheet', 'sortable-list', 'split-view', 'stacked-panes', 'stage', 'step-marker', 'tabs', 'tag-field', 'three-panes', 'tilt-card', 'time-limit', 'timed-notice', 'timeline', 'toast', 'toggle-group', 'toolbar', 'tooltip', 'tour-step', 'transfer-list', 'transfer-tree', 'tree', 'tree-tag-field', 'upload-cards', 'upload-list', 'voice-field', 'zoom-picture']);
    const definition = loadDefinition(join(ROOT, 'definition'));
    const inBase = Object.values(definition.entries).filter(card => card.kind === 'composition' && card.file.startsWith('blocks/'));
    expect(inBase.map(card => card.name)).toEqual([]);
    // A recipe is a composition, or a variant set (0063): named looks for one atom.
    for (const recipe of recipes) expect(['composition', 'variants']).toContain(String(recipe.card['kind']));
  });

  test('each recipe names what it matches, with measured figures, and two small pictures a match', () => {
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

  test('a recipe that does a job comes before a set of looks that fits as well', () => {
    const found = findRecipes(recipes, 'sort a list').map(recipe => recipe.name);
    expect(found.indexOf('sortable-list')).toBeGreaterThanOrEqual(0);
    const looks = found.findIndex(name => name.endsWith('-variants'));
    if (looks !== -1) expect(looks).toBeGreaterThan(found.indexOf('sortable-list'));
    expect(findRecipes(recipes, 'dense list')[0]?.name).toBe('mui-list-variants');
  });

  test('the answer says whether the registry has it, what it matches and the card to send', () => {
    const dialog = recipes.find(recipe => recipe.name === 'dialog');
    if (dialog === undefined) throw new Error('no dialog recipe');
    expect(formatRecipes([dialog], () => false)).toContain('a recipe: not registered here');
    expect(formatRecipes([dialog], () => true)).toContain('already registered here');
    const full = formatRecipe(dialog, false);
    expect(full).toContain('shadcn/ui Dialog (import from @/components/ui/dialog)');
    expect(full).toContain('"kind": "composition"');
    expect(full).toContain('call register with');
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

  test('register refuses a name it cannot use, and writes nothing', async () => {
    const version = async (): Promise<string> => (await call('register', { words: {} })).match(/version (\d+)/)?.[1] ?? '';
    const before = await version();
    expect(await call('register', { recipes: ['dialo'] })).toContain('The nearest are "dialog"');
    expect(await call('register', { recipes: ['api-redux'] })).toContain('code for the site to add');
    expect(await call('register', { recipes: ['dialog'] })).toContain('"dialog" is already registered here');
    // Nothing sent is read as a path, and no name becomes one.
    expect(await call('register', { recipes: ['../recipes/tabs'] })).toContain('There is no recipe called');
    expect(await call('register', { recipes: [{ name: 'tabs', as: '../../escape' }] })).toContain('cannot be a name here');
    expect(await call('register', { recipes: [{ name: 'tabs', as: 'two' }, { name: 'menu', as: 'two' }] })).toContain('sent twice');
    expect(Number(await version())).toBe(Number(before));
    expect(existsSync(join(tmp, 'escape.json'))).toBe(false);
  });

  test('register takes a recipe by another name, with the check a card gets, and says what it takes', async () => {
    const answer = await call('register', { recipes: [{ name: 'segmented', as: 'view-switch' }] });
    expect(answer).toContain('Accepted');
    expect(answer).toContain('view-switch  (block, composition)');
    expect(answer).toContain('slots:');
    const card = JSON.parse(readFileSync(join(tmp, 'definition', 'compositions', 'view-switch.json'), 'utf8')) as Record<string, unknown>;
    expect(card['name']).toBe('view-switch');
  });

  test('a recipe that needs wiring is refused by the check, and the answer says where the wiring is', async () => {
    const answer = await call('register', { recipes: ['page-shell'], brands: { nowhere: { '--x': 'y' } } });
    expect(answer).toContain('Refused. Nothing was written.');
    expect(answer).toContain('get "page-shell"');
  });
});
