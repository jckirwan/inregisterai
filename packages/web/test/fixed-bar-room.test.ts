import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A bar fixed across a whole edge takes its own room at that end of the page, so it covers nothing (0199). */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'fixed-bar-room-'));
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
});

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
const bar = (stick: 'top' | 'bottom') => ({ use: 'bar', props: { stick, fixed: true }, slots: { body: [words(`${stick} bar`)] } });

describe('a page with a fixed bar at each end', () => {
  test('shows its first line below the top one and its last line above the bottom one', async () => {
    const lines = Array.from({ length: 60 }, (_, n) => words(`line ${n + 1}`));
    const page = await open([bar('top'), ...lines, bar('bottom')]);
    await page.waitForFunction(() => ['top', 'bottom'].every(edge => Number.parseFloat(document.documentElement.style.getPropertyValue(`--ir-bar-${edge}`)) > 0));
    const rect = (words: string) => page.getByText(words, { exact: true }).evaluate(element => element.getBoundingClientRect().toJSON() as DOMRect);
    const edges = () => page.evaluate(() => [...document.querySelectorAll('ir-bar')].map(one => one.getBoundingClientRect().toJSON() as DOMRect));

    await page.evaluate(() => scrollTo(0, 0));
    const [top] = await edges();
    expect((await rect('line 1')).top).toBeGreaterThanOrEqual(top!.bottom);

    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const [, bottom] = await edges();
    expect((await rect('line 60')).bottom).toBeLessThanOrEqual(bottom!.top);
    await page.close();
  }, 30_000);

  test('has the bottom one at the foot of the screen on a short page', async () => {
    const page = await open([words('only line'), bar('bottom')]);
    const seen = await page.evaluate(() => ({ bottom: document.querySelector('ir-bar')!.getBoundingClientRect().bottom, scrolls: document.documentElement.scrollHeight > innerHeight }));
    expect(seen).toEqual({ bottom: 700, scrolls: false });
    await page.close();
  }, 30_000);

  test('keeps the bottom one on the screen while a long page scrolls, and covers nothing at its end', async () => {
    const page = await open([...Array.from({ length: 60 }, (_, n) => words(`line ${n + 1}`)), bar('bottom')]);
    const held = () => page.evaluate(() => document.querySelector('ir-bar')!.getBoundingClientRect().toJSON() as DOMRect);
    expect(Math.abs((await held()).bottom - 700)).toBeLessThanOrEqual(1);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const end = await held();
    expect(Math.abs(end.bottom - 700)).toBeLessThanOrEqual(1);
    expect((await page.getByText('line 60', { exact: true }).evaluate(one => one.getBoundingClientRect().bottom))).toBeLessThanOrEqual(end.top);
    await page.close();
  }, 30_000);
});
