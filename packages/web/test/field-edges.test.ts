import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Edges, labels, ends and notes of a field (record 0192), in Chromium. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET = { '--max-width-regular': '250px', '--text-small': '0.875rem', '--button-size': '0.875rem', '--small-leading': '1.43', '--small-tracking': '0.02em', '--reason-place': 'beside', '--extent-sm': '120px' };

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let plainSheet: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'field-edges-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  Object.assign(site.brands['a'] ?? {}, SET);
  plainSheet = brandStylesheet(definition);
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

describe('field faults', () => {
  test('a reset puts a one-line field back to its start value', async () => {
    const page = await open([form(one('text-field', { name: 'n', value: 'start' }, { text: { label: 'Name' } }), button('Reset', { resets: true }))]);
    await page.fill('ir-text-field input', 'typed');
    await page.click('button[type=reset]');
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>('ir-text-field input')!.value === 'start');
    await page.close();
  }, 30_000);

  test('a field-label beside an unseen label names the field once', async () => {
    const page = await open([one('row', {}, { slots: { items: [one('field-label', { for: 'w' }, { text: { text: 'Width' } }), one('text-field', { name: 'w', field: 'w', labelunseen: true }, { text: { label: 'Width' } })] } })]);
    expect(await run<number>(page, "document.getElementById('w').labels.length")).toBe(1);
    await page.getByRole('textbox', { name: 'Width', exact: true }).waitFor();
    await page.dblclick('ir-field-label label');
    expect(await run<string>(page, 'document.activeElement.id')).toBe('w');
    await page.close();
  }, 30_000);

  test("a disabled select's arrow stays in the middle of the select", async () => {
    const page = await open([one('field-label', { for: 's' }, { text: { text: 'Size' } }), one('select', { name: 's', field: 's', disabled: true }, { text: { reason: 'Not yet' }, slots: { options: [option('A')] } })]);
    const [select, arrow] = [await box(page, 'ir-select select'), await box(page, 'ir-select [data-ir-icon]')];
    expect(Math.abs(select.y + select.height / 2 - (arrow.y + arrow.height / 2))).toBeLessThan(2);
    await page.close();
  }, 30_000);

  test('two buttons at the end of a tiny number field leave room for the digits', async () => {
    const page = await open([one('number-field', { name: 'n', field: 'n', maxwidth: 'tiny' }, { text: { label: 'Count' }, slots: { end: [button('Less'), button('More')] } })]);
    expect((await box(page, 'ir-number-field input')).width).toBeGreaterThan(24);
    await page.close();
  }, 30_000);
});

describe('field settings', () => {
  test('description stands between the label and the box, and is read with the field', async () => {
    const page = await open([one('text-field', { name: 'n' }, { text: { label: 'Name', description: 'As on the card.' } })]);
    const [label, line, input] = [await box(page, 'ir-text-field label'), await box(page, '[data-ir-description]'), await box(page, 'ir-text-field input')];
    expect(line.y).toBeGreaterThan(label.y);
    expect(input.y).toBeGreaterThan(line.y);
    expect(await run<boolean>(page, "document.querySelector('input').getAttribute('aria-describedby').includes(document.querySelector('[data-ir-description]').id)")).toBe(true);
    await page.close();
  }, 30_000);

  test('a label within a filled field lifts inside the box', async () => {
    const page = await open([one('text-field', { name: 'n', look: 'filled', labelplace: 'within', value: 'x' }, { text: { label: 'Name' } })]);
    const [label, input] = [await box(page, 'ir-text-field label'), await box(page, 'ir-text-field input')];
    expect(label.y).toBeGreaterThanOrEqual(input.y - 1);
    await page.close();
  }, 30_000);

  test('characters, markplace, and the symbol of an error', async () => {
    const page = await open([
      one('text-field', { name: 'y', characters: '4' }, { text: { label: 'Year' } }),
      one('field-label', { for: 'f', required: true, markplace: 'start' }, { text: { text: 'Code' } }),
      one('text-field', { name: 'f', field: 'f', labelunseen: true }, { text: { label: 'Code' } }),
      one('field-error', { for: 'f', iconunseen: true }, { text: { text: 'Too short.' } }),
    ]);
    expect((await box(page, 'ir-text-field input')).width).toBeLessThan(120);
    expect(await run<boolean>(page, "document.querySelector('ir-field-label label').firstChild.hasAttribute('data-ir-required')")).toBe(true);
    expect(await run<number>(page, "document.querySelectorAll('ir-field-error [data-ir-icon]').length")).toBe(0);
    await page.close();
  }, 30_000);

  test('atsend says the error only after a send, under its field', async () => {
    const page = await open([form(one('text-field', { name: 'n', field: 'n', required: true }, { text: { label: 'Name' } }), one('field-error', { for: 'n', atsend: true }, { text: { text: 'Say a name.' } }), button('Send', { submits: true }))]);
    expect(await page.textContent('ir-field-error')).toBe('');
    await page.click('button[type=submit]');
    await page.waitForFunction(() => document.querySelector('ir-field-error')!.textContent === 'Say a name.');
    expect(await run<string>(page, 'document.activeElement.id')).toBe('n');
    await page.fill('ir-text-field input', 'A');
    await page.waitForFunction(() => document.querySelector('ir-field-error')!.textContent === '');
    await page.close();
  }, 30_000);

  test('a required set of checkboxes with invalid words asks for one', async () => {
    const page = await open([one('field-group', { required: true }, { text: { legend: 'Days', invalid: 'Tick at least one.' }, slots: { body: [one('checkbox', { name: 'a' }, { text: { label: 'Monday' } }), one('checkbox', { name: 'b' }, { text: { label: 'Tuesday' } })] } })]);
    expect(await run<string>(page, "document.querySelector('input[type=checkbox]').validationMessage")).toBe('Tick at least one.');
    await page.getByLabel('Tuesday').check();
    expect(await run<string>(page, "document.querySelector('input[type=checkbox]').validationMessage")).toBe('');
    await page.close();
  }, 30_000);

  test('a segment field takes a label inside, a button in its edge and the words of its ends', async () => {
    const page = await open([one('segment-field', { name: 's', field: 's', range: true, endsnamed: true, divider: 'arrow', labelplace: 'inside' }, { text: { label: 'Stay', emptylabel: 'Empty', startlabel: 'Start', endlabel: 'End' }, slots: { end: [button('Open')] } })]);
    await page.getByRole('group', { name: 'Stay' }).waitFor();
    expect(await run<boolean>(page, "document.querySelector('[data-ir-field-box] [data-ir-slot=end]') !== null")).toBe(true);
    expect(await run<string>(page, "getComputedStyle(document.querySelector('[data-ir-parts] > div')).opacity")).toBe('0');
    // A label resting in the box takes no presses of its own: one there goes to the field under it.
    await page.click('ir-segment-field label', { force: true });
    expect(await run<string>(page, "getComputedStyle(document.querySelector('[data-ir-parts] > div')).opacity")).toBe('1');
    expect(await page.textContent('[data-ir-end-name]')).toBe('Start');
    await page.close();
  }, 30_000);

  test('slotplace around puts the end under the text area, in one frame', async () => {
    const page = await open([one('text-area', { name: 't', field: 't', slotplace: 'around' }, { text: { label: 'Note' }, slots: { end: [one('text', {}, { text: { text: '0 of 200' } })] } })]);
    const [area, count] = [await box(page, 'ir-text-area textarea'), await box(page, '[data-ir-affix=end]')];
    expect(count.y).toBeGreaterThanOrEqual(area.y + area.height - 1);
    await page.close();
  }, 30_000);

  test('a set that is off ties its one reason to every control in it', async () => {
    const page = await open([one('field-group', { disabled: true }, { text: { legend: 'Days', reason: 'Closed this week.' }, slots: { body: [one('checkbox', { name: 'a' }, { text: { label: 'Monday' } }), button('All')] } })]);
    for (const selector of ['input[type=checkbox]', 'button']) {
      expect(await run<boolean>(page, `(() => { const one = document.querySelector('${selector}'); return one.getAttribute('aria-disabled') === 'true' && one.getAttribute('aria-describedby').includes(document.querySelector('ir-field-group > [data-ir-reason]').id); })()`)).toBe(true);
    }
    expect(await page.locator('[data-ir-reason]').count()).toBe(1);
    await page.close();
  }, 30_000);
});

describe('small words (--small-leading, --small-tracking)', () => {
  const named = ['text-field', 'text-area', 'number-field', 'date-field', 'time-field', 'select'];
  const words = (page: Page, selector: string) => page.$$eval(selector, all => all.map(one => { const { fontSize, lineHeight, letterSpacing } = getComputedStyle(one); return [fontSize, parseFloat(lineHeight).toFixed(2), letterSpacing].join(' '); }));

  test('the label and the description of every field take both', async () => {
    const page = await open([form(...named.map(use => one(use, { name: use, field: use }, { text: { label: 'Name', description: 'More' }, ...(use === 'select' ? { slots: { options: [option('A')] } } : {}) })))], { brands: 'set' });
    for (const selector of ['label', '[data-ir-description]']) expect(await words(page, selector)).toEqual(named.map(() => '14px 20.02 0.28px'));
    await page.close();
  }, 30_000);

  test('the label and the error of a field made of parts, a file field and an editor take the line height too', async () => {
    const page = await open([form(one('segment-field', { name: 'a', field: 'a', holds: 'date' }, { text: { label: 'Day' } }), one('file-field', { name: 'b', field: 'b' }, { text: { label: 'File' } }), one('rich-text-editor', { name: 'c', field: 'c' }, { text: { label: 'Note' } }))], { brands: 'set' });
    // An error is in the page from the start, empty until it is needed.
    const seen = await page.$$eval(':is(ir-segment-field, ir-file-field, ir-rich-text-editor) > :is(label, span[role=alert], div[class*="text-ir-size-small"])', all => all.map(one => [one.parentElement!.localName, one.localName, parseFloat(getComputedStyle(one).lineHeight).toFixed(2)]));
    expect(new Set(seen.map(([name]) => name)).size).toBe(3);
    expect(seen.filter(([, , line]) => line !== '20.02')).toEqual([]);
    expect(seen.some(([, name]) => name === 'span')).toBe(true);
    await page.close();
  }, 30_000);

  test('small text is spaced by it at the screen sizes where it is small, and a tracking step, body words and code are not', async () => {
    const text = (props: Record<string, unknown>) => one('text', props, { text: { text: 'Words' } });
    const body = [text({ size: 'small' }), text({ size: 'small', tracking: 'wide' }), text({}), text({ size: 'small md:body' }), text({ size: 'body md:small' }), one('inline-code', {}, { text: { code: 'x' } })];
    const spaced = (page: Page) => page.$$eval('ir-text > p, ir-inline-code code', all => all.map(each => getComputedStyle(each).letterSpacing));
    const wide = await open(body, { brands: 'set', width: 1000 });
    const [small, step, ...rest] = await spaced(wide);
    expect([small, ...rest]).toEqual(['0.28px', 'normal', 'normal', '0.28px', 'normal']);
    expect(step).not.toBe('0.28px');
    await wide.setViewportSize({ width: 500, height: 600 });
    expect((await spaced(wide)).slice(3, 5)).toEqual(['0.28px', 'normal']);
    await wide.close();
    const plain = await open(body, { width: 1000 });
    expect((await spaced(plain))[0]).toBe('normal');
    expect(plainSheet).not.toContain('--small-tracking,');
    await plain.close();
  }, 30_000);
});

test('a drawn select is as wide as a step, and its list as wide as it or as its words', async () => {
  const pick = (props: Record<string, unknown>) => [one('listbox-select', props, { text: { label: 'Fruit', placeholder: 'Pick' }, slots: { options: [option('A name much longer than the button it is under')] } })];
  const widths = async (props: Record<string, unknown>) => {
    const page = await open(pick(props), { brands: 'set' });
    await page.click('button');
    await page.waitForSelector('ir-card:popover-open');
    await page.waitForTimeout(300);
    const seen = [(await box(page, 'button')).width, (await box(page, 'ir-card')).width];
    await page.close();
    return seen as [number, number];
  };
  expect(await widths({ maxwidth: 'regular' })).toEqual([250, 250]);
  expect(await widths({ boxwidth: 'sm' })).toEqual([120, 120]);
  const [drawn, list] = await widths({ boxwidth: 'sm', listwidth: 'words' });
  expect(drawn).toBe(120);
  expect(list).toBeGreaterThan(250);
  // The browser's own select and a plain button take the step too, in a row as well.
  const page = await open([one('row', {}, { slots: { items: [one('select', { name: 'a', field: 'a', boxwidth: 'sm' }, { text: { label: 'A' }, slots: { options: [option('B')] } }), button('Go', { boxwidth: 'sm' }), button('Go')] } })], { brands: 'set' });
  const [select, wide, own] = await page.$$eval('select, button', all => all.map(each => each.getBoundingClientRect().width));
  expect([select, wide]).toEqual([120, 120]);
  expect(own).toBeLessThan(120);
  await page.close();
}, 60_000);

describe('room by a step on one use', () => {
  const tall = (page: Page, selector: string) => page.$$eval(selector, all => all.map(each => { const { lineHeight } = getComputedStyle(each); return [Math.round(each.getBoundingClientRect().height * 100) / 100, Math.round(parseFloat(lineHeight) * 100) / 100]; }));
  /** Every part is as tall as a line of its words and the room, and never under 24px. */
  const held = async (page: Page, selector: string, step: string) => {
    const room = parseFloat(await page.evaluate(name => { const probe = document.body.appendChild(document.createElement('div')); probe.style.width = `var(--space-${name})`; const { width } = getComputedStyle(probe); probe.remove(); return width; }, step));
    const seen = await tall(page, selector);
    expect(seen.length).toBeGreaterThan(0);
    for (const [height, line] of seen as [number, number][]) expect([step, height]).toEqual([step, expect.closeTo(Math.max(24, line + room * 2), 0)]);
  };
  const parts: readonly (readonly [string, string, (props: Record<string, unknown>) => Record<string, unknown>])[] = [
    ['tabs', 'button', props => one('row', { look: 'tabs', ...props }, { slots: { items: [button('One'), button('Two')] } })],
    ['segments', 'label', props => one('row', { look: 'segments', ...props }, { slots: { items: [one('radio', { name: 'r', value: 'a' }, { text: { label: 'A' } }), one('radio', { name: 'r', value: 'b' }, { text: { label: 'B' } })] } })],
    ['pages', 'a', props => one('list', { look: 'pages', ...props }, { slots: { items: [one('link', { to: '/' }, { text: { label: '1' } })] } })],
    ['options of a drawn select', 'ir-option', props => one('listbox-select', props, { text: { label: 'Fruit', placeholder: 'Pick' }, slots: { options: [option('A')] } })],
    ['menu rows', 'button', props => one('stack', { look: 'menu', ...props }, { slots: { items: [button('Open')] } })],
  ];
  for (const [name, selector, draw] of parts) {
    test(`${name} are as tall as their words and the room a use asks for`, async () => {
      for (const step of ['0', '1', '3']) {
        const page = await open([draw({ itempadding: step })], { brands: 'set' });
        if (selector === 'ir-option') await page.click('button');
        await held(page, selector, step);
        await page.close();
      }
    }, 30_000);
  }

  test('a toggle button and a compact button take room above and below', async () => {
    const page = await open([one('toggle-button', { paddingblock: '4' }, { text: { label: 'Bold' } }), button('Chip', { density: 'compact', paddingblock: '1-5' })], { brands: 'set' });
    const [[toggle, line], [chip, words]] = (await tall(page, 'button')) as [[number, number], [number, number]];
    expect(toggle).toBeGreaterThanOrEqual(line + 32);
    expect(chip).toBeGreaterThanOrEqual(words + 12);
    expect(chip).toBeLessThan(words + 16);
    await page.close();
  }, 30_000);

  test('an underlined field stands flush with its words, and a label inside follows', async () => {
    const page = await open([...['text-field', 'text-area', 'number-field', 'date-field', 'time-field', 'select'].map(use => one(use, { name: use, field: use, look: 'underlined', fieldpadding: '0', ...(use === 'text-field' ? { labelplace: 'inside' } : {}) }, { text: { label: 'Name' }, ...(use === 'select' ? { slots: { options: [option('A')] } } : {}) })), one('text-field', { name: 'own', field: 'own' }, { text: { label: 'Own' } })], { brands: 'set' });
    const sides = await page.$$eval('input, textarea, select', all => all.map(each => getComputedStyle(each).paddingInlineStart));
    expect(sides.slice(0, -1)).toEqual(['0px', '0px', '0px', '0px', '0px', '0px']);
    expect(sides.at(-1)).not.toBe('0px');
    expect((await box(page, 'label')).x).toBeCloseTo((await box(page, 'input')).x, 0);
    await page.close();
  }, 30_000);

  test('the line of an underlined field is the one the brand sets for its state, and no other field takes it', async () => {
    const uses = ['text-field', 'text-area', 'number-field', 'date-field', 'time-field', 'select'];
    const given = (use: string, look?: string) => one(use, { name: `${use}-${look}`, field: use, ...(look === undefined ? {} : { look }), ...(use === 'select' ? { options: [{ value: 'a', label: 'A' }] } : {}) }, { text: { label: 'Words' } });
    const page = await open([...uses.map(use => given(use, 'underlined')), given('text-field')], { brands: 'set' });
    await page.addStyleTag({ content: '*{transition:none!important} [data-brand]{--field-underline-line:#55607a;--field-underline-focus:#2447f9}' });
    const line = (at: number): Promise<string> =>
      page.evaluate(index => {
        const control = document.querySelectorAll('input:not([type=hidden]), textarea, select')[index] as HTMLElement;
        return getComputedStyle(control.closest('[data-ir-field-box]') ?? control).borderBottomColor;
      }, at);
    for (const at of uses.keys()) {
      expect(await line(at)).toBe('rgb(85, 96, 122)');
      await page.locator('input:not([type=hidden]), textarea, select').nth(at).focus();
      expect(await line(at)).toBe('rgb(36, 71, 249)');
    }
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    expect(await line(uses.length)).not.toBe('rgb(85, 96, 122)');
    await page.close();
  }, 30_000);

  test('the parts of a date, a row of a tree, an option and the words of a plot take a letter spacing', async () => {
    const loose = { tracking: 'wide' };
    const uses = (given: object) => [
      one('segment-field', { field: 'day', name: 'day', holds: 'date', ...given }, { text: { label: 'Day' } }),
      one('data-tree', { items: [{ value: 'a', label: 'Row' }], leaficon: 'check', ...given, ...('tracking' in given ? { iconsize: 'small' } : {}) }, { text: { label: 'Tree' } }),
      one('stack', { look: 'options' }, { slots: { items: [one('option', { value: 'a', ...given }, { text: { label: 'A' } })] } }),
      one('plot', { rows: [{ n: 'x', v: 1 }, { n: 'y', v: 2 }], x: 'n', series: [{ value: 'v', name: 'V' }], ...given }, { text: { label: 'Plot' } }),
    ];
    const read = (page: Page) => page.evaluate(() => ['[role=spinbutton]', 'ir-segment-field label', '[role=treeitem] span', 'ir-option', 'ir-plot svg text'].map(one => getComputedStyle(document.querySelector(one)!).letterSpacing));
    const page = await open(uses(loose), { brands: 'a' });
    const set = await read(page);
    const icon = await page.$eval('[role=treeitem] svg', one => one.getBoundingClientRect().width);
    await page.close();
    const plain = await open(uses({}), { brands: 'a' });
    const unset = await read(plain);
    const whole = await plain.$eval('[role=treeitem] svg', one => one.getBoundingClientRect().width);
    await plain.close();
    for (const one of set) expect(parseFloat(one)).toBeGreaterThan(0);
    for (const one of unset) expect(one).toBe('normal');
    expect(icon).toBeLessThan(whole);
  }, 30_000);

  test('a hint takes a tone, an option a weight, and the names of the weekdays both', async () => {
    const page = await open([
      one('field-hint', { for: 'x', tone: 'text' }, { text: { text: 'Help' } }),
      one('stack', { look: 'options' }, { slots: { items: [one('option', { value: 'a', weight: 'bold' }, { text: { label: 'A' } })] } }),
      one('day-grid', { headweight: 'bold', headtone: 'text' }, { text: { label: 'Days' } }),
      one('text', { tone: 'text' }, { text: { value: 'Plain' } }),
    ], { brands: 'a' });
    const [hint, weekday, plain, option] = await page.evaluate(() => ['ir-field-hint p', 'ir-day-grid th', 'ir-text p', 'ir-option'].map(one => { const { color, fontWeight } = getComputedStyle(document.querySelector(one)!); return { color, fontWeight }; }));
    expect(hint!.color).toBe(plain!.color);
    expect(weekday).toEqual({ color: plain!.color, fontWeight: '700' });
    expect(option!.fontWeight).toBe('700');
    await page.close();
  }, 30_000);

  test('the line under a link is as thick as the rule, or as the brand leaves to the typeface', async () => {
    const body = [one('link', { to: '/' }, { text: { label: 'Go' } })];
    const thick = async (sheet?: string) => {
      const page = await open(body, { brands: 'a' });
      if (sheet !== undefined) await page.addStyleTag({ content: sheet });
      const width = await page.$eval('ir-link a', each => getComputedStyle(each).textDecorationThickness);
      const rule = await page.$eval('ir-link a', each => getComputedStyle(each).getPropertyValue('--rule-width').trim());
      await page.close();
      return [width, rule];
    };
    const [width, rule] = await thick();
    expect(width).toBe(rule!);
    expect((await thick('ir-link { --link-line-width: from-font }'))[0]).toBe('from-font');
  }, 30_000);
});
