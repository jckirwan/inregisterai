/** Newer app state and the visitor in a real browser (0060, 0124): a page brought back from the back cache, and a reload. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { LIVE } from './dom/live-visitor-def.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-live-visitor-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;

beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'live-visitor-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      const who = /who=(\w+)/.exec(request.headers.get('cookie') ?? '')?.[1];
      if (path === '/away') return new Response('<!doctype html><title>Away</title>', { headers: { 'content-type': 'text/html' } });
      if (path === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (path === '/session') return Response.json(who === undefined || who === 'out' ? { signedIn: false } : { signedIn: true, subject: who }, { headers: { 'cache-control': 'no-store' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Live</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-features=BackForwardCache'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
}, 60_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const address = (): string => `http://localhost:${server.port}`;
const signIn = (context: BrowserContext, who: string): Promise<void> => context.addCookies([{ name: 'who', value: who, url: address() }]);
const signedIn = (page: Page): Promise<unknown> => page.waitForFunction(() => document.body.textContent?.startsWith('signed-in') === true, undefined, { timeout: 10_000 });
/** Everything the browser holds for this page: what is stored, what the state is, and what it has been. */
const everything = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const held = Reflect.get(window, 'test') as { layer: { state: { get(): unknown } } };
    return JSON.stringify([{ ...localStorage }, { ...sessionStorage }, held.layer.state.get(), document.body.textContent]);
  });
const give = (page: Page, name: string): Promise<void> => {
  const next = LIVE[name]!();
  return page.evaluate(([contract, plan]) => (Reflect.get(window, 'test') as { layer: { setContract(c: unknown, p: unknown): void } }).layer.setContract(contract, plan), [next.contract, next.plan] as const);
};
const save = (page: Page, action: string): Promise<unknown> => page.evaluate(action => (Reflect.get(window, 'test') as { layer: { run(r: unknown): Promise<unknown> } }).layer.run({ action, args: { name: 'mine' } }), action);

describe('newer app state and a visitor who leaves', () => {
  for (const name of Object.keys(LIVE)) {
    test(name, async () => {
      const context = await browser.newContext();
      await signIn(context, 'ana');
      const page = await context.newPage();
      await page.goto(`${address()}/app`);
      await signedIn(page);
      await give(page, name);
      // Which slices are a visitor's stays as the site was built.
      expect(await page.evaluate(() => (Reflect.get(window, 'test') as { layer: { visitor: { writes(paths: string[]): boolean } } }).layer.visitor.writes(['note.name', 'holder.name', 'wish.name']))).toBe(false);
      await save(page, 'account.save');
      await save(page, 'wish.save');
      expect(await everything(page)).toContain('mine');
      // Loaded again, with the build alone: the visitor leaves before any app state arrives.
      await page.reload();
      await signedIn(page);

      // Away, someone else signs in, and Back brings the page from the cache.
      await page.goto(`${address()}/away`);
      await signIn(context, 'ben');
      await page.evaluate(() => history.back());
      await page.waitForURL(`${address()}/app`, { waitUntil: 'commit' });
      await signedIn(page);
      await page.waitForFunction(() => !JSON.stringify({ ...localStorage }).includes('mine'), undefined, { timeout: 10_000 });
      expect(await page.evaluate(() => (Reflect.get(window, 'test') as { shows: boolean[] }).shows.at(-1))).toBe(true);
      expect(await everything(page)).not.toContain('mine');

      // Loaded again, before and after the app state arrives.
      await page.reload();
      await signedIn(page);
      expect(await everything(page)).not.toContain('mine');
      await give(page, name);
      expect(await everything(page)).not.toContain('mine');
      expect(await page.evaluate(() => (Reflect.get(window, 'test') as { seen: string[] }).seen.join())).not.toContain('mine');
      await context.close();
    }, 60_000);
  }
});
