/** A link inside an overlay goes where it says, closes the overlay, and leaves Back and Forward as a person expects (0053, answer 4). */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-drawer-link-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;
const errors: string[] = [];

beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'drawer-link-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  server = Bun.serve({
    port: 0,
    fetch: request =>
      new URL(request.url).pathname === '/app.js'
        ? new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } })
        : new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Links</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } }),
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
const path = (page: Page): string => {
  const url = new URL(page.url());
  return `${url.pathname}${url.hash}`;
};
/** Long enough for a late router, the stack's own look and any history step. */
const rest = (page: Page): Promise<void> => page.waitForTimeout(300);
const step = async (page: Page, delta: number): Promise<void> => {
  await page.evaluate(delta => history.go(delta), delta);
  await rest(page);
};

/** A person on `/start`, moved to `/start/a`. */
async function visit(router: 'push' | 'later'): Promise<Page> {
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${server.port}/start?router=${router}`);
  await page.waitForFunction(() => Reflect.get(window, 'test') !== undefined, undefined, { timeout: 30_000 });
  await call(page, 'move', '/start/a');
  return page;
}

async function follow(page: Page, id: string, selector: string): Promise<void> {
  await call(page, 'open', id);
  await page.click(selector);
  await rest(page);
  expect(await call<string[]>(page, 'opened')).toEqual([]);
}

describe('a link in an overlay, in a real browser', () => {
  for (const router of ['push', 'later'] as const) {
    test(`goes where it says, with a router that moves ${router === 'push' ? 'at once' : 'later'}; Back and Forward then step one page`, async () => {
      const page = await visit(router);
      await follow(page, 'drawer', '#to-b');
      expect(path(page)).toBe('/b');
      await step(page, -1);
      expect(path(page)).toBe('/start/a');
      await step(page, -1);
      expect(path(page)).toBe('/start');
      await step(page, 1);
      expect(path(page)).toBe('/start/a');
      await step(page, 1);
      expect(path(page)).toBe('/b');
      expect(await page.textContent('h1')).toBe('/b');
      await page.close();
    }, 30_000);
  }

  test('a dialog stacked on a drawer closes both and leaves no entry to step through', async () => {
    const page = await visit('push');
    await call(page, 'open', 'drawer');
    await follow(page, 'dialog', '#to-c');
    expect(path(page)).toBe('/c');
    await step(page, -1);
    expect(path(page)).toBe('/start/a');
    await step(page, -1);
    expect(path(page)).toBe('/start');
    await page.close();
  }, 30_000);

  test('a link to the page being shown only closes the drawer', async () => {
    const page = await visit('push');
    await follow(page, 'drawer', '#to-start-a');
    expect(path(page)).toBe('/start/a');
    await step(page, -1);
    expect(path(page)).toBe('/start');
    await page.close();
  }, 30_000);

  test('a link to a place on the page is not undone', async () => {
    const page = await visit('push');
    await follow(page, 'drawer', '#to-foot');
    expect(path(page)).toBe('/start/a#foot');
    await step(page, -1);
    expect(path(page)).toBe('/start/a');
    await step(page, -1);
    expect(path(page)).toBe('/start');
    await page.close();
  }, 30_000);

  test('the current item follows the address, whoever moves it', async () => {
    const page = await visit('push');
    const current = () => page.evaluate(() => [...document.querySelectorAll('a[aria-current=page]')].map(link => link.getAttribute('href')));
    expect(await current()).toEqual(['/start/a']);
    await call(page, 'move', '/b');
    expect(await current()).toEqual(['/b']);
    await step(page, -1);
    expect(await current()).toEqual(['/start/a']);
    await page.close();
  }, 30_000);

  test('a side bar keeps its surface, a spacer takes a size per screen, and a button covers its card', async () => {
    const page = await visit('push');
    const seen = await page.evaluate(() => {
      const stack = document.querySelector('ir-stack') as HTMLElement;
      return {
        surface: stack.style.getPropertyValue('--color-surface'),
        kept: stack.style.getPropertyValue('--ir-page-surface'),
        stays: stack.classList.contains('ir:ir-stays'),
        spacer: document.querySelector('ir-spacer')?.className,
        button: document.querySelector('ir-button button')?.className,
      };
    });
    expect([seen.surface, seen.kept, seen.stays]).toEqual(['var(--inverse-panel)', 'var(--ir-kept-surface)', true]);
    expect(seen.spacer).toContain('ir-box-8 ir:lg:ir-box-0');
    expect(seen.button).toContain('ir:ir-cover');
    expect(seen.button).not.toContain('ir:relative');
    await page.close();
  }, 30_000);

  test('a link in a menu closes the menu', async () => {
    const page = await visit('push');
    await call(page, 'menu');
    await page.click('#to-d');
    await rest(page);
    expect(path(page)).toBe('/d');
    expect(await page.evaluate(() => document.getElementById('menu')?.matches(':popover-open'))).toBe(false);
    expect(errors).toEqual([]);
    await page.close();
  }, 30_000);
});
