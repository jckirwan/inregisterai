import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A tooltip or panel that the page binds open is shown as the page loads, and stays shown if it is moved. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-open-at-load-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'open-at-load-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Open at load</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});


const shown = (page: Page): Promise<boolean[]> =>
  page.evaluate(() => [...document.querySelectorAll('ir-card[popover]')].map(one => one.matches(':popover-open') && one.getClientRects().length > 0));

describe('bound open at load', () => {
  test('the note and the panel show with nothing pointed at or pressed', async () => {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${server.port}/t`);
    await page.waitForSelector('body[data-ready]');
    await page.waitForTimeout(100);
    expect(await shown(page)).toEqual([true, true]);
    await page.close();
  });

  test('a box moved in the page is shown again when it is next placed', async () => {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${server.port}/t`);
    await page.waitForSelector('body[data-ready]');
    await page.evaluate(() => {
      for (const one of document.querySelectorAll('ir-card[popover]')) one.parentNode!.append(one);
      window.dispatchEvent(new Event('resize'));
    });
    expect(await shown(page)).toEqual([true, true]);
    await page.close();
  });
});

describe('a dialog that waits for an answer', () => {
  test('it is an alert dialog, named by its question and described by the words under it', async () => {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${server.port}/t`);
    await page.waitForSelector('body[data-ready]');
    expect(await page.getByRole('alertdialog', { name: 'Stay signed in?' }).count()).toBe(1);
    expect(await page.locator('[role=alertdialog]').evaluate(one => document.getElementById(one.getAttribute('aria-describedby')!)?.textContent)).toBe('You are signed out otherwise.');
    await page.close();
  });
});
