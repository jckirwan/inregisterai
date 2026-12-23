/** Fields kept in the address (0073) against a real browser's history: Back, Forward, reload and the overlay stack. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-address-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;
const errors: string[] = [];

beforeAll(async () => {
  // Built in a process of its own, as a site's own build would be.
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'address-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  server = Bun.serve({
    port: 0,
    fetch: request =>
      new URL(request.url).pathname === '/app.js'
        ? new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } })
        : new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Address</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } }),
  });
  browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const call = <T>(page: Page, name: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(([name, args]) => (Reflect.get(window, 'test') as Record<string, (...given: unknown[]) => unknown>)[name as string]?.(...(args as unknown[])), [name, args] as const) as Promise<T>;
const address = (page: Page): string => {
  const url = new URL(page.url());
  return `${url.pathname}${url.search}`;
};
const query = async (page: Page): Promise<string> => (await call<{ query: string }>(page, 'state')).query;
/** Waits, with a limit, for the address and the words held to be these. */
const settles = async (page: Page, where: string, words: string): Promise<void> => {
  await page.waitForFunction(
    ([where, words]) => location.pathname + location.search === where && (Reflect.get(window, 'test') as { state(): { query: string } | undefined }).state()?.query === words,
    [where, words] as const,
    { timeout: 5000 },
  );
};

async function open(path: string): Promise<Page> {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${server.port}${path}`);
  await page.waitForFunction(() => Reflect.get(window, 'test') !== undefined, undefined, { timeout: 30_000 });
  await page.waitForSelector('ir-page[data-ir-page]', { state: 'attached', timeout: 10_000 });
  return page;
}

describe('the address in a real browser', () => {
  test('the first drawing matches the address, and reload opens the same view', async () => {
    const page = await open('/list?utm=a%20b&q=sea&author=Austen,Eliot&open=0');
    expect(await call<string[]>(page, 'shown')).toEqual(['sea']);
    expect(await call<unknown>(page, 'state')).toEqual({ query: 'sea', authors: ['Austen', 'Eliot'], open: false });
    expect(address(page)).toBe('/list?utm=a%20b&q=sea&author=Austen,Eliot&open=0');
    await page.reload();
    await settles(page, '/list?utm=a%20b&q=sea&author=Austen,Eliot&open=0', 'sea');
    await page.close();
  }, 30_000);

  test('filtering replaces the entry, and what a browser holds reads back as it was written', async () => {
    const page = await open('/list');
    const entries = await page.evaluate(() => history.length);
    const words = `it's a "b" & c=#d+e, ü %20`;
    await call(page, 'set', words, ['a,b', 'c\\d']);
    expect(await page.evaluate(() => history.length)).toBe(entries);
    const written = await call<number>(page, 'replaced');
    expect(written).toBe(1);
    await page.reload();
    await page.waitForFunction(() => Reflect.get(window, 'test') !== undefined);
    await page.waitForFunction(() => (Reflect.get(window, 'test') as { state(): unknown }).state() !== undefined, undefined, { timeout: 5000 });
    expect(await call<unknown>(page, 'state')).toEqual({ query: words, authors: ['a,b', 'c\\d'], open: true });
    await page.close();
  }, 30_000);

  test('Back and Forward read the address, between pages and between entries of one page', async () => {
    const page = await open('/list');
    await call(page, 'set', 'first');
    await call(page, 'move', '/list?q=second');
    await settles(page, '/list?q=second', 'second');
    await call(page, 'move', '/other');
    await page.goBack();
    await settles(page, '/list?q=second', 'second');
    await page.goBack();
    await settles(page, '/list?q=first', 'first');
    await page.goForward();
    await settles(page, '/list?q=second', 'second');
    // Moving to the bare page shows the starting values: the address says what the page shows.
    await call(page, 'move', '/list');
    await settles(page, '/list', '');
    await page.close();
  }, 30_000);

  test('a filter changed while a dialog is open stays, however the dialog closes, and Back still leaves the page', async () => {
    const page = await open('/other');
    await call(page, 'move', '/list?q=start');
    await settles(page, '/list?q=start', 'start');

    await call(page, 'open');
    await call(page, 'set', 'changed');
    await call(page, 'close');
    await page.waitForFunction(() => history.state?.irOverlay === undefined, undefined, { timeout: 5000 });
    await settles(page, '/list?q=changed', 'changed');

    await call(page, 'open');
    await call(page, 'set', 'again');
    await page.goBack();
    await page.waitForFunction(() => !(Reflect.get(window, 'test') as { isOpen(): boolean }).isOpen(), undefined, { timeout: 5000 });
    await settles(page, '/list?q=again', 'again');

    // Forward lands on the spent entry of the dialog: it is written from the state, not read.
    await call(page, 'set', 'newest');
    await page.goForward();
    await settles(page, '/list?q=newest', 'newest');
    await page.goBack();
    await page.goBack();
    await page.waitForFunction(() => location.pathname === '/other', undefined, { timeout: 5000 });
    expect(await query(page)).toBe('newest');
    expect(errors).toEqual([]);
    await page.close();
  }, 30_000);
});
