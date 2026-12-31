import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Rows, joined parts, dividers and lists as they are drawn (0208). */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'layout-drawn-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Room</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>body{margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 60_000);

async function open(composition: readonly unknown[], dir: 'ltr' | 'rtl' = 'ltr', frame: 'full' | 'plain' = 'full', width = 1000): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  const card = { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', frame, composition };
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), card);
  if (dir === 'rtl') await page.evaluate(() => document.querySelector('[data-ir-page]')!.setAttribute('dir', 'rtl'));
  return page;
}

const words = (text: string) => ({ use: 'text', text: { text } });
const row = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'row', props, slots: { items } });
const stack = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'stack', props, slots: { items } });
const card = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'card', props, slots: { body: items } });
const columns = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'columns', props, slots: { items } });
const scroll = (props: Record<string, unknown>) => ({ use: 'scroll-box', props, text: { label: 'Area' }, slots: { body: [words('a')] } });

const width = async (page: Page, selector: string, n = 0) => (await page.locator(selector).nth(n).boundingBox())!.width;
const css = (page: Page, selector: string, name: string) => page.$eval(selector, (element, property) => getComputedStyle(element).getPropertyValue(property), name);

describe('a named width inside a block as wide as what it holds', () => {
  test('a card in a row is as wide as the box inside it', async () => {
    const page = await open([row([card([scroll({ boxwidth: 'lg' })])])]);
    expect(await width(page, 'ir-card')).toBeGreaterThanOrEqual(await width(page, 'ir-scroll-box'));
    expect(await width(page, 'ir-scroll-box')).toBeGreaterThan(100);
    await page.close();
  });

  test('cards with a named width keep it in a row that keeps one line', async () => {
    const page = await open([stack([row([card([words('a')], { boxwidth: 'lg' }), card([words('b')], { boxwidth: 'lg' })], { narrow: 'keep', fit: true })])]);
    const alone = await open([stack([card([words('a')], { boxwidth: 'lg' })])]);
    expect(await width(page, 'ir-card')).toBe(await width(alone, 'ir-card'));
    await page.close();
    await alone.close();
  });

  test('a stack round a box with a named width is as wide as it', async () => {
    const page = await open([row([stack([scroll({ boxwidth: 'lg' })])], { fit: true })]);
    expect(await width(page, 'ir-row > ir-stack')).toBe(await width(page, 'ir-scroll-box'));
    await page.close();
  });

  test('and is never wider than a narrow screen', async () => {
    const page = await open([stack([card([words('a')], { boxwidth: 'lg' })])], 'ltr', 'full', 200);
    expect(await width(page, 'ir-card')).toBeLessThanOrEqual(200);
    await page.close();
  });
});

describe('what a row and a stack draw between and round their items', () => {
  test('dividers put a hidden line between every two items', async () => {
    const page = await open([row([words('a'), words('b'), words('c')], { dividers: 'solid' }), stack([words('a'), words('b')], { dividers: 'dotted' })]);
    expect(await page.locator('ir-row > [data-ir-rule][aria-hidden="true"]').count()).toBe(2);
    expect(await page.locator('ir-stack[dividers] > [data-ir-rule]').count()).toBe(1);
    await page.close();
  });

  test('a stack spreads its blocks and draws each at its own width at the end', async () => {
    const page = await open([stack([words('a'), words('b')], { spread: 'apart', align: 'end', boxheight: 'lg' })]);
    expect(await css(page, 'ir-stack[spread]', 'justify-content')).toBe('space-between');
    expect(await css(page, 'ir-stack[spread]', 'align-items')).toContain('end');
    await page.close();
  });

  test('a row that grows all shares the room left over', async () => {
    const page = await open([row([words('a'), words('b')], { grow: 'all' })]);
    expect(await css(page, 'ir-row > ir-text', 'flex-grow')).toBe('1');
    await page.close();
  });

  test('joined parts have no room between them', async () => {
    const page = await open([row([words('a'), words('b')], { look: 'joined' })]);
    expect(Number.parseFloat(await css(page, 'ir-row > ir-text + ir-text', 'margin-left'))).toBeLessThan(0);
    await page.close();
  });

  test('a stack with look breakout is wider than its neighbours in a container that says breakout', async () => {
    const page = await open([{ use: 'container', props: { max: 'sm', breakout: true }, slots: { body: [stack([words('a')]), stack([words('b')], { look: 'breakout' })] } }]);
    expect(await width(page, 'ir-container > ir-stack', 1)).toBeGreaterThan(await width(page, 'ir-container > ir-stack', 0));
    await page.close();
  });
});

describe('columns, masonry, divider, list of terms and list', () => {
  test('spans are in twelfths, by screen size', async () => {
    const page = await open([columns([words('a'), words('b')], { spans: '12,md:8 12,md:4' })]);
    expect(await width(page, 'ir-columns > ir-text', 0)).toBeGreaterThan(await width(page, 'ir-columns > ir-text', 1));
    await page.close();
  });

  test('masonry filled down reads down each column', async () => {
    const page = await open([{ use: 'masonry', props: { columns: '2', fill: 'down' }, slots: { items: ['a', 'b', 'c', 'd'].map(words) } }]);
    expect(await page.$$eval('ir-masonry > ir-text', items => items.map(item => (item as HTMLElement).style.gridColumnStart))).toEqual(['1', '1', '2', '2']);
    await page.close();
  });

  test('a divider with words is a break named by them, and a heavier one is heavier', async () => {
    const page = await open([{ use: 'divider', props: { thickness: 'thick', line: 'dotted' } }, { use: 'divider', text: { label: 'New' } }]);
    expect(Number.parseFloat(await css(page, 'ir-divider hr', 'border-top-width'))).toBeGreaterThanOrEqual(4);
    expect(await page.getByRole('separator', { name: 'New' }).count()).toBe(1);
    await page.close();
  });

  test('a list of terms keeps names beside values in a narrow place', async () => {
    const page = await open([{ use: 'term-list', props: { nameplace: 'inline', emphasis: 'values' }, slots: { names: [words('Name')], values: [words('Value')] } }], 'ltr', 'full', 320);
    const name = (await page.locator('[data-ir-term]').boundingBox())!;
    expect((await page.locator('[data-ir-definition]').boundingBox())!.x).toBeGreaterThan(name.x);
    await page.close();
  });

  test('a numbered list may start anywhere and count down, and a bulleted one may be square', async () => {
    const item = (props: Record<string, unknown>) => ({ use: 'list', props, slots: { items: [words('a'), words('b')] } });
    const page = await open([item({ kind: 'numbered', start: 5, reversed: true }), item({ marker: 'square' })]);
    expect(await css(page, 'ir-list', 'counter-reset')).toBe('list-item 6');
    expect(await css(page, 'ir-list:last-of-type', 'list-style-type')).toContain('square');
    await page.close();
  });
});
