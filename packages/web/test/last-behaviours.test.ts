import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** What pages rebuilt from other kits still lost with the keyboard, and the looks beside them, in a browser with the stylesheet a site loads. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-last-behaviours-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'last-behaviours-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Last behaviours</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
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
const settle = (page: Page): Promise<void> => page.waitForTimeout(250);
const focused = (page: Page): Promise<string> => run(page, `(document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent).trim()`);

test('Escape in a field with no fitting choice puts the chosen words back, as Tab does', async () => {
  const page = await open('kept');
  const field = page.getByRole('combobox', { name: 'City' });
  for (const key of ['Tab', 'Escape']) {
    await field.fill('zzz');
    await settle(page);
    expect(await field.getAttribute('aria-expanded')).toBe('false');
    await page.keyboard.press(key);
    await settle(page);
    expect({ key, words: await field.inputValue() }).toEqual({ key, words: 'Paris' });
  }
  // Once it is put back there is nothing left to put away, so the next Escape is the page's.
  await run(page, `document.addEventListener('keydown', event => { window.held = event.defaultPrevented; })`);
  await page.keyboard.press('Escape');
  expect(await run<boolean>(page, 'window.held')).toBe(false);
  await page.close();
}, 30_000);

test('a press on the words that name a button over a list puts focus on the button', async () => {
  const page = await open('named');
  await page.getByText('Town').click();
  expect(await focused(page)).toBe('Pick');
  expect(await page.getByRole('combobox', { name: 'Town' }).getAttribute('aria-expanded')).toBe('false');
  await page.close();
}, 30_000);
