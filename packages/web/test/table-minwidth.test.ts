import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The least width of a table's rows, `minwidth` (issue 375), measured in Chromium on a phone and on a desk. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

setDefaultTimeout(30_000);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'table-minwidth-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'shell-parts-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      const way = url.searchParams.get('dir') ?? 'ltr';
      return new Response(`<!doctype html><html lang="en" dir="${way}" data-brand="a"><head><meta charset="utf-8"><title>Table</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body style="margin:0"><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(html: string, width = 390, way = 'ltr'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 600 }, reducedMotion: 'reduce' });
  await page.goto(`http://localhost:${server.port}/?dir=${way}`);
  await page.waitForSelector('body[data-ready]', { state: 'attached' });
  await page.evaluate(async body => {
    document.body.insertAdjacentHTML('afterbegin', body);
    await new Promise(done => setTimeout(done, 150));
  }, html);
  return page;
}

const NAME = 'Alexandra Featherstonehaugh';
const cell = (words: string) => `<ir-text text="${words}" data-ir-slot="cells"></ir-text>`;
const table = (settings: string, rows = 1, first = NAME): string =>
  `<ir-table id="t" caption="People" ${settings}>${['Name', 'Team', 'State'].map(head => `<ir-text text="${head}" data-ir-slot="headers"></ir-text>`).join('')}${(cell(first) + cell('Planning and support') + cell('Waiting for a reply')).repeat(rows)}</ir-table>`;

/** How wide the box, the table and the page are, and how tall the first row is. */
const sizes = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector<HTMLElement>('#t [role="region"]')!;
    return {
      box: box.clientWidth,
      inside: box.scrollWidth,
      table: box.querySelector('table')!.offsetWidth,
      page: document.documentElement.scrollWidth,
      row: box.querySelector<HTMLElement>('tbody tr')!.offsetHeight,
      columns: [...box.querySelectorAll<HTMLElement>('thead th')].map(head => head.offsetWidth),
    };
  });

/** The least width the brand's narrow frame stands for, in pixels. */
const NARROW = 640;

describe("the least width of a table's rows", () => {
  test('keeps the columns on a phone, so the table scrolls in its box and the page does not', async () => {
    const squeezed = await open(table(''));
    const before = await sizes(squeezed);
    expect(before.inside).toBeLessThanOrEqual(before.box);
    await squeezed.close();
    const page = await open(table('minwidth="narrow"'));
    const after = await sizes(page);
    expect(after.table).toBe(NARROW);
    expect(after.inside).toBeGreaterThanOrEqual(NARROW);
    expect(after.box).toBeLessThanOrEqual(390);
    expect(after.page).toBeLessThanOrEqual(390);
    expect(after.row).toBeLessThan(before.row);
    await page.close();
  });

  test('changes nothing where there is room', async () => {
    const plain = await open(table(''), 1280);
    const before = await sizes(plain);
    await plain.close();
    const page = await open(table('minwidth="narrow"'), 1280);
    expect(await sizes(page)).toEqual(before);
    expect(before.inside).toBe(before.box);
    await page.close();
  });

  test('works with fit, rest and a step in widths', async () => {
    const page = await open(table('minwidth="narrow" widths="narrow fit rest"'));
    const got = await sizes(page);
    expect(got.table).toBe(NARROW);
    expect(got.page).toBeLessThanOrEqual(390);
    const step = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#t col')!).width));
    expect(Math.abs(got.columns[0]! - step)).toBeLessThanOrEqual(1);
    await page.close();
  });

  test('holds in the grid look, with and without widths', async () => {
    for (const widths of ['', 'widths="narrow regular regular"']) {
      const page = await open(table(`look="grid" minwidth="narrow" ${widths}`));
      const got = await sizes(page);
      expect(got.table).toBeGreaterThanOrEqual(NARROW);
      expect(got.inside).toBeGreaterThan(got.box);
      expect(got.page).toBeLessThanOrEqual(390);
      await page.close();
    }
  });

  for (const width of [390, 1280]) {
    test(`shows the full words of a cut cell in view and moves nothing, at ${width}`, async () => {
      const page = await open(table('minwidth="narrow" widths="narrow rest rest" cut="1"', 3, `${NAME} of the long name that does not fit`), width);
      const places = () => page.$$eval('th, td', all => all.map(one => `${Math.round(one.getBoundingClientRect().x)} ${Math.round(one.getBoundingClientRect().y)} ${one.clientWidth}`));
      const before = await places();
      await page.hover('#t tbody td');
      await page.waitForSelector('[data-ir-words-note]:popover-open, [data-ir-words-note]:not([hidden])', { state: 'visible' });
      await page.waitForTimeout(100);
      const note = await page.$eval('[data-ir-words-note]', one => ({ left: one.getBoundingClientRect().left, right: one.getBoundingClientRect().right }));
      expect(note.left).toBeGreaterThanOrEqual(0);
      expect(note.right).toBeLessThanOrEqual(width);
      expect(await places()).toEqual(before);
      await page.close();
    });
  }

  test('keeps a sticky head at the top of the box as the rows pass under it', async () => {
    const page = await open(table('minwidth="narrow" stickyheads="true"', 30));
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#t [role="region"]')!).overflowY === 'auto');
    const gap = await page.evaluate(async () => {
      const box = document.querySelector<HTMLElement>('#t [role="region"]')!;
      box.scrollTop = 200;
      await new Promise(done => requestAnimationFrame(done));
      return box.querySelector('th')!.getBoundingClientRect().top - box.getBoundingClientRect().top;
    });
    expect(Math.abs(gap)).toBeLessThanOrEqual(1);
    expect((await sizes(page)).page).toBeLessThanOrEqual(390);
    await page.close();
  });

  for (const [way, key] of [['ltr', 'ArrowRight'], ['rtl', 'ArrowLeft']] as const) {
    test(`is a named region the keyboard reaches and scrolls, ${way}`, async () => {
      const page = await open(table('minwidth="narrow"'), 390, way);
      const start = await page.$eval('#t th', one => ({ left: Math.round(one.getBoundingClientRect().left), right: Math.round(one.getBoundingClientRect().right) }));
      // The first column is at the start of the reading direction.
      if (way === 'rtl') expect(start.right).toBe(390);
      else expect(start.left).toBe(0);
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('region');
      expect(await page.evaluate(() => document.getElementById(document.activeElement!.getAttribute('aria-labelledby')!)?.textContent)).toBe('People');
      await page.keyboard.press(key);
      await page.waitForFunction(() => document.querySelector('#t [role="region"]')!.scrollLeft !== 0);
      expect((await sizes(page)).page).toBeLessThanOrEqual(390);
      await page.close();
    });
  }
});
