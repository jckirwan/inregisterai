import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { FILLED_SETTINGS } from './dark-area-settings.ts';

/** The wash of the action colour (issue 340, record 0090), measured in Chromium in each sample brand. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const BRANDS = ['a', 'b', 'c'];

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'filled-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'filled-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response(`<!doctype html><html lang="en" data-brand="${url.searchParams.get('brand')}"><head><meta charset="utf-8"><title>Looks</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>body{background:var(--color-surface)}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(brand: string): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

const style = (page: Page, selector: string, property: string): Promise<string> => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);

function contrast(one: string, two: string): number {
  const light = (colour: string): number => {
    const [r, g, b] = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(value => Number(value) / 255).map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  return (Math.max(light(one), light(two)) + 0.05) / (Math.min(light(one), light(two)) + 0.05);
}

describe('a section filled with the action colour', () => {
  for (const brand of BRANDS) {
    test(`brand ${brand}: every word in it reads on the fill (4.5)`, async () => {
      const page = await open(brand);
      const fill = await style(page, '#filled', 'background-color');
      for (const selector of ['#filled h2', '#filled p', '#filled a']) {
        expect(contrast(await style(page, selector, 'color'), fill), selector).toBeGreaterThanOrEqual(4.5);
      }
      // The main button stands out from the fill and its own words read on it.
      const button = await style(page, '#filled button', 'background-color');
      expect(contrast(button, fill)).toBeGreaterThanOrEqual(3);
      expect(contrast(await style(page, '#filled button span', 'color'), button)).toBeGreaterThanOrEqual(4.5);
      // Paper drops backgrounds, which would leave light words on white.
      expect(await style(page, '#filled', 'print-color-adjust')).toBe('exact');
      await page.close();
    });
  }

  test('a fill taken away takes its colours with it, and one given later brings them', async () => {
    const page = await open('b');
    const swapped = (): Promise<Record<string, string>> => page.$eval('#filled', (element, names) => Object.fromEntries(names.map(name => [name, getComputedStyle(element).getPropertyValue(name)])), [...Object.keys(FILLED_SETTINGS), '--ir-area-fill', '--ir-area-words']);
    const given = await swapped();
    expect(given['--color-text']).toBe(given['--ir-area-words'] as string);
    expect(given['--color-surface']).toBe(given['--ir-area-fill'] as string);
    // Its class says them, so there is no style on the stack for a page's own rules on security to refuse (#530).
    expect(await page.$eval('#filled', element => element.getAttribute('style'))).toBeNull();
    await page.$eval('#filled', element => element.removeAttribute('wash'));
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#filled') as Element).getPropertyValue('--ir-area-ring') === '');
    const plain = await swapped();
    expect(plain['--color-text']).not.toBe(given['--color-text'] as string);
    expect(plain['--ir-area-words']).toBe('');
    await page.$eval('#filled', element => element.setAttribute('wash', 'action'));
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#filled') as Element).getPropertyValue('--ir-area-ring') !== '');
    expect(await swapped()).toEqual(given);
    await page.close();
  });
});

describe('words over a picture, on a scrim', () => {
  for (const brand of BRANDS) {
    test(`brand ${brand}: the words, the muted words, the link and the icon take the scrim's words colour`, async () => {
      const page = await open(brand);
      const words = await style(page, '#scrim', 'color');
      for (const selector of ['#scrim h2', '#scrim p', '#scrim a', '#scrim svg']) expect(await style(page, selector, 'color'), selector).toBe(words);
      // The layer is see-through, covers the whole picture, holds its words at the bottom, and prints.
      const fill = await style(page, '#scrim', 'background-color');
      expect(fill).toContain('0.65');
      const box = (selector: string): Promise<{ top: number; bottom: number; width: number }> => page.$eval(selector, element => element.getBoundingClientRect().toJSON());
      const [picture, scrim, inner] = [await box('#picture'), await box('#scrim'), await box('#scrim > ir-stack')];
      expect([scrim.top, scrim.bottom, scrim.width]).toEqual([picture.top, picture.bottom, picture.width]);
      expect(inner.bottom).toBeGreaterThan(picture.bottom - 40);
      expect(await style(page, '#scrim', 'print-color-adjust')).toBe('exact');
      await page.close();
    });
  }
});

describe('a label filled with the action colour', () => {
  test('its words read on the fill', async () => {
    const page = await open('b');
    for (const [box, inner] of [['#badge > *', '#badge > *'], ['#tag > *', '#tag > *'], ['#toggle button', '#toggle button span']] as const) {
      const fill = await style(page, box, 'background-color');
      expect(fill, box).toBe(await style(page, '#filled', 'background-color'));
      expect(contrast(await style(page, inner, 'color'), fill), box).toBeGreaterThanOrEqual(4.5);
    }
    await page.close();
  });
});

