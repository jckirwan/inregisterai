import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Settings a recipe needs to look like the one it matches: named steps and choices, in Chromium. Left out, each draws as before. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET: Record<string, string> = {};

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
  plainSheet = brandStylesheet(definition);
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

describe('the tone of a line of help', () => {
  test('a tone takes the place of muted, and left out it stays muted', async () => {
    const help = (field: string, props: Record<string, unknown> = {}) => one('field-hint', { for: field, ...props }, { text: { text: 'Help' } });
    const page = await open([help('a'), help('b', { tone: 'text' }), one('text', {}, { text: { text: 'Plain' } }), one('text', { tone: 'muted' }, { text: { text: 'Quiet' } })]);
    const colour = (selector: string) => style(page, selector, 'color');
    expect(await colour('ir-field-hint:nth-of-type(1) p')).toBe(await colour('ir-text:nth-of-type(2) p'));
    expect(await colour('ir-field-hint:nth-of-type(2) p')).toBe(await colour('ir-text:nth-of-type(1) p'));
    await page.close();
  }, 30_000);
});

describe('segment-field', () => {
  test('a leading zero is kept, and drop takes it from the month, day and hour only', async () => {
    const words = { emptylabel: 'Empty' };
    const field = (name: string, props: Record<string, unknown> = {}) => one('segment-field', { name, field: name, holds: 'date-time', value: '2026-06-05T07:08', order: 'dmy', hourcycle: '24', ...props }, { text: words });
    const page = await open([field('a'), field('b', { leadingzero: 'drop' })]);
    const parts = (at: number) => run<string[]>(page, `[...document.querySelectorAll('ir-segment-field')[${at}].querySelectorAll('[role=spinbutton]')].map(one => one.textContent)`);
    expect(await parts(0)).toEqual(['05', '06', '2026', '07', '08']);
    expect(await parts(1)).toEqual(['5', '6', '2026', '7', '08']);
    expect((await box(page, 'ir-segment-field:nth-of-type(2) [role=spinbutton]')).width).toBeGreaterThanOrEqual(24);
    await page.close();
  }, 30_000);
});
