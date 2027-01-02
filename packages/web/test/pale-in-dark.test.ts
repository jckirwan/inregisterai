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
const AREAS = ['action', 'scrim', 'solid', 'success-solid', 'warning-solid', 'danger-solid', 'info-solid', 'secondary-solid', 'inverse', 'fill data-1', 'faint with its words'];

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'pale-in-dark-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'pale-in-dark-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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

describe('a pale box inside a dark area', () => {
  test.each(['a', 'b', 'c'])('brand %s: in every dark area each part keeps the colours it has on the page', async brand => {
    for (const area of AREAS) expect({ area, found: await different(brand, area) }).toEqual({ area, found: [] });
  }, 60_000);
});
