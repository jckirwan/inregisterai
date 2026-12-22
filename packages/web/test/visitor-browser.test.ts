/** Whose data is on the page (0075), in a real browser: two tabs of one site, and a page brought back from the back-forward cache. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { visitorBundle } from './dom/visitor-def.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-visitor-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;

beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'visitor-browser-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const bundle = JSON.stringify(visitorBundle(false));
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      const who = /who=(\w+)/.exec(request.headers.get('cookie') ?? '')?.[1];
      const json = (body: unknown): Response => Response.json(body, { headers: { 'cache-control': 'no-store' } });
      if (path === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (path === '/bundle') return new Response(bundle, { headers: { 'content-type': 'application/json' } });
      if (path === '/session') return json(who === undefined ? { signedIn: false } : { signedIn: true, subject: who });
      if (path === '/me') return json({ name: `data of ${who}` });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Visitor</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  // The back-forward cache is off in a driven browser unless it is asked for.
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-features=BackForwardCache'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
}, 60_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const address = (): string => `http://localhost:${server.port}`;
async function signIn(context: BrowserContext, who: string): Promise<void> {
  await context.addCookies([{ name: 'who', value: who, url: address() }]);
}
const shows = (page: Page, text: string): Promise<unknown> => page.waitForFunction(text => document.body.textContent?.includes(text as string) === true, text, { timeout: 10_000 });
async function open(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`${address()}/app`);
  return page;
}

describe('whose data is on the page', () => {
  test('a second tab signing in as someone else takes the first visitor off the first tab, words and all', async () => {
    const context = await browser.newContext();
    await signIn(context, 'ana');
    const one = await open(context);
    await shows(one, 'data of ana');
    await one.fill('input[name=note]', 'ana private words');
    await signIn(context, 'ben');
    const two = await open(context);
    await shows(two, 'data of ben');
    await shows(one, 'data of ben');
    expect(await one.inputValue('input[name=note]')).toBe('');
    expect(await one.textContent('body')).not.toContain('data of ana');
    await context.close();
  }, 30_000);

  test('a page brought back from the back-forward cache does not show the visitor who left', async () => {
    const context = await browser.newContext();
    await signIn(context, 'ana');
    const page = await open(context);
    await shows(page, 'data of ana');
    await page.fill('input[name=note]', 'ana private words');
    await page.goto(`${address()}/bundle`);
    await signIn(context, 'ben');
    // No `load` follows a page brought back, so Playwright's goBack would wait for one.
    await page.evaluate(() => history.back());
    await page.waitForURL(`${address()}/app`, { waitUntil: 'commit' });
    await shows(page, 'data of ben');
    // It really came from the cache: the same script is still running.
    expect(await page.evaluate(() => (Reflect.get(window, 'test') as { shows: boolean[] }).shows.at(-1))).toBe(true);
    expect(await page.inputValue('input[name=note]')).toBe('');
    expect(await page.textContent('body')).not.toContain('data of ana');
    await context.close();
  }, 30_000);
});
