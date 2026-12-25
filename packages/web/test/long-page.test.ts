import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { chromium } from '../../../tools/browser/playwright.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
let out: string;
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-long-page-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'long-page-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const css = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const brands = brandStylesheet(definition);
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (pathname === '/app.css') return new Response(`${css}\n${brands}`, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><link rel="stylesheet" href="/app.css"></head><body data-brand="a"><div id="page"></div><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(at = '/'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`http://localhost:${server.port}${at}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  return page;
}
const whole = (page: Page) => page.waitForFunction(() => document.querySelector('#page [data-ir-drawing], #page[data-ir-drawing]') === null);
/** A table whose heads stay learns whether it fits a frame after it is drawn, so a page is compared once those frames have passed. */
const settled = (page: Page) =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame += 1) await new Promise(done => requestAnimationFrame(done));
  });
/** What the page holds, with ids made up as it is drawn left out. */
const drawn = (page: Page) => page.evaluate(() => (Reflect.get(window, 'shape') as () => string)());

describe('a long page is drawn in steps (0121)', () => {
  test('its first screen comes first, and it ends as the page drawn whole', async () => {
    const page = await open();
    const first = await page.evaluate(() => (Reflect.get(window, 'draw') as (steps: boolean) => { blocks: number; height: number; drawing: boolean })(true));
    expect(first.drawing).toBe(true);
    // More than the screen is there at once, so nothing on it is seen to arrive.
    expect(first.height).toBeGreaterThan(900);
    await whole(page);
    await settled(page);
    const stepped = await drawn(page);
    const all = await page.evaluate(() => (Reflect.get(window, 'draw') as (steps: boolean) => { blocks: number; drawing: boolean })(false));
    expect(all.drawing).toBe(false);
    expect(first.blocks).toBeLessThan(all.blocks / 3);
    await settled(page);
    expect(stepped).toBe(await drawn(page));
    await page.close();
  });

  test('is drawn whole when it is opened at a place on it', async () => {
    const page = await open('/#further');
    expect(await page.evaluate(() => (Reflect.get(window, 'draw') as (steps: boolean) => { drawing: boolean })(true).drawing)).toBe(false);
    await page.close();
  });

  test('another page drawn meanwhile is not added to', async () => {
    const page = await open();
    const after = await page.evaluate(async () => {
      (Reflect.get(window, 'draw') as (steps: boolean) => unknown)(true);
      (Reflect.get(window, 'other') as () => void)();
      const shape = Reflect.get(window, 'shape') as () => string;
      const before = shape();
      await new Promise(done => setTimeout(done, 600));
      return { same: before === shape(), drawing: document.querySelector('#page')!.hasAttribute('data-ir-drawing') };
    });
    expect(after).toEqual({ same: true, drawing: false });
    await page.close();
  });
});

describe('back to top (0122)', () => {
  test('shows once down the page, and takes the keyboard\'s place up with it', async () => {
    const page = await open();
    await page.evaluate(() => (Reflect.get(window, 'draw') as (steps: boolean) => unknown)(false));
    const arrow = page.getByRole('button', { name: 'Back to top' });
    expect(await arrow.count()).toBe(0);
    // Nor is the box of the bar it sits in, over what is at the top of the page.
    expect(await page.locator('ir-bar[hug]').isVisible()).toBe(false);
    await page.evaluate(() => window.scrollTo(0, 2000));
    await arrow.waitFor({ state: 'visible' });
    expect(await page.locator('ir-bar[hug]').evaluate(bar => getComputedStyle(bar).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    await arrow.press('Enter');
    await page.waitForFunction(() => window.scrollY === 0);
    expect(await arrow.count()).toBe(0);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('page');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('ir-skip-link') !== null)).toBe(true);
    await page.close();
  });
});
