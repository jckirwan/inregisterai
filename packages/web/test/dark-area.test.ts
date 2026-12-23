import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const BRANDS = ['a', 'b', 'c'];
const AREAS = ['page', 'panel', 'bandinverse', 'bandstrong', 'filled'];
/** A filled button is its fill. A second button has an edge only as far as the brand draws one. */
const FILLED = ['unset', 'primary', 'danger', 'success', 'warning'];
const STATES = ['rest', 'hover', 'press'] as const;

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'dark-area-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'dark-area-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  // A light fill under a pointer, as a site may ask of a toggle button (0083), as strong as the check lets each brand have it.
  for (const [brand, tint] of [['a', '4%'], ['b', '2%'], ['c', '4%']] as const) Object.assign(definition.brands[brand] ?? {}, { '--toggle-hover-tint': tint });
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response(`<!doctype html><html lang="en" data-brand="${url.searchParams.get('brand')}"><head><meta charset="utf-8"><title>Dark areas</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>body{background:var(--color-surface)}*{transition:none!important;animation:none!important}ir-button{display:inline-block!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 30_000);

/** Of every button, the contrast of its words on its fill, and of its fill or edge against what is behind it. */
function measure(page: Page): Promise<{ words: number; edge: number; lined: boolean; ringed: boolean; fill: string }[]> {
  return page.$$eval('ir-button button', all => all.map(button => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    /** `colour` painted over `under`, as the screen would, whatever way the colour is written. */
    const over = (colour: string, under: number[]): number[] => {
      context.fillStyle = `rgb(${under.join(' ')})`;
      context.fillRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const light = (rgb: number[]): number => {
      const [r, g, b] = rgb.map(value => value / 255).map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (one: number[], two: number[]): number => (Math.max(light(one), light(two)) + 0.05) / (Math.min(light(one), light(two)) + 0.05);
    const behindAll: string[] = [];
    for (let element = button.parentElement; element !== null; element = element.parentElement) behindAll.unshift(getComputedStyle(element).backgroundColor);
    const behind = behindAll.reduce((under, colour) => over(colour, under), [255, 255, 255]);
    const style = getComputedStyle(button);
    const fill = over(style.backgroundColor, behind);
    const words = ratio(over(getComputedStyle(button.querySelector('span')!).color, fill), fill);
    const lined = parseFloat(style.borderTopWidth) > 0;
    const line = lined ? ratio(over(style.borderTopColor, behind), behind) : 1;
    const ring = style.outlineStyle === 'none' ? 1 : ratio(over(style.outlineColor, behind), behind);
    return { words, edge: Math.max(ratio(fill, behind), line, ring), lined, ringed: style.outlineStyle !== 'none', fill: fill.join(' ') };
  }));
}

/** Puts every button in a state at once, as the browser's own tools do: a real pointer over each waits for the page to be still. */
async function hold(page: Page, state: (typeof STATES)[number], selector = 'ir-button button'): Promise<void> {
  const tools = await page.context().newCDPSession(page);
  await tools.send('DOM.enable');
  await tools.send('CSS.enable');
  const { root } = await tools.send('DOM.getDocument', { depth: 0 });
  const { nodeIds } = await tools.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
  const forcedPseudoClasses = state === 'rest' ? [] : state === 'hover' ? ['hover'] : ['hover', 'active'];
  await Promise.all(nodeIds.map(nodeId => tools.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses })));
}

/** The colour drawn at each point of the page, read from a picture of all of it. */
async function pixels(page: Page, points: readonly (readonly [number, number])[]): Promise<number[][]> {
  const picture = (await page.screenshot({ fullPage: true, scale: 'css' })).toString('base64');
  return page.evaluate(
    async ([data, at]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      return at.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3));
    },
    [picture, points] as const,
  );
}

/** Every word, graphic and bar of the marks below its floor. */
async function faint(page: Page, brand: string): Promise<string[]> {
  const found = await page.$$eval('[data-words], [data-graphic], [data-bar]', marks => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const over = (colour: string, under: number[]): number[] => {
      context.fillStyle = `rgb(${under.join(' ')})`;
      context.fillRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    return (marks as HTMLElement[]).map(mark => {
      const [selector, property] = (mark.dataset['words'] ?? mark.dataset['graphic'] ?? mark.dataset['bar']!).split(' ') as [string, string | undefined];
      const element = mark.querySelector<HTMLElement>(selector);
      if (element === null) return { id: mark.id, missing: true, behind: [], colour: [], box: undefined, min: 0 };
      const under: string[] = [];
      for (let one: HTMLElement | null = element.parentElement; one !== null; one = one.parentElement) under.unshift(getComputedStyle(one).backgroundColor);
      const behind = under.reduce((below, colour) => over(colour, below), [255, 255, 255]);
      const box = element.getBoundingClientRect();
      // Words and marks with a fill of their own are read on it.
      const fill = over(getComputedStyle(element).backgroundColor, behind);
      const on = property === 'background-color' ? behind : mark.dataset['words'] === undefined ? behind : fill;
      return {
        id: mark.id,
        missing: false,
        behind: on,
        colour: property === undefined ? [] : over(getComputedStyle(element).getPropertyValue(property), on),
        track: mark.id.endsWith('-busy') ? over(getComputedStyle(element).borderRightColor, on) : undefined,
        box: { x: box.x + window.scrollX, y: box.y + window.scrollY, width: box.width, height: box.height },
        min: mark.dataset['words'] === undefined ? 3 : 4.5,
      };
    });
  });
  // A bar's value a quarter of the way along, and its track three quarters along, read off a picture of the page.
  const points = found.flatMap(mark => (mark.colour.length === 0 && mark.box !== undefined ? [1, 3].map(quarter => [mark.box!.x + (mark.box!.width * quarter) / 4, mark.box!.y + 2] as const) : []));
  const seen = await pixels(page, points);
  let at = 0;
  return found.flatMap(mark => {
    const name = `${brand} ${mark.id.replace('-mark-', ' ')}`;
    if (mark.track !== undefined && !mark.id.startsWith('page-') && contrast(mark.colour, mark.track) < 3) return [`${name} head on its ring: ${contrast(mark.colour, mark.track).toFixed(2)}`];
    if (mark.missing || mark.box === undefined) return [`${name}: not drawn`];
    const pairs: [string, number][] = [];
    if (mark.colour.length > 0) pairs.push(['', contrast(mark.colour, mark.behind)]);
    else {
      const [value, track] = [seen[at++]!, seen[at++]!];
      pairs.push([' value on the fill', contrast(value, mark.behind)]);
      // The page's own track is the brand's line colour, which no floor holds. A dark area names a track of its own.
      if (!mark.id.startsWith('page-')) pairs.push([' value on its track', contrast(value, track)]);
    }
    return pairs.filter(([, ratio]) => ratio < mark.min).map(([what, ratio]) => `${name}${what}: ${ratio.toFixed(2)}`);
  });
}

function contrast(one: readonly number[], two: readonly number[]): number {
  const light = (rgb: readonly number[]): number => {
    const [r, g, b] = rgb.map(value => value / 255).map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  return (Math.max(light(one), light(two)) + 0.05) / (Math.min(light(one), light(two)) + 0.05);
}

/** Every toggle button's words and symbol below their floor, on the button as it is drawn now. */
async function faintToggles(page: Page, ids: readonly string[]): Promise<{ id: string; words: number; symbol: number; filled: boolean }[]> {
  return page.evaluate(wanted => wanted.map(id => {
    const button = document.querySelector<HTMLElement>(`#${id} button`)!;
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const over = (colour: string, under: number[]): number[] => {
      context.fillStyle = `rgb(${under.join(' ')})`;
      context.fillRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const light = (rgb: number[]): number => {
      const [r, g, b] = rgb.map(value => value / 255).map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (one: number[], two: number[]): number => (Math.max(light(one), light(two)) + 0.05) / (Math.min(light(one), light(two)) + 0.05);
    const under: string[] = [];
    for (let element = button.parentElement; element !== null; element = element.parentElement) under.unshift(getComputedStyle(element).backgroundColor);
    const style = getComputedStyle(button);
    let fill = over(style.backgroundColor, under.reduce((below, colour) => over(colour, below), [255, 255, 255]));
    // The light fill under a pointer is a picture of one colour, laid over the fill.
    const tint = /linear-gradient\((.*?) 0(?:px|%)/.exec(style.backgroundImage)?.[1];
    if (tint !== undefined) fill = over(tint, fill);
    const icon = button.querySelector<HTMLElement>('[data-ir-icon]');
    const word = [...button.querySelectorAll<HTMLElement>(':scope > span:not([data-ir-icon])')].find(one => getComputedStyle(one).position !== 'absolute');
    return {
      id,
      words: word === undefined ? 21 : ratio(over(getComputedStyle(word).color, fill), fill),
      symbol: icon === null ? 21 : ratio(over(getComputedStyle(icon).color, fill), fill),
      filled: tint !== undefined,
    };
  }), ids);
}

/** Every pair below its floor in one brand. */
async function unreadable(brand: string): Promise<string[]> {
  const page = await browser.newPage();
  page.on('pageerror', error => console.log(error.message));
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForSelector('body[data-ready]');
  const ids = await page.$$eval('ir-button', all => all.map(one => one.id));
  const failed: string[] = await faint(page, brand);
  const fills: Record<string, string> = {};
  for (const state of STATES) {
    await hold(page, state);
    const seen = await measure(page);
    expect(seen.length).toBe(ids.length);
    fills[state] = seen.map(one => one.fill).join();
    ids.forEach((id, index) => {
      const [area, emphasis] = id.split('-') as [string, string];
      const { words, edge, lined, ringed } = seen[index]!;
      const name = `${brand} ${area} ${id.slice(area.length + 1)} ${state}`;
      if (area === 'page' && ringed) failed.push(`${name}: a ring on the page`);
      if (words < 4.5) failed.push(`${name}: words ${words.toFixed(2)}`);
      if ((FILLED.includes(emphasis) || (emphasis === 'secondary' && lined)) && edge < 3) failed.push(`${name}: edge ${edge.toFixed(2)}`);
    });
  }
  const toggles = await page.$$eval('ir-toggle-button', all => all.map(one => one.id));
  expect(toggles.length).toBeGreaterThan(90);
  for (const state of ['rest', 'hover'] as const) {
    await hold(page, state, 'ir-toggle-button button');
    const seen = await faintToggles(page, toggles);
    // The fill under a pointer was really drawn.
    expect(seen.every(one => one.filled === (state === 'hover'))).toBe(true);
    for (const { id, words, symbol } of seen) {
      const name = `${brand} ${id.replaceAll('-', ' ')} ${state}`;
      if (words < 4.5) failed.push(`${name}: words ${words.toFixed(2)}`);
      if (symbol < 3) failed.push(`${name}: symbol ${symbol.toFixed(2)}`);
    }
  }
  // The states were really held: every sample brand fills some button differently under a pointer.
  expect(fills['hover']).not.toBe(fills['rest']);
  expect(new Set(ids.map(id => id.split('-')[0]))).toEqual(new Set(AREAS));
  await page.close();
  return failed;
}

describe('a button on the page, in an inverse panel, in a band and in a section filled with the action colour (#350, #340)', () => {
  test.each(BRANDS)('brand %s: every emphasis and tone is read at rest, under a pointer and pressed', async brand => {
    expect(await unreadable(brand)).toEqual([]);
  }, 60_000);
});
