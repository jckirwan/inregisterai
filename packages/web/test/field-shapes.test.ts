import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { applyOverlay, check } from '../../check/src/index.ts';
import type { Overlay } from '../../check/src/index.ts';
import { generate } from '../../generate/src/index.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The shapes of fields (0234, 0235) and their faults, each seen in Chromium with the release's own stylesheet. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const recipe = (name: string): unknown[] => readdirSync(join(ROOT, 'recipes', name, 'blocks')).map(file => JSON.parse(readFileSync(join(ROOT, 'recipes', name, 'blocks', file), 'utf8')) as unknown);

const words = { l: 'Label', w: 'Wrong', p: 'Pick', s: 'Show', apple: 'Apple', cherry: 'Cherry', sweet: 'Sweet', r: 'results', one: 'result', long: 'one two three four five six seven eight nine ten one two three four five six seven eight nine ten one two three four five six seven eight nine ten one two three four five six seven eight nine ten one two three four five six seven eight nine ten one two three four five six seven eight nine ten one two three four five six' };
const option = (value: string, more: object = {}) => ({ option: { value, label: `#${value}`, ...more } });
const page = (name: string, composition: unknown[]) => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'A case.', composition });
const text = (...names: string[]) => Object.fromEntries(names.map(name => [name, { shape: 'plain', required: true, purpose: name }]));

const PAGES = [
  page('shapes-page', [
    { stack: { gap: 4, children: [
      { 'text-area': { name: 'rows', field: 'rows', label: '#l', rows: 4 } },
      { 'text-area': { name: 'most', field: 'most', label: '#l', maxrows: 2, value: words.long } },
      { 'text-field': { name: 'joined', label: '#l', boxes: true, digits: true, maxlength: 6, joined: true, invalid: '#w' } },
      { 'text-field': { name: 'apart', label: '#l', boxes: true, digits: true, maxlength: 6, boxgap: 6, invalid: '#w' } },
      { row: { items: [{ 'text-field': { name: 'narrow', label: '#l', labelunseen: true, boxes: true, digits: true, maxlength: 6, boxwidth: 'md', invalid: '#w' } }] } },
      { 'text-field': { name: 'secret', field: 'secret', label: '#l', labeltone: 'danger', kind: 'password', value: 'sesame', invalidtone: 'danger' } },
      { 'field-error': { for: 'secret', text: '#w' } },
      { 'listbox-select': { multiple: true, chips: true, chosen: ['apple', 'cherry'], label: '#l', placeholder: '#p', options: [option('apple'), option('cherry')] } },
      { 'listbox-select': { framed: true, value: 'apple', label: '#l', placeholder: '#p', options: [option('apple')], end: [{ busy: { label: '#w' } }] } },
    ] } },
  ]),
  page('typed-page', [
    { form: { name: 'f', children: [
      { 'text-field': { name: 'money', label: '#l', format: 'money', currency: 'NZD', invalid: '#w' } },
      { 'text-field': { name: 'percent', label: '#l', format: 'percent', step: 5, invalid: '#w' } },
      { 'text-field': { name: 'colour', label: '#l', mask: "'#'******", maskletters: 'abcdef', restore: true, invalid: '#w' } },
      { 'text-area': { name: 'tokens', field: 'tokens', label: '#l', signs: '\\#', signlook: 'tokens', handle: 'box' } },
    ] } },
  ]),
  page('list-page', [
    { stack: { children: [
      { combobox: { name: 'fruit', label: '#l', result: '#one', results: '#r', options: [option('apple', { content: [{ text: { text: '#sweet' } }] }), option('cherry')] } },
      { 'text-area': { name: 'note', field: 'note', label: '#l', handle: 'note' } },
      { stack: { behaviours: [{ mentions: { field: '@handle.note' } }], children: [{ button: { label: '#cherry', value: 'Cherry' } }] } },
    ] } },
  ]),
  page('date-page', [{ 'case-date': { l: '#l', p: '#p' } }]),
];
const CASE_DATE = {
  name: 'case-date', level: 'block', kind: 'composition', purpose: 'A case.', text: text('l', 'p'),
  local: { open: { shape: 'boolean', start: false, purpose: 'Shown.' } },
  composition: [{ stack: { children: [
    { 'text-field': { name: 'day', field: 'day', label: '@text.l', handle: 'field', behaviours: [{ disclose: { open: '@local.open', panel: '@handle.panel', escape: true } }], 'on expand': { set: { 'local.open': '@event.open' } } } },
    { card: { handle: 'panel', label: '@text.p', behaviours: [{ dismiss: { active: '@local.open', besides: '@handle.field' } }], 'on dismiss': { set: { 'local.open': false } }, children: [{ button: { label: '@text.p' } }] } },
  ] } }],
};

const overlay = { entries: [...['listbox-select', 'combobox'].flatMap(recipe), CASE_DATE, ...PAGES], words: { en: words, es: words, fr: words } } as unknown as Overlay;
const definition = applyOverlay(loadDefinition(join(ROOT, 'definition')), overlay, join(ROOT, 'recipes', 'field-shapes.json'));

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
const errors: string[] = [];

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'field-shapes-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'field-shapes-entry.ts'), '--target=browser', '--splitting', `--outdir=${out}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  writeFileSync(join(out, 'definition.json'), generate(definition).find(file => file.path === 'web/definition.json')?.content as string);
  const sheets: Record<string, string> = { '/atoms.css': await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder))), '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      if (pathname.endsWith('.js') || pathname === '/definition.json') return new Response(Bun.file(join(out, pathname)));
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Fields</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"></head><body><script type="module" src="/field-shapes-entry.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(name: string): Promise<Page> {
  const opened = await browser.newPage();
  opened.on('pageerror', error => errors.push(error.message));
  await opened.goto(`http://localhost:${server.port}/${name}`);
  await opened.waitForSelector('body[data-ready]', { state: 'attached' });
  await opened.waitForTimeout(200);
  return opened;
}

const value = (on: Page, name: string): Promise<string> => on.$eval(`input[name="${name}"], textarea[name="${name}"]`, field => (field as HTMLInputElement).value);

test('the cases pass the check', () => {
  expect(check(definition).filter(problem => problem.severity === 'error')).toEqual([]);
});

describe('the faults', () => {
  test('a text area has its count of lines, and no more than its most', async () => {
    const seen = await (await open('shapes-page')).$$eval('textarea', areas => areas.map(area => ({ tall: area.getBoundingClientRect().height, line: parseFloat(getComputedStyle(area).lineHeight), over: area.scrollHeight > area.clientHeight })));
    expect(seen[0]!.tall).toBeGreaterThan(seen[0]!.line * 4);
    expect(seen[1]!.tall).toBeLessThan(seen[1]!.line * 4);
    expect(seen[1]!.over).toBe(true);
  });

  test('a code in boxes is joined, spaced and as wide as it is told', async () => {
    const seen = await (await open('shapes-page')).$$eval('[data-ir-code]', codes => codes.map(code => {
      const [first, second] = [...code.querySelectorAll('span')].map(box => box.getBoundingClientRect());
      return { gap: Math.round(second!.left - first!.right), wide: Math.round(code.getBoundingClientRect().width) };
    }));
    expect(seen[0]!.gap).toBe(0);
    expect(seen[1]!.gap).toBeGreaterThan(8);
    expect(seen[2]!.wide).toBeGreaterThan(0);
  });

  test('a wrong field with invalidtone draws its words in the danger colour, and its label takes its tone', async () => {
    const seen = await (await open('shapes-page')).$eval('#secret', field => {
      const label = (field as HTMLInputElement).labels![0]!;
      // The same colour may be written two ways, so each is read back from a canvas.
      const context = document.createElement('canvas').getContext('2d')!;
      const rgb = (element: Element): string => {
        context.fillStyle = getComputedStyle(element).color;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data].join();
      };
      return { words: rgb(field), label: rgb(label), error: rgb(document.querySelector('ir-field-error p')!) };
    });
    expect(seen.words).toBe(seen.error);
    expect(seen.label).toBe(seen.error);
  });

  test('a double press on a field’s own label keeps focus in the field', async () => {
    const on = await open('shapes-page');
    await on.dblclick('label[for="secret"]');
    expect(await on.evaluate(() => document.activeElement?.id)).toBe('secret');
  });

  test('Backspace after the space of a new mention takes the whole of it', async () => {
    const on = await open('list-page');
    await on.click('textarea');
    await on.keyboard.type('hi @Ch');
    await on.keyboard.press('Enter');
    await on.keyboard.press('Backspace');
    await on.keyboard.press('Backspace');
    expect(await value(on, 'note')).toBe('hi ');
  });
});

describe('the drawn list', () => {
  test('draws what is picked as chips, still heard as words', async () => {
    const on = await open('shapes-page');
    expect(await on.$$eval('[data-ir-chips] > span', chips => chips.map(chip => chip.textContent))).toEqual(['Apple', 'Cherry']);
    expect(await on.getByRole('combobox').first().textContent()).toContain('Apple');
  });

  test('has one field’s edge round it and what is in end', async () => {
    const seen = await (await open('shapes-page')).$eval('ir-row[look="field"]', row => ({ edge: getComputedStyle(row).borderTopWidth, inner: getComputedStyle(row.querySelector('button')!).borderTopColor, busy: row.querySelector('ir-busy') !== null }));
    expect(seen).toEqual({ edge: '2px', inner: 'rgba(0, 0, 0, 0)', busy: true });
  });

  test('a row a site draws is looked at, and the option is still named and picked by its words', async () => {
    const on = await open('list-page');
    await on.click('input[name="fruit"]');
    await on.keyboard.type('App');
    const row = on.getByRole('option', { name: 'Apple' });
    const box = (await row.boundingBox())!;
    await on.mouse.click(box.x + 20, box.y + box.height / 2);
    expect(await value(on, 'fruit')).toBe('Apple');
    expect(await on.$eval('ir-option ir-text', drawn => (drawn as HTMLElement).inert)).toBe(true);
  });
});

describe('typed words', () => {
  test('money and a percent carry their sign, send the number and step', async () => {
    const on = await open('typed-page');
    await on.fill('input[name="money"]', '');
    await on.click('input[name="money"]');
    await on.keyboard.type('1234.5');
    await on.keyboard.press('Tab');
    expect(await value(on, 'money')).toMatch(/\$1,234\.50$/);
    await on.keyboard.type('45');
    await on.keyboard.press('ArrowUp');
    expect(await value(on, 'percent')).toBe('50%');
    expect(await on.$eval('form', form => [...new FormData(form as HTMLFormElement)].slice(0, 2))).toEqual([['money', '1234.50'], ['percent', '50']]);
  });

  test('a mask holds a literal mark, and an unfinished one is put back', async () => {
    const on = await open('typed-page');
    await on.click('input[name="colour"]');
    await on.keyboard.type('#ff00aa');
    await on.keyboard.press('Tab');
    await on.click('input[name="colour"]');
    await on.keyboard.press('End');
    await on.keyboard.press('Backspace');
    await on.keyboard.press('Tab');
    expect(await value(on, 'colour')).toBe('#ff00aa');
  });

  test('a signed word is one piece once it is left, and letters while it is typed', async () => {
    const on = await open('typed-page');
    await on.click('textarea');
    await on.keyboard.type('see #tagg');
    await on.keyboard.press('Backspace');
    expect(await value(on, 'tokens')).toBe('see #tag');
    await on.keyboard.type(' ');
    await on.keyboard.press('Backspace');
    await on.keyboard.press('Backspace');
    expect(await value(on, 'tokens')).toBe('see ');
  });
});

describe('a field that opens its own dialog', () => {
  test('opens on a press and the Down arrow, and gives focus back', async () => {
    const on = await open('date-page');
    const field = on.getByRole('combobox', { name: 'Label' });
    await field.click();
    expect(await field.getAttribute('aria-expanded')).toBe('true');
    expect(await on.getByRole('dialog').isVisible()).toBe(true);
    await on.keyboard.press('ArrowDown');
    expect(await on.evaluate(() => document.activeElement?.tagName)).toBe('BUTTON');
    await on.keyboard.press('Escape');
    expect(await field.getAttribute('aria-expanded')).toBe('false');
    expect(await on.evaluate(() => document.activeElement?.tagName)).toBe('INPUT');
  });
});

test('no page said an error', () => {
  expect(errors).toEqual([]);
});
