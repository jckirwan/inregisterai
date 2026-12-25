import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** What a card shows of its own edge, and what a label resting on a field's edge paints over a card (#375), in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const CARD = 'rgb(255, 221, 0)';

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'card-looks-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'looks-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  // A card with no edge of its own and another colour than the page.
  Object.assign(definition.brands['a']!, { '--card-border-width': '0px', '--color-raised': CARD });
  const clear = structuredClone(definition);
  Object.assign(clear.brands['a']!, { '--field-surface': 'transparent' });
  const sheets: Record<string, string> = { '/filled.css': brandStylesheet(definition), '/clear.css': brandStylesheet(clear), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Looks</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${url.searchParams.get('field')}.css"><style>body{background:var(--color-surface)}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(field: 'filled' | 'clear'): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/?field=${field}`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

/** The colour drawn at a label's start, inside its room beside the words, some pixels above or below the field's edge. */
async function drawnAt(page: Page, block: string, offset: number): Promise<string> {
  const box = (await page.locator(`${block} label`).boundingBox())!;
  const shot = await page.screenshot({ clip: { x: box.x + 1, y: box.y + box.height / 2 + offset, width: 1, height: 1 } });
  return page.evaluate(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas').getContext('2d')!;
    canvas.drawImage(image, 0, 0);
    const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  }, `data:image/png;base64,${shot.toString('base64')}`);
}

describe('a card', () => {
  test('dashed, it draws its line where the brand gives a card no edge', async () => {
    const page = await open('filled');
    expect(await page.$eval('#dashed', element => [getComputedStyle(element).borderTopStyle, getComputedStyle(element).borderTopWidth])).toEqual(['dashed', '1px']);
    await page.close();
  });

  for (const block of ['#field', '#chooser']) {
    test(`a label on the edge of ${block} paints no patch of the page over it`, async () => {
      const page = await open('filled');
      // Above the edge the card shows; below it, the field's own surface.
      expect(await drawnAt(page, block, -4)).toBe(CARD);
      expect(await drawnAt(page, block, 4)).toBe('rgb(255, 255, 255)');
      await page.close();
    });

    test(`over a see-through ${block} the card shows on both sides`, async () => {
      const page = await open('clear');
      expect(await drawnAt(page, block, -4)).toBe(CARD);
      expect(await drawnAt(page, block, 4)).toBe(CARD);
      await page.close();
    });
  }
});
