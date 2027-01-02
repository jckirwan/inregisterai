import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The chosen segment's words can be read on what is really behind them, its own fill or the sliding mark, light and dark. In Chromium. */

const ROOT = join(import.meta.dir, '..', '..', '..');
let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let plainSheet: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'segment-contrast-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  // A brand with words of its own for a chosen fill, which are no words for the surface.
  Object.assign(site.brands['a'] ?? {}, { '--chosen-surface': '#0B57A4', '--chosen-text': '#FFFFFF', '--chosen-line': '#0B57A4' });
  plainSheet = brandStylesheet(site);
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/plain.css': plainSheet };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const brands = url.searchParams.get('brands') === 'set' ? 'set' : 'plain';
      return new Response(`<!doctype html><html lang="en" dir="${url.searchParams.get('dir') ?? 'ltr'}"><head><meta charset="utf-8"><title>Fields</title><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${brands}.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function mount(page: Page, composition: unknown[], brands = 'plain', dir = 'ltr'): Promise<void> {
  await page.goto(`http://localhost:${server.port}/?brands=${brands}&dir=${dir}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition });
  await page.waitForSelector('[data-ir-atom]', { state: 'attached' });
}

async function open(composition: unknown[], { brands = 'plain', width = 800, dir = 'ltr' } = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 600 } });
  await mount(page, composition, brands, dir);
  return page;
}

const style = (page: Page, selector: string, property: string) => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);
const one = (use: string, props: Record<string, unknown> = {}, more: Record<string, unknown> = {}) => ({ use, props, ...more });
const option = (label: string) => one('option', { value: label.toLowerCase() }, { text: { label } });
const button = (label: string, props: Record<string, unknown> = {}) => one('button', props, { text: { label } });
const form = (...body: unknown[]) => one('form', {}, { slots: { body } });
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const run = <T>(page: Page, script: string): Promise<T> => page.evaluate(script) as Promise<T>;


/** The contrast of the chosen words, and of what they hold, against the nearest fill behind them. */
const measure = `(() => {
  const row = document.querySelector('ir-row');
  const label = row.querySelector('label:has(input:checked)');
  const read = colour => { const canvas = document.createElement('canvas').getContext('2d'); canvas.fillStyle = colour; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data]; };
  const light = colour => read(colour).slice(0, 3).map(part => part / 255).map(part => part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4).reduce((sum, part, at) => sum + part * [0.2126, 0.7152, 0.0722][at], 0);
  const behind = [getComputedStyle(label).backgroundColor, row.hasAttribute('data-ir-mark') ? getComputedStyle(row, '::after').backgroundColor : '', getComputedStyle(row).backgroundColor].find(colour => colour !== '' && read(colour)[3] > 0) ?? getComputedStyle(document.body).backgroundColor;
  const words = [label, ...label.querySelectorAll('span')].map(each => getComputedStyle(each).color);
  const repointed = getComputedStyle(label.querySelector('span')).getPropertyValue('--color-text').trim();
  return Math.min(...[...words, repointed].map(colour => { const [a, b] = [light(colour), light(behind)].sort((one, two) => two - one); return (a + 0.05) / (b + 0.05); }));
})()`;

test('the chosen segment reads at 4.5 to 1 with a tone and without, filled or on the surface, with the sliding mark and without', async () => {
  const radio = (value: string) => one('radio', { name: 'm', value, checked: value === 'a', size: 'body' }, { text: { label: 'Day' } });
  const low: string[] = [];
  for (const scheme of ['light', 'dark'] as const) {
    for (const props of [{}, { chosentone: 'danger' }, { markerfill: 'surface' }, { markerfill: 'surface', chosentone: 'danger' }, { raised: true, markerfill: 'surface', chosentone: 'action' }]) {
      for (const slide of [false, true]) {
        const page = await open([one('row', { look: 'segments', ...props }, { slots: { items: [radio('a'), radio('b')] }, ...(slide ? { behaviours: [{ use: 'slide-mark' }] } : {}) })]);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        if (slide) await page.waitForFunction(() => document.querySelector('ir-row')?.hasAttribute('data-ir-mark') === true);
        await page.waitForTimeout(200);
        const ratio = await run<number>(page, measure);
        if (!(ratio >= 4.5)) low.push(`${scheme} ${JSON.stringify(props)} slide ${slide}: ${ratio}`);
        if ('chosentone' in props && 'markerfill' in props) expect(await style(page, 'ir-row label:has(input:checked) span', 'color')).not.toBe(await style(page, 'ir-row label:not(:has(input:checked)) span', 'color'));
        await page.close();
      }
    }
  }
  expect(low).toEqual([]);
}, 120_000);
