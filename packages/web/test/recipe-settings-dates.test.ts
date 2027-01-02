import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The settings of the calendar's days and the data tree (0312, 0313), in Chromium. Left out, each draws as before. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET: Record<string, string> = { '--text-small': '0.875rem', '--text-tiny': '0.75rem', '--tap-min': '32px', '--space-2': '0px', '--day-gap-inline': '4px', '--day-gap-block': '2px', '--day-size': '36px', '--tree-selected-weight': '500', '--tree-selected-mark': '#111a34', '--schedule-today-surface': '#1f4fa8', '--schedule-today-text': '#ffffff', '--dial-size': '220px', '--dial-thumb': '36px', '--dial-dot': '6px', '--dial-surface': '#eeeeee', '--dial-chosen-weight': '400' };

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let plainSheet: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'recipe-settings-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  Object.assign(site.brands['a'] ?? {}, SET);
  // The same brand with and without the choices, so only they differ.
  const plain = structuredClone(definition);
  Object.assign(plain.brands['a'] ?? {}, { ...SET, '--day-gap-inline': 'initial', '--day-gap-block': 'initial', '--day-size': 'initial', '--tree-selected-weight': 'initial', '--tree-selected-mark': 'initial', '--schedule-today-surface': 'initial', '--schedule-today-text': 'initial', '--dial-size': 'initial', '--dial-thumb': 'initial', '--dial-dot': 'initial', '--dial-surface': 'initial', '--dial-chosen-weight': 'initial' });
  plainSheet = brandStylesheet(plain);
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/plain.css': plainSheet, '/set.css': brandStylesheet(site) };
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

describe('the days of a calendar and the rows of a tree', () => {
  test('the numbers and the names of the days take a size, and the brand room between the days', async () => {
    const grid = (props: Record<string, unknown> = {}) => one('day-grid', { month: '2026-06', ...props }, { text: { label: 'June' } });
    const drawn = (page: Page) => run<Record<string, unknown>>(page, `(() => {
      const look = one => getComputedStyle(document.querySelector('ir-day-grid ' + one));
      return { day: look('td').fontSize, head: look('thead th').fontSize, gap: look('table').borderSpacing, width: document.querySelector('ir-day-grid td').getBoundingClientRect().width };
    })()`);
    const plain = await open([grid()]);
    await plain.waitForSelector('ir-day-grid td');
    expect((await drawn(plain)).gap).toBe('0px 1px');
    await plain.close();
    const page = await open([grid({ size: 'tiny', headsize: 'tiny' })], { brands: 'set' });
    await page.waitForSelector('ir-day-grid td');
    expect(await drawn(page)).toEqual({ day: '12px', head: '12px', gap: '4px 2px', width: 36 });
    await page.close();
  }, 30_000);

  test('a tree takes a size for its rows and its label, a step in, a row height and the weight of the chosen row', async () => {
    const tree = (props: Record<string, unknown> = {}) => one('data-tree', { items: [{ value: 'a', label: 'One', items: [{ value: 'b', label: 'Two' }] }], open: ['a'], select: 'one', selected: ['a'], ...props }, { text: { label: 'Files' } });
    const drawn = (page: Page) => run<Record<string, unknown>>(page, `(() => {
      const look = one => getComputedStyle(document.querySelector('ir-data-tree ' + one));
      return { bar: getComputedStyle(document.querySelector('ir-data-tree [aria-selected=true]'), '::after').borderInlineStartWidth, words: look('[role=treeitem]').fontSize, label: look('[data-ir-part=label]').fontSize, indent: look('[data-at=guide]').width, row: look('[role=treeitem]').minHeight, chosen: look('[aria-selected=true]').fontWeight };
    })()`);
    const plain = await open([tree()]);
    await plain.waitForSelector('[data-at=guide]', { state: 'attached' });
    expect(await drawn(plain)).toMatchObject({ chosen: '600', bar: '0px' });
    await plain.close();
    const page = await open([tree({ size: 'tiny', labelsize: 'tiny', indent: 1, tap: 'compact' })], { brands: 'set' });
    await page.waitForSelector('[data-at=guide]', { state: 'attached' });
    expect(await drawn(page)).toEqual({ bar: '3px', words: '12px', label: '12px', indent: '4px', row: '32px', chosen: '500' });
    await page.close();
  }, 30_000);
});

describe('a room planner', () => {
  const resources = [{ id: 'r1', name: 'Boardroom' }, { id: 'r2', name: 'Studio' }];
  const events = [
    { id: 'a', title: 'Planning', resource: 'r1', start: '2026-06-15T09:00', end: '2026-06-15T12:00' },
    { id: 'b', title: 'Offsite', resource: 'r2', start: '2026-06-16', end: '2026-06-18', allday: true },
    { id: 'c', title: 'Review', resource: 'r2', start: '2026-06-17', end: '2026-06-17', allday: true },
  ];
  const schedule = (props: object) => one('schedule', { start: '2026-06-15', resources, events, edit: true, ...props }, { text: { label: 'Rooms', hint: 'Arrows move it' } });
  const box = (page: Page, selector: string) => page.locator(selector).first().boundingBox().then(found => found!);

  test('a month by resource sizes events by their days, stacks those that overlap and takes a drag', async () => {
    const page = await open([schedule({ view: 'days', span: 'month', weekends: true })], { width: 1600 });
    await page.waitForSelector('[data-ir-event="b"]');
    const offsite = await box(page, '[data-ir-event="b"]');
    const review = await box(page, '[data-ir-event="c"]');
    const planning = await box(page, '[data-ir-event="a"]');
    expect(Math.round(offsite.width / planning.width)).toBe(3);
    expect(review.y).toBeGreaterThanOrEqual(offsite.y + offsite.height - 1);
    await run(page, `window.raised = []; for (const name of ['move', 'make']) document.querySelector('ir-schedule').addEventListener(name, event => window.raised.push([name, event.detail]));`);
    await page.mouse.move(planning.x + 10, planning.y + 10);
    await page.mouse.down();
    await page.mouse.move(planning.x + 10 + planning.width * 2, planning.y + 10, { steps: 4 });
    await page.mouse.up();
    const lane = await box(page, '[data-ir-column="0"]');
    await page.mouse.click(lane.x + 10, lane.y + 10);
    const raised = await run<[string, { start: string; resource: string }][]>(page, 'window.raised');
    expect(raised.map(([name]) => name)).toEqual(['move', 'make']);
    expect(raised[0]![1]).toMatchObject({ start: '2026-06-17T09:00', resource: 'r1' });
    expect(raised[1]![1]).toMatchObject({ start: '2026-06-01T00:00', resource: 'r1' });
    await page.close();
  }, 30_000);

  test('a week by resource has hour columns under each day', async () => {
    const page = await open([schedule({ view: 'timeline', days: 7, from: 8, to: 18, weekends: true })], { width: 1200 });
    await page.waitForSelector('[data-ir-event="a"]');
    const planning = await box(page, '[data-ir-event="a"]');
    const day = await box(page, '[data-ir-column="0"]');
    expect(Math.round((planning.width / day.width) * 10)).toBe(3);
    expect(await page.locator('[data-ir-part="days"] > *').count()).toBe(7);
    await page.close();
  }, 30_000);

  test('the time view heads a day on one line, numbers the week and takes the brand today colour', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const page = await open([one('schedule', { start: today, days: 2, headlook: 'line', weeknumbers: true }, { text: { label: 'Week' } })], { brands: 'set' });
    await page.waitForSelector('[data-ir-part="head"] > *');
    const drawn = await run<{ corner: string; head: number; fill: string }>(page, `(() => { const cells = document.querySelectorAll('[data-ir-part="head"] > *'); const name = cells[1].firstElementChild.getBoundingClientRect(); const number = cells[1].lastElementChild.getBoundingClientRect(); return { corner: cells[0].textContent, head: number.left - name.right, fill: getComputedStyle(document.querySelector('[data-ir-today]')).backgroundColor }; })()`);
    expect(Number(drawn.corner)).toBeGreaterThan(0);
    expect(drawn.head).toBeGreaterThanOrEqual(0);
    expect(drawn.fill).toBe('rgb(31, 79, 168)');
    await page.close();
  }, 30_000);
});

describe('a clock face', () => {
  const dial = one('dial', { field: 'h', name: 'h', look: 'clock', min: 1, max: 12, value: 3 }, { text: { label: 'Hour' } });
  const drawn = (page: Page) => run<Record<string, unknown>>(page, `(() => {
    const face = document.querySelector('ir-dial [data-ir-dial]');
    const thumb = face.querySelector('[data-ir-thumb]');
    return { width: face.getBoundingClientRect().width, thumb: thumb.getBoundingClientRect().width, weight: getComputedStyle(thumb).fontWeight, dot: getComputedStyle(face.querySelector('[data-ir-hand]'), '::after').width, fill: getComputedStyle(face).backgroundColor };
  })()`);

  test('takes a size, a thumb, a dot and a fill from the brand', async () => {
    const plain = await open([dial]);
    await plain.waitForSelector('ir-dial [data-ir-thumb]');
    expect(await drawn(plain)).toMatchObject({ width: 224, weight: '600', dot: '0px', fill: 'rgba(0, 0, 0, 0)' });
    await plain.close();
    const page = await open([dial], { brands: 'set' });
    await page.waitForSelector('ir-dial [data-ir-thumb]');
    expect(await drawn(page)).toEqual({ width: 220, thumb: 36, weight: '400', dot: '6px', fill: 'rgb(238, 238, 238)' });
    await page.close();
  }, 30_000);
});

describe("a tree's rows", () => {
  const items = [{ label: 'Docs', value: 'docs', items: [{ label: 'A', value: 'a' }] }];

  test('may drop the fold arrow, with two symbols that say whether a branch is open', async () => {
    const page = await open([one('data-tree', { items, open: ['docs'], noarrow: true, branchicon: 'next', openicon: 'down' }, { text: { label: 'Files' } })]);
    await page.waitForSelector('ir-data-tree [role="treeitem"]');
    expect(await page.locator('[data-at="arrow"]').count()).toBe(0);
    expect(await page.locator('[role="treeitem"][aria-expanded="true"]').count()).toBe(1);
    await page.close();
  }, 30_000);
});

describe('a page of years', () => {
  test('may stand three to a row, and the arrows follow', async () => {
    const page = await open([one('day-grid', { unit: 'year', month: '2026-06', perrow: 3 }, { text: { label: 'Year' } })]);
    await page.waitForSelector('ir-day-grid td');
    expect(await page.locator('ir-day-grid tr').first().locator('td').count()).toBe(3);
    await page.locator('ir-day-grid td[tabindex="0"]').focus();
    const before = await run<number>(page, "Number(document.activeElement.dataset.irDay.slice(0, 4))");
    await page.keyboard.press('ArrowDown');
    expect(await run<number>(page, "Number(document.activeElement.dataset.irDay.slice(0, 4))")).toBe(before + 3);
    await page.close();
  }, 30_000);
});

describe('a month in a box of one height', () => {
  const events = [
    { id: 'a', title: 'Planning', start: '2026-06-01T09:00', end: '2026-06-01T10:00' },
    { id: 'b', title: 'Review', start: '2026-06-02T10:00', end: '2026-06-02T11:00' },
  ];

  test('keeps each week tall enough that no event covers a number of the next', async () => {
    const page = await open([one('schedule', { view: 'month', boxheight: 'lg', cut: true, start: '2026-06-01', events }, { text: { label: 'Month' } })]);
    await page.waitForSelector('[data-ir-event="a"]');
    const over = await run<number>(page, `(() => { const event = document.querySelector('[data-ir-event="a"]').getBoundingClientRect(); const next = document.querySelector('[data-ir-column="1"] [data-ir-day] > *').getBoundingClientRect(); return event.bottom - next.top; })()`);
    expect(over).toBeLessThanOrEqual(0);
    await page.close();
  }, 30_000);
});

describe('a candle that fell', () => {
  const rows = [{ day: 'Mon', open: 10, close: 20 }, { day: 'Tue', open: 20, close: 12 }];

  test('may be solid, and then the one that rose is hollow', async () => {
    const page = await open([one('plot', { rows, x: 'day', series: [{ value: 'close', from: 'open', fall: 'data-2', fallfill: 'solid' }] }, { text: { label: 'Price' } })]);
    await page.waitForSelector('ir-plot svg rect', { state: 'attached' });
    const fills = await run<string[]>(page, `[...document.querySelectorAll('ir-plot svg rect')].filter(one => one.getAttribute('height') > 20 && one.style.fill !== '').map(one => one.style.fill)`);
    expect(fills).toEqual(['var(--color-surface)', 'var(--data-2)']);
    await page.close();
  }, 30_000);
});

describe('what was missing', () => {
  const words = { text: { text: 'A long line of words that must scroll sideways in a narrow box' } };

  test('a scroll box that scrolls sideways fades only at a side with more, and not while it holds the focus', async () => {
    const page = await open([one('scroll-box', { fade: 'page', contentwidth: 'wide', height: 'all' }, { text: { label: 'Rows' }, slots: { body: [one('text', {}, words)] } })], { width: 320 });
    await page.waitForSelector('ir-scroll-box[role="region"]');
    const mask = () => run<string>(page, "document.querySelector('ir-scroll-box').style.maskImage");
    await page.waitForTimeout(100);
    expect(await mask()).toContain('transparent)');
    expect(await mask()).not.toContain('to right, transparent');
    await run(page, "document.querySelector('ir-scroll-box').scrollLeft = 9999");
    await page.waitForTimeout(100);
    expect(await mask()).toContain('to right, transparent');
    await page.locator('ir-scroll-box').focus();
    expect(await mask()).toBe('');
    await page.close();
  }, 30_000);

  test('a range calendar shows two months side by side in a wide panel, and stacks them on a narrow screen', async () => {
    const text = { label: 'Stay', startlabel: 'From', endlabel: 'To', open: 'Choose', previouslabel: 'Before', nextlabel: 'After', startprompt: 'Start', endprompt: 'End', monthlabel: 'Month', yearlabel: 'Year' };
    for (const [width, side] of [[900, true], [360, false]] as const) {
      const page = await open([one('date-range', { months: '2', panelwidth: 'wide', startname: 'a', endname: 'b', start: '2026-06-01' }, { text })], { width });
      await page.getByRole('button', { name: 'Choose' }).click();
      await page.waitForSelector('table');
      const [first, second] = await page.evaluate<{ x: number; y: number }[]>(`[...document.querySelectorAll('table')].map(n => n.getBoundingClientRect())`);
      expect(second!.y === first!.y).toBe(side);
      expect(second!.x > first!.x).toBe(side);
      await page.close();
    }
  }, 30_000);

  test('a file field takes a size for its symbol, and a busy ring a data colour', async () => {
    const page = await open([one('file-field', { icon: 'upload', iconsize: 'regular-5', drawn: 'area' }, { text: { button: 'Choose' } }), one('busy', { fill: 'data-2' }, { text: { label: 'Wait' } })]);
    await page.waitForSelector('ir-file-field ir-icon, ir-file-field svg', { state: 'attached' });
    expect(await page.locator('ir-file-field [class*="ir-iconsize-regular-5"]').count()).toBeGreaterThan(0);
    const [ring, colour] = await run<string[]>(page, `(() => { const ring = document.querySelector('ir-busy span'); const probe = document.body.appendChild(document.createElement('i')); probe.style.color = 'var(--data-2)'; return [getComputedStyle(ring).color, getComputedStyle(probe).color]; })()`);
    expect(ring).toBe(colour);
    await page.close();
  }, 30_000);
});
