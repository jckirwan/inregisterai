import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A pale box inside a dark area is a page again: what stands in it is drawn as the same box draws it on the page. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const AREAS = ['action', 'scrim', 'solid', 'success-solid', 'warning-solid', 'danger-solid', 'info-solid', 'secondary-solid', 'inverse', 'fill data-1', 'picked card', 'faint with its words'];

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'pale-in-dark-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'pale-in-dark-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  // A brand may fill the chosen row of a tree, and the sections of a stack of disclosures, in pale colours of its own.
  for (const tokens of Object.values(definition.brands)) Object.assign(tokens, { '--tree-selected-surface': 'var(--wash-pale)', '--disclosure-surface': 'var(--highlight-surface)', '--chosen-surface': 'var(--wash-action)', '--chosen-text': 'var(--wash-action-text)' });
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response(`<!doctype html><html lang="en" data-brand="${url.searchParams.get('brand')}"><head><meta charset="utf-8"><title>Pale in dark</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>body{background:var(--color-surface)}*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 30_000);

/** Every part drawn in another colour inside the area than on the page. */
async function different(brand: string, area: string): Promise<string[]> {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/?brand=${brand}&area=${encodeURIComponent(area)}`);
  await page.waitForSelector('body[data-ready]');
  expect((await page.getAttribute('body', 'data-areas'))?.split(',')).toEqual(AREAS);
  const found = await page.evaluate(() => {
    const READ = ['color', 'background-color', 'background-image', 'border-top-color', 'border-bottom-color', 'outline-color', 'outline-style', 'text-decoration-color', 'box-shadow'];
    return [...document.querySelectorAll<HTMLElement>('[data-on]')].flatMap(plain => {
      const name = plain.dataset['on'] as string;
      const [one, two] = [plain, document.querySelector(`[data-in="${name}"]`) as HTMLElement].map(holder => {
        const box = holder.firstElementChild as HTMLElement;
        return [box, ...box.querySelectorAll<HTMLElement>('*')];
      }) as [HTMLElement[], HTMLElement[]];
      if (one.length !== two.length) return [`${name}: ${one.length} parts and ${two.length}`];
      return one.flatMap((part, index) => {
        const [here, there] = [getComputedStyle(part), getComputedStyle(two[index] as HTMLElement)];
        // A part of its own stands on the area itself, so what goes round it is the area's.
        const read = plain.firstElementChild?.matches('ir-icon,ir-key,ir-button,ir-toggle-button') ? ['background-color', ...(part.matches('span,svg,kbd,button') ? ['color'] : [])] : READ;
        const drawn = (property: string): boolean => (property.startsWith('border') ? here.getPropertyValue(property.replace('color', 'width')) !== '0px' : property === 'outline-color' ? here.outlineStyle !== 'none' : property.startsWith('text-dec') ? here.textDecorationLine !== 'none' : true);
        return read.filter(property => drawn(property) && here.getPropertyValue(property) !== there.getPropertyValue(property)).map(property => `${name}: ${part.closest('[class*="ir-"]')?.localName} ${[...part.attributes].map(attribute => `${attribute.name}=${attribute.value}`).join(' ').slice(0, 90)} ${property} ${here.getPropertyValue(property)} and ${there.getPropertyValue(property)}`);
      });
    });
  });
  await page.close();
  return found;
}

/** Every word below 4.5 in the boxes that stand straight in the area or are areas themselves, with what it stands on. */
async function unreadable(brand: string, area: string): Promise<string[]> {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/?brand=${brand}&area=${encodeURIComponent(area)}`);
  await page.waitForSelector('body[data-ready]');
  const found = await page.evaluate(() => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const over = (colour: string, under: number[]): number[] => {
      for (const one of [`rgb(${under.join(' ')})`, colour]) Object.assign(context, { fillStyle: one }).fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const light = (rgb: number[]): number => rgb.map(value => value / 255).map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index]!, 0);
    return [...document.querySelectorAll('ir-disclosure, ir-data-tree')].flatMap(atom => {
      const words = document.createTreeWalker(atom, NodeFilter.SHOW_TEXT);
      const low: string[] = [];
      while (words.nextNode()) {
        const element = words.currentNode.parentElement!;
        if (words.currentNode.textContent?.trim() === '' || element.getClientRects().length === 0) continue;
        const above: Element[] = [];
        for (let one: Element | null = element; one !== null; one = one.parentElement) above.unshift(one);
        const behind = above.reduce((under, one) => over(getComputedStyle(one).backgroundColor, under), [255, 255, 255]);
        const [one, two] = [light(over(getComputedStyle(element).color, behind)), light(behind)];
        const ratio = (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
        if (ratio < 4.5) low.push(`${atom.localName} ${atom.getAttribute('look') ?? ''} ${(atom.closest('[data-in],[data-on]') as HTMLElement).dataset['in'] ?? 'page'}: ${ratio.toFixed(2)}`);
      }
      return low;
    });
  });
  await page.close();
  return [...new Set(found)];
}

test.each(['a', 'b', 'c'])('brand %s: an open disclosure and a chosen row of a tree are read in a dark area', async brand => {
  for (const area of ['action', 'danger-solid', 'inverse', 'picked card']) expect({ area, found: await unreadable(brand, area) }).toEqual({ area, found: [] });
}, 60_000);

describe('a pale box inside a dark area', () => {
  test.each(['a', 'b', 'c'])('brand %s: in every dark area each part keeps the colours it has on the page', async brand => {
    for (const area of AREAS) expect({ area, found: await different(brand, area) }).toEqual({ area, found: [] });
  }, 60_000);
});
