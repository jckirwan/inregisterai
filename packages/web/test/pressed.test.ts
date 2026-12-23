import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition, measureContrast } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/**
 * A pressed mark (issue 368, record 0083): a star and a thumbs-down, drawn by the atoms in Chromium, pressed and not, in a
 * light brand and a dark one, with and without a chosen fill of their own, and with forced colours.
 */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

/** What a site sets for the two looks, over a sample brand. */
const SITE = { '--tap-compact': '24px', '--toggle-hover-tint': '8%' };
const CHOSEN = { '--chosen-surface': '#101418', '--chosen-text': '#f7f7f5', '--chosen-line': '#101418' };
const BRANDS = { light: ['a', SITE], lightChosen: ['a', { ...SITE, ...CHOSEN }], dark: ['c', SITE], darkChosen: ['c', { ...SITE, '--chosen-surface': '#f7f7f5', '--chosen-text': '#101418', '--chosen-line': '#f7f7f5' }] } as const;

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'pressed-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'pressed-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(SOURCE, blockElementNames(definition), []);
  const sheets: Record<string, string> = { '/atoms.css': atoms };
  for (const [name, [brand, set]] of Object.entries(BRANDS)) {
    const site = structuredClone(definition);
    Object.assign(site.brands[brand] ?? {}, set);
    sheets[`/${name}.css`] = brandStylesheet(site);
  }
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const name = url.searchParams.get('brand') as keyof typeof BRANDS;
      if (!Object.hasOwn(BRANDS, name)) return new Response('', { status: 404 });
      return new Response(`<!doctype html><html lang="en" data-brand="${BRANDS[name][0]}"><head><meta charset="utf-8"><title>Pressed</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${name}.css"><style>*{transition:none!important}body{background:var(--color-surface)}p{margin:8px}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(brand: keyof typeof BRANDS, forced = false): Promise<Page> {
  const page = await browser.newPage({ forcedColors: forced ? 'active' : 'none' });
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

/** What one toggle draws. Colours are read as the browser resolves them. */
async function drawn(page: Page, id: string) {
  return page.$eval(`#${id} button`, button => {
    const icon = button.querySelector('[data-ir-icon]') as HTMLElement;
    const shape = icon.querySelector('path') as SVGPathElement;
    const style = getComputedStyle(button);
    const box = button.getBoundingClientRect();
    const symbol = icon.getBoundingClientRect();
    return {
      name: icon.getAttribute('data-ir-icon'),
      fill: style.backgroundColor,
      edge: style.borderTopColor,
      symbol: getComputedStyle(icon).color,
      filled: getComputedStyle(shape).fill !== 'none',
      hover: style.backgroundImage,
      box: [box.width, box.height],
      size: [symbol.width, symbol.height],
    };
  });
}

const CLEAR = 'rgba(0, 0, 0, 0)';
/** The colour of one brand setting, as the browser resolves it. */
const setting = (page: Page, name: string): Promise<string> =>
  page.evaluate(of => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = `var(${of})`;
    const seen = getComputedStyle(probe).color;
    probe.remove();
    return seen;
  }, name);

/** A mixed colour is read as `color(srgb r g b)`. */
const plain = (colour: string): string => colour.replace(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)/, (_, ...parts: string[]) => `rgb(${parts.slice(0, 3).map(part => Math.round(Number(part) * 255)).join(', ')})`);
const contrast = (symbol: string, behind: string): number => {
  const measured = measureContrast(plain(symbol), plain(behind));
  if (measured.kind !== 'ratio') throw new Error(`Cannot measure ${symbol} on ${behind}`);
  return measured.ratio;
};

for (const brand of Object.keys(BRANDS) as (keyof typeof BRANDS)[]) {
  describe(`a pressed mark in brand ${brand}`, () => {
    let page: Page;
    let surface: string;
    beforeAll(async () => {
      page = await open(brand);
      surface = await setting(page, '--color-surface');
    });
    afterAll(() => page?.close());

    test('a clear wash clears the pressed button too, so the filled symbol is seen (the reported fault)', async () => {
      const on = await drawn(page, 'plain-true');
      expect([on.fill, on.edge, on.filled]).toEqual([CLEAR, CLEAR, true]);
      expect(contrast(on.symbol, surface)).toBeGreaterThanOrEqual(3);
    });

    test('the star: a muted outline at rest, filled amber with nothing behind it when pressed', async () => {
      const [off, on] = [await drawn(page, 'star-false'), await drawn(page, 'star-true')];
      expect([off.name, off.filled, off.fill, off.edge]).toEqual(['star', false, CLEAR, CLEAR]);
      expect([on.name, on.filled, on.fill, on.edge]).toEqual(['star-filled', true, CLEAR, CLEAR]);
      expect(off.symbol).toBe(await setting(page, '--color-muted'));
      expect(on.symbol).toBe(await setting(page, '--data-3'));
      expect([off.box, on.box, off.size, on.size]).toEqual([[24, 24], [24, 24], [16, 16], [16, 16]]);
      for (const one of [off, on]) expect(contrast(one.symbol, surface)).toBeGreaterThanOrEqual(3);
    });

    test('the thumbs-down: a muted outline at rest, filled in the text colour on a soft square when pressed', async () => {
      const [off, on] = [await drawn(page, 'down-false'), await drawn(page, 'down-true')];
      expect([off.name, off.filled, off.fill, off.edge]).toEqual(['thumbs-down', false, CLEAR, CLEAR]);
      expect([on.name, on.filled, on.edge]).toEqual(['thumbs-down-filled', true, CLEAR]);
      expect(off.symbol).toBe(await setting(page, '--color-muted'));
      expect(on.symbol).toBe(await setting(page, '--color-text'));
      // The soft square is the brand's muted wash, never its chosen fill.
      expect(on.fill).not.toBe(CLEAR);
      expect(on.fill).not.toBe(await setting(page, '--chosen-surface'));
      expect([off.box, on.box, off.size, on.size]).toEqual([[24, 24], [24, 24], [14, 14], [14, 14]]);
      expect(contrast(on.symbol, on.fill)).toBeGreaterThanOrEqual(3);
    });

    test('each gets a light fill under a pointer, and not before', async () => {
      for (const id of ['star-false', 'star-true', 'down-false', 'down-true']) {
        await page.mouse.move(0, 0);
        const before = (await drawn(page, id)).hover;
        await page.hover(`#${id} button`);
        expect([id, before]).toEqual([id, 'none']);
        expect([id, (await drawn(page, id)).hover]).toEqual([id, expect.stringContaining('gradient')]);
      }
    });
  });
}

test('with forced colours, pressed is still told by the filled shape, in a square that is still seen', async () => {
  const page = await open('lightChosen', true);
  for (const name of ['star', 'down']) {
    const [off, on] = [await drawn(page, `${name}-false`), await drawn(page, `${name}-true`)];
    expect([off.filled, on.filled]).toEqual([false, true]);
    expect([on.box, on.size[0]]).toEqual([[24, 24], name === 'star' ? 16 : 14]);
    expect(on.symbol).not.toBe(on.fill);
  }
  await page.close();
});
