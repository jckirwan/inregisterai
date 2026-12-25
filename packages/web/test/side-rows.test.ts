import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { expandCardComposition, loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Side bars and small rows (issue 375): a narrow rail, a side bar with no line, a count beside the words, a disclosure's icon and arrow, and column splits. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const definition = loadDefinition(join(ROOT, 'definition'));

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'side-rows-'));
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

describe('columns in a proportion', () => {
  const columns = (props: Record<string, unknown>) => [use('columns', { gap: 0, ...props }, {}, { items: [words('one'), words('two')] })];
  for (const [proportions, share] of [['4:3', 4 / 7], ['3:4', 3 / 7], ['5:7', 5 / 12], ['3:9', 1 / 4], ['8:4', 2 / 3], ['1:2', 1 / 3]] as const) {
    test(`${proportions} shares the room, and is one column below the split`, async () => {
      let page = await open(columns({ proportions }), {}, 1000);
      expect((await box(page, 'ir-columns > ir-text')).width / (await box(page, 'ir-columns')).width).toBeCloseTo(share, 2);
      await page.close();
      page = await open(columns({ proportions }), {}, 390);
      expect((await box(page, 'ir-columns > ir-text')).width).toBeCloseTo((await box(page, 'ir-columns')).width, 0);
      await page.close();
    });
  }
  test('side:rest holds the first column at the sidebar width', async () => {
    const page = await open(columns({ proportions: 'side:rest' }), {}, 1000);
    expect((await box(page, 'ir-columns > ir-text')).width).toBe(256);
    await page.close();
  });
});

const link = (label: string, props: Record<string, unknown> = {}, text: Record<string, unknown> = {}) => use('link', { to: `/${label}`, ...props }, { label, ...text });
/** A side bar beside the page's words, which is how it is narrow or wide. */
const beside = (side: unknown) => [use('row', { narrow: 'keep', grow: 'last' }, {}, { items: [side, words('main')] })];

test('a list column beside a side bar has a width of its own, the side bar\'s until the brand says another', async () => {
  const page = await open([use('row', { narrow: 'keep', grow: 'last' }, {}, { items: [use('stack', { look: 'side' }, {}, { items: [link('a')] }), use('columns', { proportions: 'side:rest', gap: 0 }, {}, { items: [words('list'), words('picked')] })] })], {}, 1400);
  const widths = async () => [(await box(page, 'ir-stack')).width, (await box(page, 'ir-columns > ir-text')).width];
  expect(await widths()).toEqual([256, 256]);
  await page.addStyleTag({ content: '[data-brand]{--side-column-width:20rem}' });
  expect(await widths()).toEqual([256, 320]);
  await page.close();
});

describe('a rail', () => {
  const stack = (look: string, items: unknown[]) => use('stack', { look }, {}, { items });
  const alone = [link('a', { icon: 'menu', iconalone: true }), link('b', { icon: 'menu', iconalone: true })];
  for (const [name, side, narrow] of [
    ['a rail of links that show only icons', stack('rail', alone), true],
    ['a rail of links with words', stack('rail', [link('a', { icon: 'menu' })]), false],
    ['a rail with one link that shows its words', stack('rail', [...alone, link('c')]), false],
    ['a side of links that show only icons', stack('side', alone), false],
  ] as const) {
    test(`${name} is ${narrow ? 'as wide as them' : 'the sidebar width'}`, async () => {
      const page = await open(beside(side));
      const width = (await box(page, 'ir-stack')).width;
      if (narrow) expect(width).toBeLessThan(80);
      else expect(width).toBe(256);
      await page.close();
    });
  }

  test('a look and an icon bound to state narrow it, and widen it again', async () => {
    const bound = { '@local.folded': 'or', else: false };
    const card = expandCardComposition({
      name: 'folding', level: 'block', kind: 'composition', purpose: 't',
      local: { folded: { shape: 'boolean', start: false, purpose: 't' } },
      composition: [
        { row: { narrow: 'keep', children: [
          { stack: { look: { '@local.folded': 'match', to: true, then: 'rail', else: 'side' }, children: [{ link: { to: '/a', label: 'a', icon: 'menu', iconalone: bound } }] } },
          { button: { label: 'Fold', 'on press': { set: { 'local.folded': { '@local.folded': 'not' } } } } },
        ] } },
      ],
    } as never, definition.entries);
    const page = await open([use('folding')], {}, 1000, [card]);
    const widths: number[] = [];
    for (let press = 0; press < 3; press += 1) {
      widths.push((await box(page, 'ir-stack')).width);
      await page.click('ir-button button');
      await page.waitForTimeout(50);
    }
    expect(widths[0]).toBe(256);
    expect(widths[1]).toBeLessThan(80);
    expect(widths[2]).toBe(256);
    await page.close();
  });
});

describe('a button of a set width in a bar', () => {
  test('one that opens a box is as wide as its maxwidth step, which the brand sets', async () => {
    const search = use('button', { expands: true, maxwidth: 'regular', align: 'start' }, { label: 'Search' });
    const page = await open([use('bar', {}, {}, { body: [use('row', {}, {}, { items: [search] })] })]);
    expect((await box(page, 'ir-button button')).width).toBe(320);
    await page.addStyleTag({ content: '[data-brand]{--max-width-regular:16rem}' });
    expect((await box(page, 'ir-button button')).width).toBe(256);
    await page.close();
  });
});

describe('a disclosure', () => {
  const disclosure = (props: Record<string, unknown> = {}) => [use('disclosure', props, { summary: 'Reports' }, { body: [words('inside')] })];
  const turn = (page: Page): Promise<string> => page.$eval('summary > span:last-child', arrow => getComputedStyle(arrow).rotate);
  const toggle = async (page: Page): Promise<void> => {
    await page.click('summary');
    await page.waitForTimeout(400);
  };

  test('takes an icon of its own before its words', async () => {
    const page = await open(disclosure({ icon: 'menu' }));
    const icon = await box(page, 'summary [data-ir-icon=menu]');
    const said = await box(page, 'summary > span:first-child > span:not([data-ir-icon])');
    expect(icon.x + icon.width).toBeLessThan(said.x);
    expect(said.x - (icon.x + icon.width)).toBeLessThan(20);
    expect(await page.locator('summary').textContent()).toBe('Reports');
    await page.close();
  });

  test('points down and then up, unless the brand says right and then down, mirrored right to left', async () => {
    const page = await open(disclosure());
    expect(await turn(page)).toBe('0deg');
    await toggle(page);
    expect(await turn(page)).toBe('180deg');
    await toggle(page);
    await page.addStyleTag({ content: '[data-brand]{--disclosure-arrow-turn:-90deg;--disclosure-arrow-open-turn:0deg}' });
    await page.waitForTimeout(400);
    expect(await turn(page)).toBe('-90deg');
    await toggle(page);
    expect(await turn(page)).toBe('0deg');
    await toggle(page);
    await page.evaluate(() => (document.documentElement.dir = 'rtl'));
    await page.waitForTimeout(400);
    expect(await turn(page)).toBe('90deg');
    await toggle(page);
    expect(await turn(page)).toBe('0deg');
    await page.close();
  });
});

describe('a side bar with no line', () => {
  for (const look of ['side', 'rail']) {
    test(`with ${look} has the line, and none with edge none`, async () => {
      for (const [props, line] of [[{ look }, '1px'], [{ look, edge: 'none' }, '0px']] as const) {
        const page = await open(beside(use('stack', props, {}, { items: [link('a')] })));
        expect(await page.$eval('ir-stack', element => getComputedStyle(element).borderInlineEndWidth)).toBe(line);
        expect((await box(page, 'ir-stack')).width).toBe(256);
        await page.close();
      }
    });
  }
});

describe('a count on a link', () => {
  const inbox = (props: Record<string, unknown> = {}) => beside(use('stack', { look: 'side' }, {}, { items: [link('Inbox', { badgecount: 3, ...props }, { badgelabel: 'unread' })] }));
  /** The room between where the words end and where the count starts, and between the count's end and the link's. */
  const room = (page: Page): Promise<{ after: number; end: number }> =>
    page.$eval('ir-link a', element => {
      const range = document.createRange();
      range.selectNodeContents(element.firstChild!);
      const count = element.querySelector('[data-ir-count]')!.getBoundingClientRect();
      return { after: count.left - range.getBoundingClientRect().right, end: element.closest('ir-link')!.getBoundingClientRect().right - count.right };
    });

  test('is at the end of the line, unless badgeplace says after the words', async () => {
    let page = await open(inbox());
    expect((await room(page)).end).toBeCloseTo(0, 0);
    expect((await room(page)).after).toBeGreaterThan(100);
    await page.close();
    page = await open(inbox({ badgeplace: 'words' }));
    expect((await room(page)).after).toBeCloseTo(8, 0);
    expect((await room(page)).end).toBeGreaterThan(100);
    expect(await page.getByRole('link').ariaSnapshot()).toContain('Inbox 3 unread');
    await page.close();
  });
});

describe('the current item of a side navigation', () => {
  test('is semibold, unless the brand says another weight', async () => {
    const page = await open([use('region', { kind: 'navigation', look: 'side' }, { label: 'Pages' }, { body: [link('Here', { to: '/' }), link('there')] })]);
    const weights = (): Promise<string[]> => page.$$eval('ir-link a', all => all.map(element => getComputedStyle(element).fontWeight));
    expect(await weights()).toEqual(['600', '400']);
    await page.addStyleTag({ content: '[data-brand]{--nav-current-weight:400}' });
    expect(await weights()).toEqual(['400', '400']);
    await page.close();
  });
});

describe('the mark of the current item in a dark side navigation (0114)', () => {
  const pages = use('region', { kind: 'navigation', look: 'side' }, { label: 'Pages' }, { body: [link('Here', { to: '/' }), link('there')] });
  test.each(['side', 'rail'])('in a %s it is the words\' colour until the brand says another, and a light side beside it is left alone', async look => {
    const inside = look === 'rail' ? link('Here', { to: '/', icon: 'menu', iconalone: true }) : pages;
    const page = await open([use('stack', { look, surface: 'inverse' }, {}, { items: [inside] }), use('stack', { look }, {}, { items: [inside] })]);
    const marks = (): Promise<string[]> => page.$$eval('a[aria-current=page]', all => all.map(element => getComputedStyle(element).boxShadow));
    const words = await page.$eval('a[aria-current=page]', element => getComputedStyle(element).color);
    const [dark, light] = await marks();
    expect(dark).toBe(`${words} 3px 0px 0px 0px inset`);
    await page.addStyleTag({ content: '[data-brand]{--inverse-nav-current-mark:rgb(255, 180, 0)}' });
    expect(await marks()).toEqual(['rgb(255, 180, 0) 3px 0px 0px 0px inset', light!]);
    await page.close();
  });
});

describe('the room between an icon and its words in a side navigation', () => {
  test('is step 2 of the space scale, unless the brand says another, and a link anywhere else keeps its own', async () => {
    const one = link('there', { icon: 'menu' });
    const page = await open([use('region', { kind: 'navigation', look: 'side' }, { label: 'Pages' }, { body: [one] }), one]);
    const gaps = (): Promise<number[]> => page.$$eval('ir-link a', all => all.map(a => Math.round(a.lastElementChild!.getBoundingClientRect().left - a.querySelector('[data-ir-icon]')!.getBoundingClientRect().right)));
    expect(await gaps()).toEqual([8, 8]);
    await page.addStyleTag({ content: '[data-brand]{--side-item-gap:14px}' });
    expect(await gaps()).toEqual([14, 8]);
    await page.close();
  });
});

describe('the colour of the links of a side navigation at rest', () => {
  const pages = use('region', { kind: 'navigation', look: 'side' }, { label: 'Pages' }, { body: [link('Here', { to: '/' }), link('there'), link('quiet', { tone: 'muted' })] });
  test('is the words\' colour until the brand says another, on a light and on a dark side, and not for a link with a tone', async () => {
    const page = await open([use('stack', { look: 'side' }, {}, { items: [pages] }), use('stack', { look: 'side', surface: 'inverse' }, {}, { items: [pages] }), use('stack', { wash: 'action' }, {}, { items: [pages] })]);
    const colours = (): Promise<string[]> => page.$$eval('ir-link a', all => all.map(a => getComputedStyle(a).color));
    const before = await colours();
    for (const at of [0, 3, 6]) expect(before[at + 1]).toBe(before[at]!);
    await page.addStyleTag({ content: '[data-brand]{--side-link-text:rgb(70, 80, 90);--inverse-side-link-text:rgb(200, 210, 220)}' });
    expect(await colours()).toEqual(before.map((was, at) => (at === 1 ? 'rgb(70, 80, 90)' : at === 4 ? 'rgb(200, 210, 220)' : was)));
    // Under a pointer it takes the words' colour.
    for (const at of [1, 4]) {
      await page.locator('ir-link a').nth(at).hover();
      await page.waitForTimeout(300);
      expect((await colours())[at]).toBe(before[at]!);
    }
    await page.close();
  });
});

describe('links to the page being shown', () => {
  test('in the bar look the current one has a line under it in the action colour, on a light and a dark bar', async () => {
    const nav = use('region', { kind: 'navigation', look: 'bar' }, { label: 'Pages' }, { body: [use('row', {}, {}, { items: [link('Here', { to: '/' }), link('there')] })] });
    const page = await open([use('bar', {}, {}, { body: [use('row', { narrow: 'keep' }, {}, { items: [nav] })] }), use('stack', {}, {}, { items: [use('bar', { surface: 'inverse' }, {}, { body: [use('row', { narrow: 'keep' }, {}, { items: [nav] })] })] })]);
    const lines = await page.$$eval('ir-link a', all => all.map(a => { const after = getComputedStyle(a, '::after'); const probe = document.createElement('i'); probe.style.color = 'var(--color-action)'; a.append(probe); const action = getComputedStyle(probe).color; probe.remove(); return { drawn: after.content !== 'none', height: after.height, bottom: after.bottom, action: after.backgroundColor === action }; }));
    const line = { drawn: true, height: '2px', bottom: '0px', action: true };
    expect(lines.map(one => (one.drawn ? one : false))).toEqual([line, false, line, false]);
    await page.close();
  });

  test('one that covers its card keeps a tone it names, and is muted with none', async () => {
    const card = (props: Record<string, unknown>) => use('card', {}, {}, { body: [link('Here', { to: '/', cover: true, ...props })] });
    const page = await open([words('ink'), use('text', { tone: 'muted' }, { text: 'muted' }), card({ tone: 'text' }), card({}), link('Plain', { to: '/', tone: 'text' })]);
    const [ink, muted] = await page.$$eval('ir-text > *', all => all.map(one => getComputedStyle(one).color));
    expect(ink).not.toBe(muted);
    expect(await page.$$eval('ir-link a', all => all.map(a => [a.getAttribute('aria-current'), getComputedStyle(a).color]))).toEqual([['page', ink!], ['page', muted!], ['page', muted!]]);
    await page.close();
  });
});

/** The docs' way to put two parts in another order on a phone: each order written once, each shown at its own widths. */
describe('two parts in another order by screen', () => {
  const links = (name: string) => use('link', { to: `/${name}` }, { label: name });
  const two = [
    { ...use('row', {}, {}, { items: [words('Page 2 of 5'), links('Next')] }), screens: 'max-md' },
    { ...use('row', {}, {}, { items: [links('Next'), words('Page 2 of 5')] }), screens: 'md' },
  ];
  for (const [width, order] of [[390, ['Page 2 of 5', 'Next']], [1000, ['Next', 'Page 2 of 5']]] as const) {
    test(`at ${width}px is read in the order it is seen, and once`, async () => {
      const page = await open(two, {}, width);
      const heard = await page.locator('body').ariaSnapshot();
      expect(heard.match(/Page 2 of 5/g)).toHaveLength(1);
      expect(heard.match(/link "Next"/g)).toHaveLength(1);
      expect(heard.indexOf(order[0])).toBeLessThan(heard.indexOf(order[1]));
      await page.close();
    });
  }
});

describe('a link drawn as a button in a side navigation', () => {
  for (const look of ['side', 'bar']) test(`in the ${look} look it keeps the button look it has anywhere else, at rest and under a pointer, in every brand`, async () => {
    const button = (emphasis: string) => use('outside-link', { href: 'https://example.com/', look: 'button', emphasis }, { label: `Go ${emphasis}` });
    const kinds = ['primary', 'secondary', 'quiet'];
    const page = await open([
      use('stack', { gap: 4 }, {}, { items: kinds.map(button) }),
      use('region', { kind: 'navigation', look }, { label: 'Side' }, { body: [use('stack', { gap: 4 }, {}, { items: [...kinds.map(button), use('link', { to: '/a' }, { label: 'Plain' })] })] }),
    ]);
    const drawn = (n: number) => page.locator('ir-outside-link a').nth(n).evaluate(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.fontSize, s.minHeight, s.paddingInlineStart, s.width, s.borderRadius, s.position]; });
    for (const brand of definition.manifest.brands) {
      await page.evaluate(id => document.querySelector('[data-brand]')?.setAttribute('data-brand', id), brand);
      for (const at of kinds.keys()) {
        await page.mouse.move(0, 0);
        expect(await drawn(at + kinds.length), `${brand} ${kinds[at]}`).toEqual(await drawn(at));
        await page.locator('ir-outside-link a').nth(at).hover();
        await page.waitForTimeout(300);
        const alone = await drawn(at);
        await page.locator('ir-outside-link a').nth(at + kinds.length).hover();
        await page.waitForTimeout(300);
        expect(await drawn(at + kinds.length), `${brand} ${kinds[at]} under a pointer`).toEqual(alone);
      }
    }
    // A plain link beside them is still a row of the side navigation.
    expect(await page.locator('ir-link a').evaluate(e => getComputedStyle(e).position)).toBe('relative');
    await page.close();
  }, 30_000);
});

describe('a box that takes the rest, and a side that stays', () => {
  const many = (count: number) => Array.from({ length: count }, (_, at) => words(`Line ${at}`));
  const rest = (look = 'framed') => use('scroll-box', { height: 'rest', look }, { label: 'Lines' }, { body: many(60) });
  test.each(['framed', 'bare'])('a %s box outside a stack with a height is as tall as one that takes no rest', async look => {
    const places: Record<string, (inner: unknown) => unknown> = {
      'a plain stack': inner => use('stack', {}, {}, { items: [words('Head'), inner] }),
      'a stack in a screen': inner => use('stack', { height: 'screen' }, {}, { items: [use('stack', {}, {}, { items: [inner] })] }),
      columns: inner => use('columns', { count: 2 }, {}, { items: [words('Side'), inner] }),
    };
    for (const [place, put] of Object.entries(places)) {
      const usual = await open([put(use('scroll-box', { look }, { label: 'Lines' }, { body: many(60) }))]);
      const page = await open([put(rest(look))]);
      const height = (await box(page, 'ir-scroll-box')).height;
      expect(height, place).toBeGreaterThan(100);
      expect(height, place).toBe((await box(usual, 'ir-scroll-box')).height);
      await usual.close();
      await page.close();
    }
  }, 20_000);

  test.each(['screen', 'stays'])('straight in a stack with height %s it fills what is left', async height => {
    const page = await open([use('stack', { height }, {}, { items: [words('Head'), rest()] })]);
    expect((await box(page, 'ir-scroll-box')).height).toBeGreaterThan(550);
    await page.close();
  });

  test('a bar deep in the column beside a side that stays does not push the side down, and one over both does', async () => {
    const side = use('stack', { look: 'side', height: 'stays' }, {}, { items: [words('Side')] });
    const bar = use('bar', { stick: 'top' }, {}, { items: [words('Bar')] });
    const top = async (composition: readonly unknown[]) => {
      const page = await open(composition);
      await page.evaluate(() => scrollTo(0, 400));
      await page.waitForTimeout(100);
      const at = await page.locator('ir-stack[look=side]').evaluate(element => [getComputedStyle(element).top, element.getBoundingClientRect().height] as const);
      await page.close();
      return at;
    };
    const beside = (inner: readonly unknown[]) => use('row', { grow: 'second', align: 'start' }, {}, { items: [side, use('stack', {}, {}, { items: [use('stack', { surface: 'page', round: 'card' }, {}, { items: inner })] })] });
    expect(await top([beside([bar, ...many(80)])])).toEqual(['0px', 700]);
    const [over, height] = await top([bar, beside(many(80))]);
    expect(Number.parseFloat(over)).toBeGreaterThan(10);
    expect(height).toBeLessThan(700);
  });
});

describe('a field with an icon at its start', () => {
  test.each(['', 'compact', 'regular'])('is as tall as one without, at density "%s", in every brand', async density => {
    const field = (slots?: Record<string, unknown>, more = {}) => use('text-field', { name: 'q', kind: 'search', ...(density === '' ? {} : { density }), ...more }, { label: 'Find' }, slots);
    const icon = { start: [use('icon', { name: 'search' })] };
    const page = await open([field(), field(icon), use('stack', {}, {}, { items: [field({}, { labelunseen: true }), field(icon, { labelunseen: true })] })]);
    for (const brand of definition.manifest.brands) {
      await page.evaluate(id => document.querySelector('[data-brand]')?.setAttribute('data-brand', id), brand);
      const tall = await page.$$eval('ir-text-field', all => all.map(one => one.getBoundingClientRect().height));
      expect(tall[1]! - tall[0]!, brand).toBeCloseTo(0, 0);
      expect(tall[3]! - tall[2]!, brand).toBeCloseTo(0, 0);
    }
    await page.close();
  });
});

describe('a link drawn as a button beside a button', () => {
  test('is as tall and has the same room, at every emphasis and density, when the brand sets its own', async () => {
    const kinds = ['primary', 'secondary', 'quiet', 'text'].flatMap(emphasis => ['', 'regular', 'compact'].map(density => ({ emphasis, ...(density === '' ? {} : { density }) })));
    const page = await open(kinds.flatMap(props => [use('button', props, { label: 'Go' }), use('outside-link', { look: 'button', href: 'https://example.com/', ...props }, { label: 'Go' })]));
    for (const own of [false, true]) {
      if (own) await page.addStyleTag({ content: '[data-brand]{--button-height:53px!important;--button-padding-inline:30px!important;--button-padding-block:3px!important;--button-secondary-padding-inline:26px!important;--button-quiet-padding-inline:9px!important}' });
      const read = (selector: string) => page.$$eval(selector, all => all.map(one => { const s = getComputedStyle(one); return [one.getBoundingClientRect().height, s.paddingInlineStart, s.paddingBlockStart]; }));
      const [buttons, links] = [await read('ir-button > button'), await read('ir-outside-link > a')];
      for (const [at, kind] of kinds.entries()) expect(links[at], `${JSON.stringify(kind)}, own: ${own}`).toEqual(buttons[at]!);
      if (own) expect(links[0]).toEqual([53, '30px', '3px']);
    }
    await page.close();
  });
});

test('a text area is at least as tall as the brand says for one, not as a one-line field', async () => {
  const page = await open([use('text-area', { name: 'a' }, { label: 'About you' })]);
  const tall = async () => (await box(page, 'textarea')).height;
  expect(await tall()).toBe(96);
  await page.addStyleTag({ content: '[data-brand]{--text-area-min:164px!important}' });
  expect(await tall()).toBe(164);
  await page.close();
});

test('a first item that grows fills a narrow row that stays on one line', async () => {
  const page = await open([use('row', { narrow: 'keep', grow: 'first' }, {}, { items: [use('text-field', { name: 'q' }, { label: 'Search' }), use('button', {}, { label: 'Go' })] })], {}, 390);
  const [row, button] = [await box(page, 'ir-row'), await box(page, 'ir-row button')];
  expect(row.width).toBeLessThan(384);
  expect(Math.abs(row.x + row.width - (button.x + button.width))).toBeLessThan(1);
  await page.close();
});
