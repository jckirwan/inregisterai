import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A combobox that starts with its first match active, by keyboard in a real browser (issue 375). */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'combobox-autoselect-'));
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
      if (url.pathname.startsWith('/assets/')) return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#888"/></svg>', { headers: { 'content-type': 'image/svg+xml' } });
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

const option = (label: string) => ({ use: 'option', props: { value: label.toLowerCase() }, text: { label } });
const card = (props: Record<string, unknown>) => ({
  use: 'combobox',
  props: { name: 'city', ...props },
  text: { label: 'City', result: 'choice', results: 'choices' },
  slots: { options: ['Auckland', 'Madrid', 'Amsterdam', 'Athens'].map(option) },
});

/** The field's words, whether its list is open, and the words of the choice it names, which must be the one marked selected. */
const state = (page: Page) =>
  page.getByRole('combobox').evaluate((field: HTMLInputElement) => {
    const named = document.getElementById(field.getAttribute('aria-activedescendant') ?? '');
    const marked = [...document.querySelectorAll('[role=option][aria-selected=true]')];
    if (marked.length !== (named === null ? 0 : 1) || (named !== null && marked[0] !== named)) throw new Error('aria-selected and aria-activedescendant disagree');
    return { words: field.value, open: field.getAttribute('aria-expanded'), active: named?.textContent?.trim() ?? null };
  });

async function typed(props: Record<string, unknown>, words: string): Promise<Page> {
  const page = await open([card(props)]);
  await page.getByRole('combobox').focus();
  await page.keyboard.type(words);
  await page.waitForTimeout(100);
  return page;
}

describe('a combobox that selects its first match', () => {
  test('left out, nothing is active after typing, and Enter takes nothing', async () => {
    const page = await typed({}, 'a');
    expect(await state(page)).toEqual({ words: 'a', open: 'true', active: null });
    await page.keyboard.press('Enter');
    expect((await state(page)).words).toBe('a');
    await page.close();
  });

  test('Enter straight after typing takes the first match, which the field names', async () => {
    const page = await typed({ autoselect: true }, 'am');
    expect(await state(page)).toEqual({ words: 'am', open: 'true', active: 'Amsterdam' });
    await page.keyboard.press('Enter');
    expect(await state(page)).toEqual({ words: 'Amsterdam', open: 'false', active: null });
    await page.close();
  });

  test('typing on moves to the new first match, and the arrow keys move from there', async () => {
    const page = await typed({ autoselect: true }, 'a');
    expect((await state(page)).active).toBe('Auckland');
    await page.keyboard.press('ArrowDown');
    expect((await state(page)).active).toBe('Madrid');
    await page.keyboard.type('t');
    await page.waitForTimeout(100);
    expect(await state(page)).toEqual({ words: 'at', open: 'true', active: 'Athens' });
    await page.close();
  });

  test('Escape closes the list with nothing active, and a second clears the field', async () => {
    const page = await typed({ autoselect: true }, 'a');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    expect(await state(page)).toEqual({ words: 'a', open: 'false', active: null });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    expect(await state(page)).toEqual({ words: '', open: 'false', active: null });
    await page.close();
  });

  test('with no match, or with the words deleted, Enter takes nothing', async () => {
    const page = await typed({ autoselect: true }, 'zz');
    expect(await state(page)).toEqual({ words: 'zz', open: 'false', active: null });
    await page.keyboard.press('Enter');
    expect((await state(page)).words).toBe('zz');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.waitForTimeout(100);
    expect((await state(page)).active).toBeNull();
    await page.close();
  });
});
