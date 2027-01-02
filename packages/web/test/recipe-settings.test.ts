import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Settings a recipe needs to look like the one it matches: named steps and choices, in Chromium. Left out, each draws as before. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET: Record<string, string> = { '--field-parts': 'inside', '--choice-row': 'words', '--table-caption-gap': '10px', '--field-text': '#000000', '--segment-width': '24px', '--text-small': '0.875rem', '--text-tiny': '0.75rem', '--tiny-leading': '1.5', '--tiny-tracking': '0.1em', '--disclosure-summary-height-open': '56px', '--colour-knob': '18px', '--colour-strip-height': '26px', '--tick-size': '14px', '--radio-size': '14px', '--switch-height': '16px', '--switch-width': '28px', '--switch-thumb': '12px', '--text-body': '0.75rem', '--field-height': '32px', '--tap-min': '32px', '--space-2': '0px', '--plot-room-start': '48px', '--plot-room-end': '16px', '--plot-room-top': '20px', '--plot-room-bottom': '40px', '--schedule-row-height': '30px', '--schedule-week-height': '100px', '--schedule-head-height': '36px', '--button-tone-hover': 'tone', '--tick-wrong-box-surface': '#fdecec', '--label-leading': '2' };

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
  // The same brand with and without the choice, so only the choice differs.
  const plain = structuredClone(definition);
  Object.assign(plain.brands['a'] ?? {}, { ...SET, '--field-parts': 'full', '--choice-row': 'tap', '--table-caption-gap': 'initial', '--field-text': 'initial', '--segment-width': 'initial', '--text-tiny': 'var(--text-small)', '--tiny-leading': 'initial', '--tiny-tracking': 'initial', '--disclosure-summary-height-open': 'initial', '--colour-knob': 'var(--tap-min)', '--colour-strip-height': 'var(--tap-min)', '--schedule-row-height': 'initial', '--schedule-week-height': 'initial', '--schedule-head-height': 'initial', '--plot-room-start': 'initial', '--plot-room-end': 'initial', '--plot-room-top': 'initial', '--plot-room-bottom': 'initial', '--button-tone-hover': 'own', '--tick-wrong-box-surface': 'initial', '--label-leading': 'initial' });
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

describe('segment-field', () => {
  test('a leading zero is kept, and drop takes it from the month, day and hour only', async () => {
    const words = { emptylabel: 'Empty' };
    const field = (name: string, props: Record<string, unknown> = {}) => one('segment-field', { name, field: name, holds: 'date-time', value: '2026-06-05T07:08', order: 'dmy', hourcycle: '24', ...props }, { text: words });
    const page = await open([field('a'), field('b', { leadingzero: 'drop' })]);
    const parts = (at: number) => run<string[]>(page, `[...document.querySelectorAll('ir-segment-field')[${at}].querySelectorAll('[role=spinbutton]')].map(one => one.textContent)`);
    expect(await parts(0)).toEqual(['05', '06', '2026', '07', '08']);
    expect(await parts(1)).toEqual(['5', '6', '2026', '7', '08']);
    expect((await box(page, 'ir-segment-field:nth-of-type(2) [role=spinbutton]')).width).toBeGreaterThanOrEqual(24);
    await page.close();
  }, 30_000);
});

describe('parts inside a field\'s frame', () => {
  const words = { emptylabel: 'Empty' };
  const fields = [
    one('segment-field', { name: 'd', field: 'd', value: '2026-06-05' }, { text: words }),
    one('text-field', { name: 't', field: 't' }, { text: { label: 'Name' }, slots: { end: [button('Go')] } }),
    one('segment-field', { name: 'e', field: 'e', tap: 'tiny' }, { text: words, slots: { end: [button('Pick')] } }),
    button('Alone'),
  ];
  const heights = async (brands: string) => {
    const page = await open(fields, { brands });
    const of = async (selector: string) => (await box(page, selector)).height;
    const found = {
      segments: await of('ir-segment-field [data-ir-parts]'),
      part: await of('ir-segment-field [data-ir-seg]'),
      framed: await of('ir-text-field [data-ir-field-box]'),
      inside: await of('ir-text-field [data-ir-field-box] button'),
      alone: await of('button:has-text("Alone")'),
    };
    await page.close();
    return found;
  };

  test('full, the default, grows the frame by its edge; inside keeps the field height', async () => {
    const full = await heights('plain');
    expect(full.segments).toBe(36);
    expect(full.framed).toBe(36);
    const inside = await heights('set');
    expect(inside.segments).toBe(32);
    expect(inside.framed).toBe(32);
    expect(inside.part).toBe(28);
    expect(inside.inside).toBe(28);
    expect(inside.alone).toBe(full.alone);
  }, 30_000);
});

describe('the weight of a list\'s rows', () => {
  test('weight reaches the words and the buttons of its steps, and left out each keeps its own', async () => {
    const rows = (props: Record<string, unknown>) => one('list', props, { slots: { items: [button('First'), one('text', {}, { text: { text: 'Second' } })] } });
    const page = await open([rows({ look: 'steps' }), rows({ look: 'steps', weight: 'bold' })]);
    const weight = (list: number, selector: string) => style(page, `ir-list:nth-of-type(${list}) ${selector}`, 'font-weight');
    expect(await weight(1, 'button')).not.toBe('700');
    expect(await weight(2, 'button')).toBe('700');
    expect(await weight(2, 'ir-text p')).toBe('700');
    expect(await weight(1, 'ir-text p')).toBe('400');
    await page.close();
  }, 30_000);
});

describe('the row of a checkbox, a radio or a switch', () => {
  const ticks = [one('checkbox', {}, { text: { label: 'Yes' } }), one('switch', {}, { text: { label: 'On' } }), one('radio', { name: 'r', value: 'a' }, { text: { label: 'A' } }), one('checkbox', { look: 'chip' }, { text: { label: 'Chip' } })];

  test('tap, the default, holds the tap size; words is as tall as its words and still takes a press over 24px', async () => {
    const plain = await open(ticks);
    for (const kind of ['checkbox', 'switch', 'radio']) expect((await box(plain, `ir-${kind} label`)).height).toBe(32);
    await plain.close();
    // Rows far enough apart that no press area meets the next one's.
    const page = await open([one('stack', { gap: '4' }, { slots: { items: ticks } })], { brands: 'set' });
    for (const kind of ['checkbox', 'switch', 'radio']) {
      const row = await box(page, `ir-${kind} label`);
      expect(row.height).toBeLessThanOrEqual(24);
      const middle = row.y + row.height / 2;
      for (const y of [middle - 11.5, middle + 11.5]) expect(await page.evaluate(([x, at]) => document.elementFromPoint(x!, at!)?.closest('label')?.parentElement?.localName, [row.x + row.width - 2, y])).toBe(`ir-${kind}`);
    }
    expect((await box(page, 'ir-checkbox:nth-of-type(2) label')).height).toBe(32);
    await page.close();
  }, 30_000);
});

describe('colour-area', () => {
  const words = { label: 'Shade', saturationlabel: 'Saturation', brightnesslabel: 'Brightness' };
  const areas = [
    one('colour-area', {}, { text: words }),
    one('colour-area', { boxwidth: 'sm', ratio: 'square' }, { text: words }),
    one('colour-area', { shape: 'strip', showvalue: true }, { text: { label: 'Hue' } }),
    one('colour-area', { shape: 'strip', showvalue: true, valueplace: 'beside' }, { text: { label: 'Hue' } }),
  ];
  const area = (page: Page, at: number, selector: string) => box(page, `ir-colour-area:nth-of-type(${at}) ${selector}`);

  test('left out, the square is three to two and everything is the tap size; each setting changes its own part', async () => {
    const plain = await open(areas);
    const drawn = await area(plain, 1, '[data-ir-area]');
    expect(drawn.width / drawn.height).toBeCloseTo(1.5, 1);
    expect((await area(plain, 1, '[data-ir-knob]')).width).toBe(32);
    expect((await area(plain, 3, '[data-ir-strip]')).height).toBe(32);
    const square = await area(plain, 2, '[data-ir-area]');
    expect(square.width).toBeCloseTo(square.height, 0);
    expect(square.width).toBeLessThan(drawn.width);
    expect((await area(plain, 3, '[data-ir-said]')).y).toBeGreaterThan((await area(plain, 3, '[data-ir-strip]')).y + 20);
    const [strip, said] = [await area(plain, 4, '[data-ir-strip]'), await area(plain, 4, '[data-ir-said]')];
    expect(said.x).toBeGreaterThan(strip.x + strip.width);
    await plain.close();
    const set = await open(areas, { brands: 'set' });
    expect((await area(set, 1, '[data-ir-knob]')).width).toBe(18);
    expect((await area(set, 3, '[data-ir-strip]')).height).toBe(26);
    await set.close();
  }, 30_000);
});

describe('a disclosure that is open', () => {
  const parts = [one('disclosure', {}, { text: { summary: 'Closed' } }), one('disclosure', { open: true }, { text: { summary: 'Open' } })];

  test('is as tall as a closed one unless the brand gives it a height of its own', async () => {
    const heights = async (brands: string) => {
      const page = await open(parts, { brands });
      const found = [(await box(page, 'ir-disclosure:nth-of-type(1) summary')).height, (await box(page, 'ir-disclosure:nth-of-type(2) summary')).height];
      await page.close();
      return found;
    };
    const [closed, opened] = await heights('plain');
    expect(opened).toBe(closed!);
    expect(await heights('set')).toEqual([closed!, 56]);
  }, 30_000);
});

describe('the tiny step of the size scale', () => {
  const words = [one('text', { size: 'small' }, { text: { text: 'Small' } }), one('text', { size: 'tiny' }, { text: { text: 'Tiny' } }), one('badge', { size: 'tiny' }, { text: { text: 'New' } })];
  const drawn = (page: Page, selector: string) => page.$eval(selector, element => {
    const found = getComputedStyle(element);
    return [found.fontSize, found.lineHeight, found.letterSpacing];
  });

  test('left unset it is drawn as small; a brand gives it a size, a spacing and a leading of its own', async () => {
    const plain = await open(words);
    expect(await drawn(plain, 'ir-text:nth-of-type(2) p')).toEqual(await drawn(plain, 'ir-text:nth-of-type(1) p'));
    await plain.close();
    const page = await open(words, { brands: 'set' });
    expect((await drawn(page, 'ir-text:nth-of-type(1) p'))[0]).toBe('14px');
    expect(await drawn(page, 'ir-text:nth-of-type(2) p')).toEqual(['12px', '18px', '1.2px']);
    expect((await drawn(page, 'ir-badge > *'))[0]).toBe('12px');
    await page.close();
  }, 30_000);
});

describe('the empty part for before or after noon', () => {
  test('shows dashes, or the placeholder words', async () => {
    const field = (name: string, text: Record<string, string>) => one('segment-field', { name, field: name, holds: 'time', hourcycle: '12' }, { text: { emptylabel: 'Empty', ...text } });
    const page = await open([field('a', {}), field('b', { periodplaceholder: 'am' })]);
    expect(await page.$$eval('[data-ir-seg=period]', all => all.map(one => one.textContent))).toEqual(['--', 'am']);
    await page.close();
  }, 30_000);
});

describe('the axes of a plot', () => {
  const rows = [{ m: 'Jan', n: 2 }, { m: 'Feb', n: 8 }, { m: 'Mar', n: 5 }];
  const plot = (props: Record<string, unknown> = {}) => one('plot', { rows, x: 'm', series: [{ value: 'n', kind: 'line' }], ...props }, { text: { label: 'Orders' } });
  const lines = (page: Page) => page.$eval('ir-plot svg', svg => {
    const all = [...svg.querySelectorAll('line')].map(line => ({ x1: Number(line.getAttribute('x1')), x2: Number(line.getAttribute('x2')), y1: Number(line.getAttribute('y1')), y2: Number(line.getAttribute('y2')), dash: line.getAttribute('stroke-dasharray') }));
    return { all, width: Number(svg.getAttribute('viewBox')!.split(' ')[2]), height: Number(svg.getAttribute('viewBox')!.split(' ')[3]), first: Number(svg.querySelector('circle, path[transform]')?.getAttribute('transform')?.match(/translate\(([\d.]+)/)?.[1]) };
  });

  test('the brand keeps room round them, and axisline, griddash and flush draw them', async () => {
    const plain = await open([plot()]);
    await plain.waitForSelector('ir-plot svg line', { state: 'attached' });
    const before = await lines(plain);
    expect(before.all.every(line => line.dash === null)).toBe(true);
    await plain.close();
    const page = await open([plot({ axisline: true, griddash: true, flush: true })], { brands: 'set' });
    await page.waitForSelector('ir-plot svg line', { state: 'attached' });
    const after = await lines(page);
    expect(after.all.filter(line => line.dash === '5 5').length).toBe(before.all.length);
    // The side axis and the one along the bottom stand where the brand's room says.
    expect(after.all.some(line => line.x1 === 48 && line.x2 === 48 && line.y1 === 20 && line.y2 === after.height - 40)).toBe(true);
    expect(after.all.some(line => line.x1 === 48 && line.x2 === after.width - 16 && line.y1 === after.height - 40)).toBe(true);
    expect(after.first).toBe(48);
    await page.close();
  }, 30_000);
});

describe('a schedule\'s time view', () => {
  const schedule = (props: Record<string, unknown> = {}) => one('schedule', { start: '2026-06-15', days: 2, from: 8, to: 12, events: [{ id: 'a', title: 'Planning', start: '2026-06-15T09:00', end: '2026-06-15T10:00' }], ...props }, { text: { label: 'Week' } });
  const drawn = (page: Page) => run<Record<string, unknown>>(page, `(() => {
    const look = one => getComputedStyle(document.querySelector(one));
    const event = '[data-ir-event]';
    return {
      height: document.querySelector('[data-ir-part="body"]').getBoundingClientRect().height,
      gap: look('[data-ir-part="body"]').columnGap,
      edge: look('[data-ir-part="body"] > [data-ir-column="1"]').borderInlineStartWidth,
      head: look('[data-ir-part="head"] > :nth-child(2)').fontWeight,
      corner: look(event).borderTopLeftRadius,
      room: look(event).paddingTop,
      words: look(event).fontSize,
      title: look(event + ' > :first-child').fontWeight,
      time: document.querySelector(event + ' > :last-child').textContent,
      said: document.querySelector(event).getAttribute('aria-label').includes('09:00'),
    };
  })()`);

  test('its columns, its column heads and its events take the steps a use names, and the brand its row height', async () => {
    const plain = await open([schedule({ hourcycle: '24' })]);
    await plain.waitForSelector('[data-ir-event]');
    const before = await drawn(plain);
    // Four hours of half hours, each the compact tap size.
    expect(before.height).toBe(8 * 32);
    expect(before.time).not.toBe('');
    await plain.close();
    const page = await open([schedule({ hourcycle: '24', columngap: 0, headweight: 'bold', eventsize: 'tiny', eventweight: 'bold', eventround: 'none', eventpadding: 2, notime: true })], { brands: 'set' });
    await page.waitForSelector('[data-ir-event]');
    const after = await drawn(page);
    expect(after).toMatchObject({ height: 8 * 30, edge: '0px', head: '700', corner: '0px', words: '12px', title: '700', time: '', said: true });
    expect(after.gap).not.toBe(before.gap);
    expect(after.room).not.toBe(before.room);
    await page.close();
  }, 30_000);
});

describe('a schedule\'s month', () => {
  const month = (props: Record<string, unknown> = {}) => one('schedule', { view: 'month', start: '2026-06-01', events: [], ...props }, { text: { label: 'June' } });
  const drawn = (page: Page) => run<Record<string, unknown>>(page, `(() => {
    const head = document.querySelector('[data-ir-part="days"] > :first-child');
    const look = getComputedStyle(head);
    return {
      weeks: document.querySelectorAll('[data-ir-column]').length,
      week: document.querySelector('[data-ir-column]').getBoundingClientRect().height,
      head: head.getBoundingClientRect().height,
      weight: look.fontWeight,
      rule: look.borderBottomWidth,
      day: getComputedStyle(document.querySelector('[data-ir-day="0"]')).textAlign,
    };
  })()`);

  test('takes a week height, six weeks, looks for the names of its days and a place for each number', async () => {
    const plain = await open([month()]);
    await plain.waitForSelector('[data-ir-day]', { state: 'attached' });
    const before = await drawn(plain);
    expect(before).toMatchObject({ weeks: 5, rule: '0px', day: 'center' });
    await plain.close();
    const page = await open([month({ weekrows: 'six', headweight: 'bold', headrule: true, dayalign: 'end' })], { brands: 'set' });
    await page.waitForSelector('[data-ir-day]', { state: 'attached' });
    expect(await drawn(page)).toMatchObject({ weeks: 6, week: 100, head: 36, weight: '700', rule: '1px', day: 'end' });
    await page.close();
  }, 30_000);
});

describe('the parts and the label of a segment-field', () => {
  const field = (props: Record<string, unknown>) => one('segment-field', { name: 'd', field: 'd', value: '2026-06-05', ...props }, { text: { emptylabel: 'Empty', label: 'Day' } });

  test('a part is the tap size wide unless the brand gives it a width, and the label takes a tone', async () => {
    const plain = await open([field({}), field({ labeltone: 'danger' })]);
    expect((await box(plain, 'ir-segment-field [data-ir-seg=day]')).width).toBe(32);
    expect(await style(plain, 'ir-segment-field:nth-of-type(1) > label', 'color')).not.toBe(await style(plain, 'ir-segment-field:nth-of-type(2) > label', 'color'));
    await plain.close();
    const page = await open([field({})], { brands: 'set' });
    expect((await box(page, 'ir-segment-field [data-ir-seg=day]')).width).toBe(24);
    await page.close();
  }, 30_000);
});

describe('the colour of what is typed in a field', () => {
  const words = { emptylabel: 'Empty' };
  const fields = [
    one('text-field', { name: 't', value: 'x' }, { text: { label: 'Name' } }),
    one('text-field', { name: 'u', value: 'x' }, { text: { label: 'Boxed' }, slots: { end: [button('Go')] } }),
    one('text-area', { name: 'a', value: 'x' }, { text: { label: 'Note' } }),
    one('select', { name: 's' }, { text: { label: 'Size' }, slots: { options: [option('A')] } }),
    one('segment-field', { name: 'd', value: '2026-06-05' }, { text: words }),
    one('text', {}, { text: { text: 'Plain' } }),
  ];
  const typed = ['ir-text-field:nth-of-type(1) input', 'ir-text-field:nth-of-type(2) input', 'textarea', 'select', '[data-ir-seg=day]'];

  test('it is the text colour unless the brand gives it one', async () => {
    const plain = await open(fields);
    const ink = await style(plain, 'ir-text p', 'color');
    for (const selector of typed) expect(await style(plain, selector, 'color')).toBe(ink);
    await plain.close();
    const page = await open(fields, { brands: 'set' });
    for (const selector of typed) expect(await style(page, selector, 'color')).toBe('rgb(0, 0, 0)');
    await page.close();
  }, 30_000);
});

describe('the room of a window\'s top', () => {
  const window = (props: Record<string, unknown>) => one('overlay', { open: true, modal: false, label: 'Panel', ...props }, { slots: { top: [one('text', {}, { text: { text: 'Title' } })], body: [one('text', {}, { text: { text: 'Body' } })] } });
  const room = async (props: Record<string, unknown>) => {
    const page = await open([window(props)]);
    const found = [await style(page, '[data-ir-part=top]', 'padding-bottom'), await style(page, '[data-ir-part=top]', 'padding-right'), await style(page, '[data-ir-part=top]', 'padding-left')];
    await page.close();
    return found;
  };

  test('is the shared step unless the top names its own below or at the end of its lines', async () => {
    const plain = await room({});
    const own = await room({ toppaddingend: '6', toppaddinginlineend: '8' });
    expect(own[2]).toBe(plain[2]!);
    expect(own[0]).not.toBe(plain[0]!);
    expect(parseFloat(own[1]!)).toBeGreaterThan(parseFloat(plain[1]!));
  }, 30_000);
});

describe('a table caption and a mark', () => {
  const word = one('text', {}, { text: { text: 'A' } });
  const table = (props: Record<string, unknown>) => one('table', props, { text: { caption: 'Cap' }, slots: { headers: [word], cells: [word] } });

  test('the room beside a caption is as before unless the brand names it', async () => {
    const plain = await open([table({}), table({ captionplace: 'below' })]);
    expect(await style(plain, 'ir-table:nth-of-type(1) caption', 'padding-bottom')).toBe('0px');
    expect(await style(plain, 'ir-table:nth-of-type(2) caption', 'padding-top')).not.toBe('10px');
    await plain.close();
    const page = await open([table({}), table({ captionplace: 'below' })], { brands: 'set' });
    expect(await style(page, 'ir-table:nth-of-type(1) caption', 'padding-bottom')).toBe('10px');
    expect(await style(page, 'ir-table:nth-of-type(2) caption', 'padding-top')).toBe('10px');
    await page.close();
  }, 30_000);

  test('a highlight takes a leading step', async () => {
    const page = await open([one('highlight', {}, { text: { text: 'Found' } }), one('highlight', { leading: 'loose' }, { text: { text: 'Found' } })]);
    expect(await style(page, 'ir-highlight:nth-of-type(2) mark', 'line-height')).not.toBe(await style(page, 'ir-highlight:nth-of-type(1) mark', 'line-height'));
    await page.close();
  }, 30_000);
});

test('a picture may be a square at a step of the icon scale', async () => {
  const dot = (iconsize: string) => one('image', { iconsize, picture: { src: '/none.png', alt: 'Red', width: 200, height: 100 } });
  const page = await open([dot('tiny'), dot('large')]);
  const [small, large] = [await box(page, 'ir-image:nth-of-type(1) img'), await box(page, 'ir-image:nth-of-type(2) img')];
  expect(small.width).toBe(small.height);
  expect(large.width).toBe(large.height);
  expect(large.width).toBeGreaterThan(small.width);
  await page.close();
}, 30_000);

test("a field's own label takes the brand's line height", async () => {
  const fields = [
    one('text-field', { name: 't' }, { text: { label: 'Name' } }),
    one('text-field', { name: 'w', labelplace: 'within' }, { text: { label: 'Inside' } }),
    one('text-area', { name: 'a' }, { text: { label: 'Note' } }),
    one('select', { name: 's' }, { text: { label: 'Size' }, slots: { options: [option('A')] } }),
    one('segment-field', { name: 'd' }, { text: { label: 'Day', emptylabel: 'Empty' } }),
    one('field-label', {}, { text: { label: 'Alone' } }),
  ];
  const ratios = (page: Page) => page.$$eval('label', all => all.map(each => parseFloat(getComputedStyle(each).lineHeight) / parseFloat(getComputedStyle(each).fontSize)));
  const plain = await open(fields);
  for (const ratio of await ratios(plain)) expect(ratio).not.toBe(2);
  await plain.close();
  const page = await open(fields, { brands: 'set' });
  expect(await ratios(page)).toEqual(Array<number>(fields.length).fill(2));
  await page.close();
}, 30_000);

describe('one state of a control in a tone', () => {
  const words = { label: 'Go' };
  const danger = (more: Record<string, unknown> = {}) => one('button', { emphasis: 'secondary', tone: 'danger', ...more }, { text: words });

  test('a toned button keeps its tone under a pointer only where the brand says so', async () => {
    for (const [brands, kept] of [[undefined, false], ['set', true]] as const) {
      const page = await open([danger()], brands === undefined ? {} : { brands });
      const rest = await style(page, 'ir-button button', 'color');
      await page.hover('ir-button button');
      await page.waitForTimeout(400);
      expect((await style(page, 'ir-button button', 'color')) === rest).toBe(kept);
      await page.close();
    }
  }, 30_000);

  test('a wrong box that is not ticked takes a fill only where the brand names one', async () => {
    const boxes = [one('checkbox', { name: 'a', drawn: true }, { text: words })];
    for (const [brands, want] of [[undefined, false], ['set', true]] as const) {
      const page = await open(boxes, brands === undefined ? {} : { brands });
      await page.$eval('input', input => input.setAttribute('aria-invalid', 'true'));
      expect((await style(page, 'input', 'background-color')) === 'rgb(253, 236, 236)').toBe(want);
      await page.close();
    }
  }, 30_000);

  test('a chosen chip may be outlined or washed, a chosen tab toned, and a hue handle shows its hue', async () => {
    const chip = (more: Record<string, unknown>) => one('checkbox', { name: 'c', look: 'chip', checked: true, ...more }, { text: words });
    const page = await open([chip({ chosentone: 'danger' }), chip({ chosentone: 'danger', chosenlook: 'outline' }), chip({ chosenwash: 'action' }), one('colour-area', { shape: 'ring', value: '#00ff00' }, { text: { label: 'Hue' } })]);
    const label = (n: number, property: string) => style(page, `ir-checkbox:nth-of-type(${n}) label`, property);
    expect(await label(2, 'background-color')).toBe('rgba(0, 0, 0, 0)');
    expect(await label(2, 'color')).toBe(await label(1, 'background-color'));
    expect(await label(3, 'background-color')).not.toBe(await label(1, 'background-color'));
    expect(await style(page, '[data-ir-thumb]', 'background-color')).toBe('rgb(0, 255, 0)');
    await page.close();
  }, 30_000);
});
