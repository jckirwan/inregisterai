import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { check } from '../../check/src/index.ts';
import { expandCardComposition, expandCardShapes } from '../../definition/src/shorthand.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Trees, cascaders, tags and transfer lists (0255), used in Chromium as a person uses them. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const RECIPES = ['choice-tags', 'transfer-list', 'transfer-tree', 'tree-tag-field', 'multi-select-chips'];

setDefaultTimeout(60_000);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
const errors: string[] = [];
const definition = loadDefinition(join(ROOT, 'definition'));
const index: Record<string, unknown> = { ...definition.entries };
const cards: Record<string, unknown> = {};
const expand = (card: object): { name: string; composition: readonly object[] } => expandCardComposition(expandCardShapes(card as never) as never, index as never) as never;

beforeAll(async () => {
  for (const recipe of RECIPES) {
    const folder = join(ROOT, 'recipes', recipe, 'blocks');
    // A recipe's parts come before the block that places them.
    const files = readdirSync(folder).sort((one, other) => Number(one === `${recipe}.json`) - Number(other === `${recipe}.json`) || one.localeCompare(other));
    for (const file of files) {
      const card = expand(JSON.parse(readFileSync(join(folder, file), 'utf8')) as object);
      cards[card.name] = index[card.name] = card;
    }
  }
  out = mkdtempSync(join(tmpdir(), 'lists-gaps-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'lists-gaps-entry.ts'), '--target=browser', '--splitting', `--outdir=${out}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname.endsWith('.js')) return new Response(Bun.file(join(out, url.pathname)), { headers: { 'content-type': 'text/javascript; charset=utf-8' } });
      if (url.pathname.startsWith('/assets/')) return new Response(Bun.file(join(ROOT, 'generated', 'web', url.pathname)));
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Lists</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><main></main><script type="module" src="/lists-gaps-entry.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 180_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(node: object, style = ''): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 900, height: 800 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', said => void (said.type() === 'warning' || said.type() === 'error' ? errors.push(said.text()) : undefined));
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('body[data-ready]', { state: 'attached' });
  if (style !== '') await page.addStyleTag({ content: style });
  const { composition } = expand({ name: 'lists-gaps-wrap', level: 'block', kind: 'composition', purpose: 'Test.', composition: [node] });
  await page.evaluate(([nodes, given]) => (window as unknown as { draw: (n: unknown, c: unknown) => void }).draw(nodes, given), [composition, cards] as const);
  await page.waitForTimeout(250);
  return page;
}

const said = (page: Page): Promise<[string, Record<string, unknown>][]> => page.evaluate(() => (window as unknown as { said: [string, Record<string, unknown>][] }).said.splice(0));
const focused = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute('data-value') ?? document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.localName ?? '');
const row = (page: Page, value: string) => page.locator(`[role="treeitem"][data-value="${value}"]`);
const ITEMS = [{ label: 'Fruit', value: 'fruit', items: [{ label: 'Apple', value: 'apple' }, { label: 'Pear', value: 'pear' }] }, { label: 'Nuts', value: 'nuts' }];
const tree = (props: object) => ({ 'data-tree': { label: 'Things', items: ITEMS, ...props } });
const words = { removelabel: 'Remove', removed: 'Removed' };

test('the cards are passed by the check', () => {
  expect(check({ ...definition, entries: { ...definition.entries, ...cards } } as never)).toEqual([]);
});

describe('a data tree', () => {
  test('renames a row in place, keeps it with Enter and leaves it with Escape', async () => {
    const page = await open(tree({ open: ['fruit'], rename: true, renamelabel: 'Name', renamebutton: 'Rename', hint: 'F2 renames' }));
    await row(page, 'apple').click();
    await page.keyboard.press('F2');
    await page.getByRole('textbox', { name: 'Name' }).fill('Quince');
    await said(page);
    await page.keyboard.press('Enter');
    expect(await row(page, 'apple').textContent()).toContain('Quince');
    expect(await focused(page)).toBe('apple');
    const [renamed] = await said(page);
    expect(renamed![1]).toMatchObject({ value: 'apple', label: 'Quince' });
    await page.keyboard.press('F2');
    await page.keyboard.type('Plum');
    await page.keyboard.press('Escape');
    expect(await row(page, 'apple').textContent()).toContain('Quince');
    expect(await said(page)).toEqual([]);
    await page.close();
  });

  test('renames the row last pressed by one press of a button', async () => {
    const page = await open(tree({ open: ['fruit'], rename: true, renamelabel: 'Name', renamebutton: 'Rename', hint: 'F2 renames' }));
    await row(page, 'pear').click();
    await page.getByRole('button', { name: 'Rename' }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill('Quince');
    await page.keyboard.press('Enter');
    expect(await row(page, 'pear').textContent()).toContain('Quince');
    expect(await focused(page)).toBe('pear');
    await page.close();
  });

  test('hands back the way down, takes a branch as the answer and limits its levels', async () => {
    const page = await open(tree({ layout: 'columns', drop: true, choosebranch: true, name: 'where' }));
    await page.getByRole('combobox').click();
    await row(page, 'fruit').click();
    expect(await page.locator('input[type=hidden]').inputValue()).toBe('fruit');
    await row(page, 'pear').click();
    expect((await said(page)).at(-1)![1]).toMatchObject({ path: ['fruit', 'pear'], paths: [['fruit', 'pear']] });
    await page.close();
    const one = await open(tree({ layout: 'columns', depth: 1 }));
    await row(one, 'fruit').click();
    expect(await one.locator('[role=group]').count()).toBe(1);
    await one.close();
  });

  test('ticks a branch by its words with foldby arrow, draws a tick, and takes other arrows', async () => {
    const page = await open(tree({ tick: true, foldby: 'arrow', open: ['fruit'] }));
    await row(page, 'fruit').getByText('Fruit', { exact: true }).click();
    expect(await row(page, 'fruit').getAttribute('aria-expanded')).toBe('true');
    expect(await row(page, 'fruit').getAttribute('aria-checked')).toBe('true');
    expect(await row(page, 'fruit').locator('[data-at=box]').evaluate(box => getComputedStyle(box, '::after').borderBottomStyle)).toBe('solid');
    await page.close();
    const arrows = await open(tree({ expandicon: 'plus', collapseicon: 'minus' }));
    expect(await row(arrows, 'fruit').locator('[data-at=arrow] [data-ir-icon]').getAttribute('data-ir-icon')).toBe('plus');
    await row(arrows, 'fruit').click();
    expect(await row(arrows, 'fruit').locator('[data-at=arrow] [data-ir-icon]').getAttribute('data-ir-icon')).toBe('minus');
    await arrows.close();
  });

  test('with ticks and select, the words choose, the box ticks and the arrow folds', async () => {
    const page = await open(tree({ tick: true, select: 'one', foldby: 'arrow', open: ['fruit'] }));
    const state = (value: string) => row(page, value).evaluate(one => ['aria-selected', 'aria-checked', 'aria-expanded'].map(name => one.getAttribute(name)));
    await row(page, 'fruit').getByText('Fruit', { exact: true }).click();
    expect(await state('fruit')).toEqual(['true', 'false', 'true']);
    await row(page, 'pear').getByText('Pear', { exact: true }).click();
    expect(await state('pear')).toEqual(['true', 'false', null]);
    expect((await said(page)).map(one => one[0])).toEqual(['select', 'select']);
    await page.keyboard.press('Space');
    expect(await state('pear')).toEqual(['true', 'true', null]);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    expect(await state('fruit')).toEqual(['true', 'mixed', 'true']);
    await page.close();
  });

  test('gives each tag in its field a button, and sends what is left', async () => {
    const page = await open(tree({ drop: true, tick: true, ticked: ['pear', 'nuts'], name: 'what', ...words }));
    await page.getByRole('button', { name: 'Remove Pear' }).focus();
    await page.keyboard.press('Enter');
    expect(await page.locator('input[type=hidden]').inputValue()).toBe('nuts');
    expect(await focused(page)).toBe('Remove Nuts');
    expect(await page.getByRole('status').textContent()).toBe('Removed Pear');
    await page.keyboard.press('Delete');
    expect(await page.locator('[data-ir-tag]').count()).toBe(0);
    expect(await page.getByRole('combobox').evaluate(one => one === document.activeElement)).toBe(true);
    await page.close();
  });

  test('in tree-tag-field says each tick once, and a tick in the list keeps the keys in the field', async () => {
    const page = await open({ row: { children: [{ 'tree-tag-field': { items: ITEMS, label: 'Topics', placeholder: 'Pick', none: 'None', ...words } }] } });
    await page.getByRole('combobox').click();
    await row(page, 'nuts').locator('[data-at=box]').click();
    expect(await page.getByRole('combobox').getAttribute('aria-expanded')).toBe('true');
    expect(await page.getByRole('combobox').inputValue()).toBe('');
    expect(await page.locator('[data-ir-tag]').allTextContents()).toEqual(['Nuts']);
    await page.close();
  });
});

describe('tags', () => {
  test('are each chosen and taken away, and say when none is left', async () => {
    const page = await open({ 'choice-tags': { entries: [{ key: 'a', label: 'Red' }, { key: 'b', label: 'Green', chosen: true }], label: 'Colours', empty: 'No colours', ...words } });
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    expect(await page.getByRole('button', { name: 'Red', exact: true }).getAttribute('aria-pressed')).toBe('true');
    await page.keyboard.press('Delete');
    expect(await page.getByRole('row').count()).toBe(1);
    await page.getByRole('button', { name: 'Remove Green' }).click();
    expect(await page.getByText('No colours').isVisible()).toBe(true);
    await page.close();
  });

  test('keep their cross in the words colour, and the open list clear of a new row of them', async () => {
    const names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'];
    const page = await open({ 'multi-select-chips': { name: 'many', field: 'many', maxwidth: 'regular', options: names.map(name => ({ key: name, label: name })), label: 'Many', ...words } }, ':root,[data-brand]{--badge-surface:var(--color-action);--badge-text:var(--button-text)}');
    await page.getByRole('combobox').click();
    for (const name of names) await page.getByRole('option', { name }).click();
    await page.waitForTimeout(200);
    const field = (await page.locator('ir-text-field').boundingBox())!;
    expect((await page.getByRole('listbox').boundingBox())!.y).toBeGreaterThanOrEqual(field.y + field.height);
    const cross = page.getByRole('button', { name: 'Remove Alpha' });
    expect(await cross.evaluate(button => getComputedStyle(button).color === getComputedStyle(button.closest('ir-tag')!.firstElementChild!).color)).toBe(true);
    await page.close();
  });
});

describe('a transfer list', () => {
  const entries = ['Ann', 'Ben', 'Cal', 'Dee', 'Eve'].map((name, at) => ({ key: name, label: name, cells: [name, at] }));
  const says = { fromlabel: 'Available', tolabel: 'Chosen', addlabel: 'Add', removelabel: 'Remove', selectall: 'Select all', previouslabel: 'Previous', nextlabel: 'Next', pagesword: 'of', previousreason: 'First page', nextreason: 'Last page' };

  for (const [form, more] of [['a list', {}], ['a table', { columns: [{ key: 'n', label: 'Name' }, { key: 'i', label: 'Number' }] }]] as const) {
    test(`as ${form} moves ticked rows across pages and back`, async () => {
      const page = await open({ 'transfer-list': { entries, pagesize: 2, ...says, ...more } });
      const box = (name: string) => page.getByRole('checkbox', { name, exact: true });
      await box('Ben').click();
      await page.getByRole('button', { name: 'Next' }).first().click();
      await box('Cal').click();
      await page.getByRole('button', { name: 'Add', exact: true }).click();
      expect(await box('Ben').count()).toBe(1);
      expect(await box('Ben').isChecked()).toBe(false);
      await box('Select all Chosen').click();
      await page.getByRole('button', { name: 'Remove', exact: true }).click();
      expect(await page.getByRole('checkbox').count()).toBe(4);
      expect(await page.getByRole('table').count()).toBe(form === 'a table' ? 2 : 0);
      await page.close();
    });
  }

  test('from a tree lists what is ticked and takes it back', async () => {
    const page = await open({ 'transfer-tree': { items: ITEMS, fromlabel: 'Available', tolabel: 'Chosen', none: 'Nothing chosen', ...words } });
    await row(page, 'nuts').locator('[data-at=box]').click();
    await page.getByRole('button', { name: 'Remove Nuts' }).click();
    expect(await row(page, 'nuts').getAttribute('aria-checked')).toBe('false');
    expect(await page.getByText('Nothing chosen').isVisible()).toBe(true);
    await page.close();
  });
});

test('nothing is said on the console', () => {
  expect(errors).toEqual([]);
});
