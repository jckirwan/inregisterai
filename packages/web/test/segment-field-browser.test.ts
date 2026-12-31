import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The field of parts and the grid of days (0179), with a real keyboard and layout in Chromium, in each sample brand. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const BRANDS = ['a', 'b', 'c'];

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'segments-'));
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
      return new Response(`<!doctype html><html lang="en" data-brand="${url.searchParams.get('brand')}"><head><meta charset="utf-8"><title>Parts</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>body{background:var(--color-surface);margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const style = (page: Page, selector: string, property: string): Promise<string> => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);

async function open(html: string, brand = 'a', width = 1280): Promise<Page> {
  // axe opens a page of its own beside this one, which it can only do from a context.
  const page = await (await browser.newContext({ viewport: { width, height: 800 } })).newPage();
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForFunction(() => document.body.dataset.ready !== undefined);
  await page.evaluate(drawn => (window as unknown as { draw: (html: string) => void }).draw(drawn), html);
  return page;
}

const field = (more = ''): string => `<form><ir-field-label for="arrive" text="Arrive"></ir-field-label><ir-segment-field field="arrive" name="arrive" emptylabel="Empty" ${more}></ir-segment-field></form>`;
const sent = (page: Page): Promise<string> => page.$eval('ir-segment-field input', input => (input as HTMLInputElement).value);
const focused = (page: Page): Promise<string> => page.evaluate(() => (document.activeElement as HTMLElement).getAttribute('aria-label') ?? document.activeElement?.localName ?? '');

describe('the field of parts in a browser', () => {
  test('a press on the label goes to the first part, typed figures fill the value, and Tab moves part by part', async () => {
    const page = await open(field());
    await page.click('label[for="arrive"]');
    expect(await focused(page)).toBe('month');
    await page.keyboard.type('12072026');
    expect(await sent(page)).toBe('2026-12-07');
    await page.keyboard.press('Shift+Tab');
    expect(await focused(page)).toBe('day');
    await page.close();
  }, 30_000);

  test('words put in by a phone keyboard fill the parts, and nothing else is left in them', async () => {
    const page = await open(field());
    await page.click('[data-ir-seg="month"]');
    await page.keyboard.insertText('3');
    await page.keyboard.insertText('9');
    await page.keyboard.insertText('x');
    expect(await page.$$eval('[data-ir-seg]', parts => parts.map(part => part.textContent))).toEqual(['03', '09', '----']);
    await page.close();
  }, 30_000);

  test('each part is a target of 24px, with a ring, inside the field, at 320px in every brand', async () => {
    for (const brand of BRANDS) {
      const page = await open(field('holds="date-time" seconds="true" range="true" startlabel="Start" endlabel="End"'), brand, 320);
      const parts = await page.$$eval('[data-ir-seg]', all => all.map(one => one.getBoundingClientRect()).map(({ width, height, right }) => ({ width, height, right })));
      expect(parts.length).toBeGreaterThanOrEqual(12);
      for (const part of parts) {
        expect(part.width).toBeGreaterThanOrEqual(24);
        expect(part.height).toBeGreaterThanOrEqual(24);
        expect(part.right).toBeLessThanOrEqual(320);
      }
      await page.focus('[data-ir-seg]');
      expect(await style(page, '[data-ir-seg]', 'outline-style')).toBe('solid');
      await page.close();
    }
  }, 60_000);

  test('passes axe, filled, empty, off and with a range, in every brand', async () => {
    for (const brand of BRANDS) {
      const page = await open(
        `${field('value="2026-12-07"')}<ir-field-label for="stay" text="Stay"></ir-field-label><ir-segment-field field="stay" name="from" endname="to" holds="time" range="true" startlabel="Start" endlabel="End" emptylabel="Empty"></ir-segment-field><ir-field-label for="off" text="Off"></ir-field-label><ir-segment-field field="off" name="off" emptylabel="Empty" disabled="true" reason="Closed"></ir-segment-field><ir-day-grid month="2026-12" weeknumbers="true" weekheading="Week" outside="true" weekends="true" pick="several"></ir-day-grid>`,
        brand,
      );
      const found = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze();
      expect(found.violations.map(one => `${brand} ${one.id}: ${one.nodes.map(node => node.target.join(' ')).join(', ')}`)).toEqual([]);
      await page.close();
    }
  }, 90_000);

  test('a required field left empty stops the form, says why in the browser\'s words and takes focus', async () => {
    const page = await open(field('required="true"'));
    const stopped = await page.evaluate(() => {
      const form = document.querySelector('form') as HTMLFormElement;
      let submitted = false;
      form.addEventListener('submit', event => {
        event.preventDefault();
        submitted = true;
      });
      form.requestSubmit();
      return !submitted;
    });
    expect(stopped).toBe(true);
    expect(await focused(page)).toBe('month');
    expect(await page.textContent('ir-segment-field [role=alert]')).not.toBe('');
    expect(await page.$eval('ir-segment-field [role=group]', group => group.getAttribute('aria-invalid'))).toBe('true');
    await page.close();
  }, 30_000);
});

describe('two months and week numbers in a browser', () => {
  test('fit at 320px, one under the other, with every day a target of 24px', async () => {
    for (const brand of BRANDS) {
      const page = await open('<ir-day-grid month="2026-12" months="2" weeknumbers="true" weekheading="Week" outside="true" weekends="true"></ir-day-grid>', brand, 320);
      const days = await page.$$eval('td[data-ir-day]', all => all.map(one => one.getBoundingClientRect()).map(({ width, height, right }) => ({ width, height, right })));
      for (const day of days) {
        expect(day.width).toBeGreaterThanOrEqual(24);
        expect(day.height).toBeGreaterThanOrEqual(24);
        expect(day.right).toBeLessThanOrEqual(320);
      }
      const tables = await page.$$eval('table', all => all.map(one => one.getBoundingClientRect().y));
      expect(tables[1]).toBeGreaterThan(tables[0] as number);
      await page.close();
    }
  }, 60_000);
});
