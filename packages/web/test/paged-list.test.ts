/** A long list its API filters, sorts and pages (issue 366), in a real browser: one test for each line of the issue. */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { check } from '../../check/src/index.ts';
import { webBundle } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { answer, type Asked } from './dom/paged-list-backend.ts';
import { pagedDefinition, ROOT } from './paged-definition.ts';

setDefaultTimeout(20_000);

const out = mkdtempSync(join(tmpdir(), 'ir-paged-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;
const errors: string[] = [];
const definition = pagedDefinition();

beforeAll(async () => {
  const bundle = JSON.stringify(webBundle(definition));
  await Bun.write(join(out, 'definition.json'), bundle);
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'paged-list-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const blocks = await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const brands = await Bun.file(join(ROOT, 'generated', 'web', 'brands.css')).text();
  const html = (body: string): Response =>
    new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Books</title><link rel="stylesheet" href="/blocks.css"><link rel="stylesheet" href="/brands.css"></head><body><div id="site">${body}</div><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (url.pathname === '/definition.json') return new Response(bundle, { headers: { 'content-type': 'application/json' } });
      if (url.pathname === '/blocks.css') return new Response(blocks, { headers: { 'content-type': 'text/css' } });
      if (url.pathname === '/brands.css') return new Response(brands, { headers: { 'content-type': 'text/css' } });
      if (!url.searchParams.has('served')) return html('');
      const drawn = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'paged-list-server.ts'), join(out, 'definition.json'), url.search], { stdout: 'pipe', stderr: 'pipe' });
      if (drawn.exitCode !== 0) return new Response(drawn.stderr.toString(), { status: 500 });
      const made = JSON.parse(drawn.stdout.toString()) as { html: string; input: unknown; answer: unknown };
      return html(`${made.html}<script>window.served = ${JSON.stringify({ input: made.input, answer: made.answer }).replace(/</g, '\\u003c')};</script>`);
    },
  });
  browser = await chromium.launch();
}, 90_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const ask = <T>(page: Page, name: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(([name, args]) => (Reflect.get(window, 'test') as Record<string, (...given: unknown[]) => unknown>)[name as string]?.(...(args as unknown[])), [name, args] as const) as Promise<T>;
const asked = (page: Page): Promise<Asked[]> => ask<Asked[]>(page, 'asked');
const last = async (page: Page): Promise<Asked | undefined> => (await asked(page)).at(-1);
const waiting = (page: Page): Promise<Asked[]> => ask<Asked[]>(page, 'waiting');
const titles = (page: Page): Promise<string[]> => page.locator('tbody tr').evaluateAll(rows => rows.map(row => row.firstElementChild?.textContent?.trim() ?? ''));
const address = (page: Page): string => `${new URL(page.url()).pathname}${new URL(page.url()).search}`;
const expected = (change: Partial<Asked> = {}): string[] => (answer({ q: '', sort: 'title', direction: 'ascending', page: 1, size: '10', ...change }).rows as { cells: string[] }[]).map(row => row.cells[0] as string);
/** Waits, with a limit, until what is read is this. */
const poll = async <T>(read: () => Promise<T>, wanted: T): Promise<void> => {
  const end = Date.now() + 2500;
  let seen = await read();
  while (JSON.stringify(seen) !== JSON.stringify(wanted) && Date.now() < end) {
    await Bun.sleep(30);
    seen = await read();
  }
  expect(seen as unknown).toEqual(wanted);
};
const shows = (page: Page, change: Partial<Asked> = {}): Promise<void> => poll(() => titles(page), expected(change));

async function open(path = '/books'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 900, height: 500 } });
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${server.port}${path}`);
  await page.waitForFunction(() => Reflect.get(window, 'test') !== undefined);
  await page.waitForSelector('tbody tr', { timeout: 3000 }).catch(() => undefined);
  return page;
}

const search = async (page: Page, words: string): Promise<void> => {
  await page.getByRole('searchbox', { name: 'Search' }).fill(words);
  await page.getByRole('searchbox', { name: 'Search' }).press('Enter');
  await page.getByRole('searchbox', { name: 'Search' }).blur();
};
const sortBy = (page: Page, column: string): Promise<void> => page.getByRole('button', { name: column, exact: true }).click();
const size = async (page: Page, value: string): Promise<void> => void (await page.getByRole('combobox').selectOption(value));
const nextPage = (page: Page): Promise<void> => page.getByRole('link', { name: 'Next' }).click();

test('the sample passes the check', () => {
  expect(check(definition)).toEqual([]);
});

describe('a list its API filters, sorts and pages', () => {
  test('1. the call is asked again when search, sort, page or page size changes', async () => {
    const page = await open();
    await shows(page);
    await search(page, 'sea');
    await poll(async () => (await last(page))?.q, 'sea');
    await shows(page, { q: 'sea' });
    await sortBy(page, 'Year');
    await shows(page, { q: 'sea', sort: 'year' });
    await size(page, '5');
    await shows(page, { q: 'sea', sort: 'year', size: '5' });
    await nextPage(page);
    await shows(page, { q: 'sea', sort: 'year', size: '5', page: 2 });
    await page.close();
  });

  test('2. all of them are in the address, so reload, a shared link and coming back give the same view', async () => {
    const page = await open();
    expect(address(page)).toBe('/books');
    await search(page, 'sea');
    await sortBy(page, 'Year');
    await size(page, '5');
    await poll(async () => address(page), '/books?q=sea&sort=year&size=5');
    await shows(page, { q: 'sea', sort: 'year', size: '5' });
    await nextPage(page);
    const view = { q: 'sea', sort: 'year', size: '5', page: 2 } as const;
    await poll(async () => address(page), '/books?q=sea&sort=year&size=5&page=2');
    await shows(page, view);
    const same = async (at: Page): Promise<void> => {
      await shows(at, view);
      expect(await at.getByRole('searchbox').inputValue()).toBe('sea');
      expect(await at.getByRole('combobox').inputValue()).toBe('5');
      expect(await at.locator('th[aria-sort="ascending"]').innerText()).toContain('Year');
    };
    await page.reload();
    await page.waitForFunction(() => Reflect.get(window, 'test') !== undefined);
    await same(page);
    const shared = await open(address(page));
    await same(shared);
    await shared.close();
    await page.getByRole('link', { name: 'One book' }).click();
    await page.waitForSelector('tbody tr', { state: 'detached' });
    await page.goBack();
    await same(page);
    await page.close();
  });

  test('3. a new search, sort or page size goes back to the first page', async () => {
    for (const change of [(page: Page) => search(page, 'hill'), (page: Page) => sortBy(page, 'Author'), (page: Page) => size(page, '5')]) {
      const page = await open('/books?page=3');
      await change(page);
      await poll(async () => new URL(page.url()).searchParams.get('page'), null);
      await poll(async () => (await last(page))?.page, 1);
      await page.close();
    }
  });

  test('4a. the rows stay while the next page loads, marked as busy', async () => {
    const page = await open();
    await shows(page);
    await ask(page, 'hold', 'hold');
    await nextPage(page);
    await poll(async () => (await waiting(page)).length, 1);
    expect(await titles(page)).toEqual(expected());
    expect(await page.locator('table[aria-busy="true"], [aria-busy="true"] > tbody, tbody[aria-busy="true"], tr[aria-busy="true"], [aria-busy="true"] table').count()).toBeGreaterThan(0);
    await ask(page, 'settle', 0);
    await shows(page, { page: 2 });
    expect(await page.locator('[aria-busy="true"]').count()).toBe(0);
    await page.close();
  });

  test('4b. the page links stay where they are in the window while the rows change height', async () => {
    const page = await open('/books?page=4');
    await page.setViewportSize({ width: 900, height: 900 });
    await shows(page, { page: 4 });
    const pages = page.getByRole('navigation', { name: 'Pages of books' }).getByRole('list');
    const top = async (): Promise<number> => Math.round((await pages.boundingBox())?.y ?? -1);
    // Where the links are when they are pressed: a press scrolls them into view first.
    await page.getByRole('link', { name: 'Next' }).scrollIntoViewIfNeeded();
    const before = await top();
    await nextPage(page);
    // The last page holds 7 rows where the others hold 10.
    await shows(page, { page: 5 });
    await page.waitForTimeout(100);
    expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(1);
    await page.getByRole('link', { name: 'Previous' }).click();
    await shows(page, { page: 4 });
    await page.waitForTimeout(100);
    expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(1);
    await page.close();
  });

  test('5. when answers arrive out of order, the newest question wins', async () => {
    const page = await open();
    await shows(page);
    await ask(page, 'hold', 'hold');
    await search(page, 'sea');
    await poll(async () => (await waiting(page)).length, 1);
    await search(page, 'hill');
    await poll(async () => (await waiting(page)).length, 2);
    await ask(page, 'settle', 1);
    await shows(page, { q: 'hill' });
    await ask(page, 'settle', 0);
    await page.waitForTimeout(150);
    expect(await titles(page)).toEqual(expected({ q: 'hill' }));
    await page.close();
  });

  test('6a. the count comes from the answer', async () => {
    const page = await open();
    await poll(() => page.getByText('Books found: 47').count(), 1);
    expect(await page.getByRole('navigation').getByRole('link', { name: '5', exact: true }).count()).toBe(1);
    await search(page, 'sea');
    await poll(() => page.getByText('Books found: 16').count(), 1);
    await page.close();
  });

  test('6b. a page past the end goes to the last one', async () => {
    const page = await open('/books?page=99');
    await shows(page, { page: 5 });
    await poll(async () => address(page), '/books?page=5');
    await page.close();
  });

  test('7. a failure keeps what was there, says so, and can be tried again', async () => {
    const page = await open();
    await shows(page);
    await ask(page, 'hold', 'hold');
    await nextPage(page);
    await poll(async () => (await waiting(page)).length, 1);
    await ask(page, 'settle', 0, true);
    await poll(() => page.getByText('The books could not be loaded.').count(), 1);
    expect(await titles(page)).toEqual(expected());
    await ask(page, 'hold', 'auto');
    const before = (await asked(page)).length;
    await page.getByRole('button', { name: 'Try again' }).click();
    // At once, not after the wait a failed call otherwise keeps.
    await page.waitForTimeout(100);
    expect((await asked(page)).length).toBe(before + 1);
    await shows(page, { page: 2 });
    expect(await page.getByText('The books could not be loaded.').count()).toBe(0);
    await page.close();
  });

  test('8. a screen reader hears the new page and the new order', async () => {
    const page = await open();
    const said = (): Promise<string> => page.locator('ir-announce').evaluateAll(all => all.map(one => one.textContent?.trim() ?? '').join(' ').trim());
    await poll(said, 'Page 1 of 5 sorted by Title ascending');
    await nextPage(page);
    await poll(said, 'Page 2 of 5 sorted by Title ascending');
    await sortBy(page, 'Title');
    await poll(said, 'Page 1 of 5 sorted by Title descending');
    await page.close();
  });

  test('9. the first page drawn on the server is kept: no call is made again and no row is drawn again', async () => {
    const path = '/books?q=sea&size=5&page=2&served=1';
    const off = await browser.newPage({ javaScriptEnabled: false });
    await off.goto(`http://localhost:${server.port}${path}`);
    expect(await titles(off)).toEqual(expected({ q: 'sea', size: '5', page: 2 }));
    expect(await off.getByRole('link', { name: 'Next' }).getAttribute('href')).toBe('/books?served=1&q=sea&size=5&page=3');
    await off.close();
    const page = await browser.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      const gone: string[] = [];
      Reflect.set(window, 'gone', gone);
      new MutationObserver(records => {
        for (const record of records) for (const node of record.removedNodes) if (node instanceof Element && (node.matches('tr, th, table') || node.querySelector('tr') !== null)) gone.push(node.localName);
      }).observe(document, { subtree: true, childList: true });
    });
    await page.goto(`http://localhost:${server.port}${path}`);
    await page.waitForFunction(() => Reflect.get(window, 'test') !== undefined);
    await page.waitForTimeout(200);
    await shows(page, { q: 'sea', size: '5', page: 2 });
    expect(await asked(page)).toEqual([]);
    expect(await page.evaluate(() => Reflect.get(window, 'gone'))).toEqual([]);
    // And it is live from there.
    await nextPage(page);
    await shows(page, { q: 'sea', size: '5', page: 3 });
    await page.close();
  });

  test('nothing failed on the page', () => {
    expect(errors).toEqual([]);
  });
});
