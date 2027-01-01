import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Windows, floating panels and pickers, seen in a browser with the stylesheet a site loads. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-overlay-gaps-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'overlay-gaps-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Gaps</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 60_000);

async function open(name: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  page.setDefaultTimeout(8000);
  await page.goto(`http://localhost:${server.port}/t?case=${name}`);
  await page.waitForSelector('body[data-ready]');
  expect(await page.evaluate('window.problems')).toEqual([]);
  return page;
}

const run = <T>(page: Page, script: string): Promise<T> => page.evaluate(script) as Promise<T>;
const press = (page: Page, name: string): Promise<void> => page.getByRole('button', { name, exact: true }).click();
const settle = (page: Page): Promise<void> => page.waitForTimeout(250);
const focused = (page: Page): Promise<string> => run(page, `(document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent).trim()`);
const box = (page: Page): Promise<number[]> => run(page, `(() => { const b = document.querySelector('dialog[open]').getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); })()`);
const shown = (page: Page): Promise<boolean> => run(page, `document.querySelector('dialog[open]') !== null`);

describe('an overlay placed as a composition', () => {
  test('is sized from its handle', async () => {
    const page = await open('sheet');
    await press(page, 'Open');
    await settle(page);
    const handle = page.getByRole('separator', { name: 'Height' });
    const before = (await box(page))[3]!;
    expect(before).toBe(420);
    expect(await handle.getAttribute('aria-controls')).toBe(await page.locator('dialog[open]').getAttribute('id'));
    await handle.focus();
    await page.keyboard.press('ArrowUp');
    await settle(page);
    expect((await box(page))[3]).toBe(630);
    await page.close();
  }, 30_000);

  test('is moved by its handle', async () => {
    const page = await open('move');
    await press(page, 'Open');
    await settle(page);
    const [left] = await box(page);
    await page.getByRole('button', { name: 'Move' }).focus();
    await page.keyboard.press('ArrowLeft');
    await settle(page);
    expect((await box(page))[0]).toBe(left! - 24);
    await page.close();
  }, 30_000);

  test('stands at the corner it is given', async () => {
    const page = await open('place');
    await press(page, 'Open');
    await settle(page);
    expect(await run<number[]>(page, `(() => { const b = document.querySelector('dialog[open]').getBoundingClientRect(); return [innerWidth - b.right, innerHeight - b.bottom].map(Math.round); })()`)).toEqual([32, 32]);
    await page.close();
  }, 30_000);

  test('draws back smaller as a sheet opens over it', async () => {
    const page = await open('under');
    await press(page, 'Open');
    await press(page, 'Second');
    await settle(page);
    expect(await run<string>(page, `getComputedStyle(document.querySelector('dialog')).scale`)).toBe('0.95');
    await page.close();
  }, 30_000);
});

describe('a window that leaves the page usable', () => {
  for (const name of ['drawer', 'dialog']) {
    test(`a ${name} lets Tab go out of it, and stays open while the page is used`, async () => {
      const page = await open(name);
      await page.getByRole('button', { name: 'Open', exact: true }).focus();
      await page.keyboard.press('Enter');
      await settle(page);
      expect(await focused(page)).toBe('Close');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      expect(await run<boolean>(page, `document.activeElement.closest('dialog') === null`)).toBe(true);
      await page.mouse.click(40, 600);
      await settle(page);
      expect(await shown(page)).toBe(true);
      await page.close();
    }, 30_000);
  }

  test('one that says outside true is put away by a press outside', async () => {
    const page = await open('left');
    await press(page, 'Open');
    await page.mouse.click(40, 600);
    await settle(page);
    expect(await shown(page)).toBe(false);
    await page.close();
  }, 30_000);
});

test('a spotlight dims the page with the stylesheet a site loads', async () => {
  const page = await open('tour');
  await settle(page);
  const dim = await run<string>(page, `getComputedStyle(document.querySelector('[data-ir-spot]'), '::backdrop').backgroundColor`);
  expect(dim).not.toBe('rgba(0, 0, 0, 0)');
  await page.close();
}, 30_000);

test('a link opens a preview with things to press, and a press still follows it', async () => {
  const page = await open('preview');
  await run(page, `document.addEventListener('navigate', event => { event.preventDefault(); window.went = event.detail.to; }, true)`);
  const link = page.getByRole('link', { name: 'Profile' });
  await page.keyboard.press('Tab');
  await settle(page);
  expect(await link.getAttribute('aria-expanded')).toBe('true');
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('View issue');
  await page.keyboard.press('Escape');
  await settle(page);
  expect(await focused(page)).toBe('Profile');
  expect(await link.getAttribute('aria-expanded')).toBe('false');
  await link.click();
  expect(await run<string>(page, 'window.went')).toBe('/other');
  await page.close();
}, 30_000);

test('a navigation draws a line under the open button, and arrows move between its links', async () => {
  const page = await open('nav');
  await press(page, 'Guides');
  await settle(page);
  const line = await run<number[]>(page, `(() => { const row = document.querySelector('ir-row'); const mark = getComputedStyle(row, '::after'); const button = [...row.querySelectorAll('button')].find(one => one.textContent === 'Guides'); return [Number.parseFloat(mark.width), button.getBoundingClientRect().width, Number(mark.zIndex)]; })()`);
  expect(Math.round(line[0]!)).toBe(Math.round(line[1]!));
  expect(line[2]).toBe(1);
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('There');
  await page.close();
}, 30_000);

test('a searchable choice says its starting pick and leaves the list whole', async () => {
  const page = await open('picked');
  await settle(page);
  const trigger = page.locator('button');
  expect(await trigger.textContent()).toBe('New Zealand');
  await trigger.click();
  await settle(page);
  expect(await page.getByRole('combobox', { name: 'Search' }).inputValue()).toBe('');
  expect(await page.getByRole('option').count()).toBe(3);
  expect(await run<string>(page, `document.getElementById(document.querySelector('input').getAttribute('aria-activedescendant')).textContent.trim()`)).toBe('New Zealand');
  await page.close();
}, 30_000);

test('a popover the page holds opens from the page, says when it closes, and takes a width step', async () => {
  const page = await open('held');
  const button = page.getByRole('button', { name: 'Held', exact: true });
  await press(page, 'Outside');
  await settle(page);
  expect(await button.getAttribute('aria-expanded')).toBe('true');
  expect(await run<number>(page, `Math.round(document.querySelector('ir-card').getBoundingClientRect().width)`)).toBe(384);
  await page.keyboard.press('Escape');
  await settle(page);
  expect(await button.getAttribute('aria-expanded')).toBe('false');
  await button.click();
  await settle(page);
  expect(await button.getAttribute('aria-expanded')).toBe('true');
  await page.close();
}, 30_000);
