import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A menu in a table's row, and a dialog opened from it (issue 375), in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'table-menu-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'table-menu-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Rows</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('body[data-ready] tbody tr');
  return page;
}

/** What holds focus: the tag and the name a person would hear. */
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const at = document.activeElement;
    return at === null || at === document.body ? 'body' : `${at.localName} ${at.getAttribute('aria-label') ?? at.textContent?.trim()}`;
  });

describe('a row drawn by a composition that ends in a menu', () => {
  test('the button and its panel are one cell', async () => {
    const page = await open();
    expect(await page.$$eval('tbody tr', rows => rows.map(row => [...row.children].map(cell => cell.querySelectorAll('button').length)))).toEqual([[0, 2], [0, 2]]);
    await page.close();
  });

  for (const way of ['Escape', 'button'] as const) {
    test(`a dialog opened from an item and closed by ${way} gives focus back to the menu's button`, async () => {
      const page = await open();
      const trigger = page.locator('tbody tr').nth(1).locator('button[aria-haspopup=menu]');
      await trigger.focus();
      await page.keyboard.press('Enter');
      await page.getByRole('menuitem', { name: 'Edit' }).click();
      await page.waitForSelector('dialog[open]');
      if (way === 'Escape') await page.keyboard.press('Escape');
      else await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).click();
      await page.waitForSelector('dialog[open]', { state: 'detached' }).catch(() => page.waitForFunction(() => document.querySelector('dialog[open]') === null));
      await page.waitForTimeout(100);
      expect(await trigger.evaluate(button => button === document.activeElement), await focused(page)).toBe(true);
      await page.close();
    });
  }

  test('with the row gone while the dialog is open, focus goes to the nearest thing still there', async () => {
    const page = await open();
    await page.locator('tbody tr').nth(1).locator('button[aria-haspopup=menu]').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog[open]');
    await page.evaluate(() => document.querySelectorAll('tbody tr')[1]?.remove());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    expect(await focused(page)).not.toBe('body');
    await page.close();
  });
});
