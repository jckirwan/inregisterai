import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The settings of the calendar's days and the data tree (0312, 0313), in Chromium. Left out, each draws as before. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET: Record<string, string> = { '--text-small': '14px', '--text-tiny': '12px', '--tap-min': '32px', '--space-2': '0px', '--day-gap-inline': '4px', '--day-gap-block': '2px', '--day-size': '36px', '--tree-selected-weight': '500', '--tree-selected-mark': '#111a34' };

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let plainSheet: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'recipe-settings-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  Object.assign(site.brands['a'] ?? {}, SET);
  // The same brand with and without the choices, so only they differ.
  const plain = structuredClone(definition);
  Object.assign(plain.brands['a'] ?? {}, { ...SET, '--day-gap-inline': 'initial', '--day-gap-block': 'initial', '--day-size': 'initial', '--tree-selected-weight': 'initial', '--tree-selected-mark': 'initial' });
  plainSheet = brandStylesheet(plain);
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/plain.css': plainSheet, '/set.css': brandStylesheet(site) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const brands = url.searchParams.get('brands') === 'set' ? 'set' : 'plain';
      return new Response(`<!doctype html><html lang="en" dir="${url.searchParams.get('dir') ?? 'ltr'}"><head><meta charset="utf-8"><title>Fields</title><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${brands}.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function mount(page: Page, composition: unknown[], brands = 'plain', dir = 'ltr'): Promise<void> {
  await page.goto(`http://localhost:${server.port}/?brands=${brands}&dir=${dir}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition });
  await page.waitForSelector('[data-ir-atom]', { state: 'attached' });
}

async function open(composition: unknown[], { brands = 'plain', width = 800, dir = 'ltr' } = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 600 } });
  await mount(page, composition, brands, dir);
  return page;
}

const style = (page: Page, selector: string, property: string) => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);
const one = (use: string, props: Record<string, unknown> = {}, more: Record<string, unknown> = {}) => ({ use, props, ...more });
const option = (label: string) => one('option', { value: label.toLowerCase() }, { text: { label } });
const button = (label: string, props: Record<string, unknown> = {}) => one('button', props, { text: { label } });
const form = (...body: unknown[]) => one('form', {}, { slots: { body } });
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const run = <T>(page: Page, script: string): Promise<T> => page.evaluate(script) as Promise<T>;

describe('the days of a calendar and the rows of a tree', () => {
  test('the numbers and the names of the days take a size, and the brand room between the days', async () => {
    const grid = (props: Record<string, unknown> = {}) => one('day-grid', { month: '2026-06', ...props }, { text: { label: 'June' } });
    const drawn = (page: Page) => run<Record<string, unknown>>(page, `(() => {
      const look = one => getComputedStyle(document.querySelector('ir-day-grid ' + one));
      return { day: look('td').fontSize, head: look('thead th').fontSize, gap: look('table').borderSpacing, width: document.querySelector('ir-day-grid td').getBoundingClientRect().width };
    })()`);
    const plain = await open([grid()]);
    await plain.waitForSelector('ir-day-grid td');
    expect((await drawn(plain)).gap).toBe('0px 1px');
    await plain.close();
    const page = await open([grid({ size: 'tiny', headsize: 'tiny' })], { brands: 'set' });
    await page.waitForSelector('ir-day-grid td');
    expect(await drawn(page)).toEqual({ day: '12px', head: '12px', gap: '4px 2px', width: 36 });
    await page.close();
  }, 30_000);

  test('a tree takes a size for its rows and its label, a step in, a row height and the weight of the chosen row', async () => {
    const tree = (props: Record<string, unknown> = {}) => one('data-tree', { items: [{ value: 'a', label: 'One', items: [{ value: 'b', label: 'Two' }] }], open: ['a'], select: 'one', selected: ['a'], ...props }, { text: { label: 'Files' } });
    const drawn = (page: Page) => run<Record<string, unknown>>(page, `(() => {
      const look = one => getComputedStyle(document.querySelector('ir-data-tree ' + one));
      return { bar: getComputedStyle(document.querySelector('ir-data-tree [aria-selected=true]'), '::after').borderInlineStartWidth, words: look('[role=treeitem]').fontSize, label: look('[data-ir-part=label]').fontSize, indent: look('[data-at=guide]').width, row: look('[role=treeitem]').minHeight, chosen: look('[aria-selected=true]').fontWeight };
    })()`);
    const plain = await open([tree()]);
    await plain.waitForSelector('[data-at=guide]', { state: 'attached' });
    expect(await drawn(plain)).toMatchObject({ chosen: '600', bar: '0px' });
    await plain.close();
    const page = await open([tree({ size: 'tiny', labelsize: 'tiny', indent: 1, tap: 'compact' })], { brands: 'set' });
    await page.waitForSelector('[data-at=guide]', { state: 'attached' });
    expect(await drawn(page)).toEqual({ bar: '3px', words: '12px', label: '12px', indent: '4px', row: '32px', chosen: '500' });
    await page.close();
  }, 30_000);
});
