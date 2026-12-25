import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Frames and sizes a rebuilt app could not say (issue 375), measured in Chromium in each sample brand. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const BRANDS = ['a', 'b', 'c'];

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'frames-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'frames-and-sizes-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response(`<!doctype html><html lang="en" data-brand="${url.searchParams.get('brand')}"><head><meta charset="utf-8"><title>Frames</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>body{background:var(--color-surface);margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(html: string, brand = 'a'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForFunction(() => document.body.dataset.ready !== undefined);
  await page.evaluate(drawn => (window as unknown as { draw: (html: string) => void }).draw(drawn), html);
  return page;
}

const style = (page: Page, selector: string, property: string): Promise<string> => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);

const box = (page: Page, selector: string): Promise<{ x: number; y: number; width: number; height: number }> =>
  page.$eval(selector, element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });

describe('a bare scroll box', () => {
  const html = '<ir-scroll-box id="bare" look="bare" label="Chats"><ir-link to="/a" label="One"></ir-link></ir-scroll-box><ir-scroll-box id="framed" label="More"><ir-text text="words"></ir-text></ir-scroll-box>';

  test('has no edge and no room, and a framed one keeps both', async () => {
    const page = await open(html);
    expect(await style(page, '#bare', 'border-top-width')).toBe('0px');
    expect(await style(page, '#bare', 'padding-top')).toBe('0px');
    expect(await style(page, '#framed', 'border-top-width')).not.toBe('0px');
    expect(await style(page, '#framed', 'padding-top')).not.toBe('0px');
    await page.close();
  }, 30_000);

  test('draws its ring, and the ring of what is in it, inside itself so nothing clips it', async () => {
    for (const brand of BRANDS) {
      const page = await open(html, brand);
      for (const selector of ['#bare', '#bare a']) {
        await page.keyboard.press('Tab');
        expect(await page.$eval(selector, element => element === document.activeElement)).toBe(true);
        expect(await style(page, selector, 'outline-style')).toBe('solid');
        expect(Number.parseFloat(await style(page, selector, 'outline-offset'))).toBe(-Number.parseFloat(await style(page, selector, 'outline-width')));
      }
      await page.close();
    }
  }, 30_000);
});
