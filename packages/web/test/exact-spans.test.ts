import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { expandCardComposition, loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** What a rebuild copied its brand for (issue 375): twelve column spans, a side link's tone, words on a wash, and the like. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const definition = loadDefinition(join(ROOT, 'definition'));

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'exact-spans-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Changed</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 30_000);


async function open(composition: readonly unknown[], extra: Record<string, unknown> = {}, width = 1000, cards: readonly unknown[] = []): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(([card, added]) => (Reflect.get(window, 'mountPage') as (card: unknown, added: unknown) => void)(card, added), [{ name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition, ...extra }, cards] as const);
  await page.waitForTimeout(100);
  return page;
}
const info = (page: Page, selector: string): Promise<unknown> => page.$$eval(selector, all => all.map(e => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return { x: Math.round(b.x), w: Math.round(b.width), border: s.borderInlineEndWidth, weight: s.fontWeight, look: e.getAttribute('look') }; }));
const use = (name: string, props = {}, text = {}, slots?: Record<string, unknown>) => ({ use: name, props, text, ...(slots ? { slots } : {}) });

const box = async (page: Page, selector: string, n = 0) => (await page.locator(selector).nth(n).boundingBox())!;
const words = (text: string) => use('text', {}, { text });

const link = (label: string, props: Record<string, unknown> = {}) => use('link', { to: `/${label}`, ...props }, { label });

describe('the splits of a twelve column grid', () => {
  const columns = (props: Record<string, unknown>) => [use('columns', props, {}, { items: [words('one'), words('two'), words('three'), words('four')] })];
  const widths = async (page: Page): Promise<{ all: number; gap: number; items: number[]; tops: number[] }> =>
    page.$eval('ir-columns', host => ({ all: host.getBoundingClientRect().width, gap: parseFloat(getComputedStyle(host).columnGap), items: [...host.children].map(one => one.getBoundingClientRect().width), tops: [...host.children].map(one => Math.round(one.getBoundingClientRect().top)) }));
  for (const [proportions, first] of [['3:9', 3], ['4:8', 4], ['5:7', 5], ['6:6', 6], ['7:5', 7], ['8:4', 8], ['9:3', 9]] as const) {
    test(`${proportions} is a true span at a gap that changes by screen, in rows of two`, async () => {
      for (const width of [1000, 1400]) {
        const page = await open(columns({ proportions, gap: '2 xl:8' }), {}, width);
        const at = await widths(page);
        const span = (n: number): number => ((at.all + at.gap) * n) / 12 - at.gap;
        expect(at.items[0]).toBeCloseTo(span(first), 0);
        expect(at.items[1]).toBeCloseTo(span(12 - first), 0);
        expect(at.items[2]).toBeCloseTo(at.items[0]!, 0);
        expect(at.tops[0]).toBe(at.tops[1]!);
        expect(at.tops[2]).toBeGreaterThan(at.tops[0]!);
        await page.close();
      }
    });
  }
  test('a twelve column split inside another keeps its own parts and takes its own place', async () => {
    const inner = use('columns', { proportions: '9:3', gap: 4 }, {}, { items: [words('in one'), words('in two')] });
    const page = await open([use('columns', { proportions: '8:4', gap: 6 }, {}, { items: [inner, words('two')] })], {}, 1200);
    const span = async (host: string, child: string, n: number): Promise<void> => {
      const gap = await page.locator(host).first().evaluate((e: Element) => parseFloat(getComputedStyle(e).columnGap));
      const all = (await box(page, host)).width;
      expect((await box(page, child)).width).toBeCloseTo(((all + gap) * n) / 12 - gap, 0);
    };
    await span('ir-columns >> nth=0', 'ir-columns >> nth=1', 8);
    await span('ir-columns ir-columns', 'ir-columns ir-columns > ir-text >> nth=0', 9);
    await page.close();
  });
  test('below the split it is one column, and a change to 2:1 takes the spans off', async () => {
    let page = await open(columns({ proportions: '8:4', gap: 6 }), {}, 390);
    let at = await widths(page);
    for (const one of at.items) expect(one).toBeCloseTo(at.all, 0);
    await page.close();
    page = await open(columns({ proportions: '8:4', gap: 6 }), {}, 1000);
    await page.$eval('ir-columns', host => host.setAttribute('proportions', '2:1'));
    await page.waitForTimeout(100);
    at = await widths(page);
    expect(at.items[0]).toBeCloseTo(((at.all - at.gap) * 2) / 3, 0);
    expect(at.items[1]).toBeCloseTo((at.all - at.gap) / 3, 0);
    await page.close();
  });
});

const colour = (page: Page, selector: string, n = 0): Promise<string> => page.locator(selector).nth(n).evaluate((e: Element) => getComputedStyle(e).color);
/** A setting's colour as the browser writes it, read where the element stands. */
const resolved = (page: Page, selector: string, value: string): Promise<string> =>
  page.locator(selector).first().evaluate((e: Element, v: string) => { const probe = document.createElement('i'); probe.style.color = v; e.append(probe); const out = getComputedStyle(probe).color; probe.remove(); return out; }, value);

describe('a tone on a link in a side navigation', () => {
  const side = (surface: string) => [use('stack', { surface }, {}, { items: [use('region', { kind: 'navigation', look: 'side' }, { label: 'Menu' }, { body: [link('t', {}), link('quiet', { tone: 'muted' }), link('plain')] })] })];
  for (const surface of ['raised', 'inverse']) {
    test(`is kept at rest on a ${surface} side, takes the words under a pointer, and the current item's colour when current`, async () => {
      const page = await open(side(surface), {}, 1000);
      // A brand's muted colour on its dark panels, as the setting gives it.
      await page.addStyleTag({ content: ':root,[data-brand]{--inverse-muted:rgb(180, 185, 198)}' });
      const quiet = 'ir-link[tone] a';
      const muted = surface === 'inverse' ? 'rgb(180, 185, 198)' : await resolved(page, quiet, 'var(--color-muted)');
      const ink = await resolved(page, quiet, 'var(--color-text)');
      expect(await colour(page, quiet)).toBe(muted);
      expect(await colour(page, 'ir-link:not([tone]) a', 1)).toBe(ink);
      await page.locator(quiet).hover();
      await page.waitForTimeout(400);
      expect(await colour(page, quiet)).toBe(ink);
      await page.mouse.move(900, 600);
      await page.locator(quiet).evaluate((e: Element) => e.setAttribute('aria-current', 'page'));
      await page.waitForTimeout(400);
      expect(await colour(page, quiet)).toBe(ink);
      await page.locator(quiet).hover();
      await page.waitForTimeout(400);
      expect(await colour(page, quiet)).toBe(ink);
      await page.close();
    });
  }
  test('with no setting of its own, muted on a dark side is the words, as before', async () => {
    const page = await open(side('inverse'), {}, 1000);
    expect(await colour(page, 'ir-link[tone] a')).toBe(await resolved(page, 'ir-link[tone] a', 'var(--color-text)'));
    await page.close();
  });
});

describe('words in a washed stack', () => {
  const stack = (props: Record<string, unknown>) => [use('stack', props, {}, { items: [words('one'), use('card', {}, {}, { body: [words('two')] })] })];
  for (const wash of ['muted', 'danger', 'success', 'warning']) {
    test(`take the ${wash} wash's words colour when asked, and the page's otherwise`, async () => {
      let page = await open(stack({ wash }));
      expect(await colour(page, 'ir-stack ir-text p')).toBe(await resolved(page, 'ir-stack', 'var(--color-text)'));
      await page.close();
      page = await open(stack({ wash, washwords: true }));
      const said = await resolved(page, 'body', `var(--wash-${wash}-text)`);
      expect(await colour(page, 'ir-stack ir-text p')).toBe(said);
      expect(await colour(page, 'ir-card ir-text p')).toBe(said);
      await page.$eval('ir-stack', e => e.removeAttribute('washwords'));
      await page.waitForTimeout(50);
      expect(await colour(page, 'ir-stack ir-text p')).toBe(await resolved(page, 'body', 'var(--color-text)'));
      await page.close();
    });
  }
});

describe('a label inside a field, kept lifted', () => {
  const at = async (page: Page, host: string, control: string): Promise<boolean> => {
    const label = await box(page, `${host} > label`);
    const field = await box(page, `${host} ${control}`);
    return label.y + label.height / 2 < field.y + 4;
  };
  const fields = (labelplace: string) => [use('select', { field: 's', name: 's', value: '', labelplace }, { label: 'Kind' }, { items: [use('option', { value: 'a' }, { label: 'One' })] }), use('text-field', { name: 't', labelplace }, { label: 'Name', placeholder: 'Ann' })];
  test('raised sits on the edge with nothing chosen or typed, and inside rests', async () => {
    let page = await open(fields('raised'));
    expect(await at(page, 'ir-select', 'select')).toBe(true);
    expect(await at(page, 'ir-text-field', 'input')).toBe(true);
    await page.locator('ir-text-field input').focus();
    await page.locator('ir-text-field input').blur();
    expect(await at(page, 'ir-text-field', 'input')).toBe(true);
    await page.close();
    page = await open(fields('inside'));
    expect(await at(page, 'ir-select', 'select')).toBe(false);
    expect(await at(page, 'ir-text-field', 'input')).toBe(false);
    await page.close();
  });
});

describe('page buttons of a brand that draws them small and round', () => {
  const cards = [expandCardComposition(JSON.parse(readFileSync(join(ROOT, 'recipes/pagination/blocks/pagination-buttons.json'), 'utf8')), definition.entries)];
  test('pagination-buttons draws its numbers and its arrows at --pages-size', async () => {
    const page = await open([use('pagination-buttons', { count: 3, current: 1, arrows: 'icon-only', keepends: true }, { label: 'Pages', previous: 'Previous', next: 'Next', gap: '...' })], {}, 1000, cards);
    await page.addStyleTag({ content: ':root,[data-brand]{--pages-size:26px;--pages-radius:999px;--pages-icon-size:14px;--pages-padding-inline:4px}' });
    const sizes = await page.$$eval('ir-list button, ir-list ir-icon', all => all.map(one => { const b = one.getBoundingClientRect(); return `${Math.round(b.width)}x${Math.round(b.height)}`; }));
    expect(sizes).toEqual(['26x26', '26x26', '26x26', '26x26', '26x26']);
    await page.close();
  });
});

describe('a table head that holds a tick box', () => {
  const table = (first: unknown, props: Record<string, unknown> = {}) => [use('table', props, { caption: 'People' }, { headers: [first, words('Name')], cells: [use('checkbox', { name: 'r', labelunseen: true }, { label: 'Pick' }), words('Ann')] })];
  test('is no taller than a head of words', async () => {
    const heights: number[][] = [];
    for (const first of [words('All'), use('checkbox', { name: 'all', labelunseen: true }, { label: 'All' })]) {
      const page = await open(table(first, { headfit: true }));
      heights.push(await page.$$eval('thead tr, ir-checkbox, th input, th ir-checkbox label', all => all.map(e => Math.round(e.getBoundingClientRect().height))));
      await page.close();
    }
    expect(heights[1]![0]).toBe(heights[0]![0]!);
    // The box and its press are as big as before.
    expect(heights[1]![1]).toBeLessThanOrEqual(heights[1]![0]!);
    expect(heights[1]![2]).toBe(44);
  });
  test('a table that does not say so is drawn as before', async () => {
    const page = await open(table(use('checkbox', { name: 'all', labelunseen: true }, { label: 'All' })));
    expect(await page.$eval('thead tr', e => e.getBoundingClientRect().height)).toBeGreaterThan(50);
    await page.close();
  });
});

describe('a large button beside normal ones', () => {
  test('density roomy reaches a button and a link drawn as one, at the height the brand sets for it alone', async () => {
    const page = await open([use('row', {}, {}, { items: [
      use('button', {}, { label: 'Save' }),
      use('button', { density: 'roomy' }, { label: 'Start now' }),
      use('outside-link', { href: 'https://example.com', look: 'button', emphasis: 'primary', density: 'roomy' }, { label: 'Go back' }),
    ] })]);
    await page.addStyleTag({ content: ':root,[data-brand]{--control-height-roomy:52px}' });
    const heights = await page.$$eval('button, a', all => all.map(e => Math.round(e.getBoundingClientRect().height)));
    expect(heights[0]).toBeLessThan(52);
    expect(heights.slice(1)).toEqual([52, 52]);
    await page.close();
  });
});
