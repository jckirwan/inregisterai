import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { FILLED_SETTINGS, INVERSE_SETTINGS } from './dark-area-settings.ts';

/** What an atom once wrote on its own `style` and now says with a class (#530), measured in Chromium with the stylesheet a release ships. */

const ROOT = join(import.meta.dir, '..', '..', '..');
let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let page: Page;

const words = (text: string): object => ({ use: 'text', text: { text } });
const field = (name: string, props: object): object => ({ use: 'text-field', props: { name, ...props }, text: { label: name } });
/** A picked card, which gives every atom straight in it other colours: a class must still win over that, as a style did. */
const COMPOSITION = [
  { use: 'bar', props: { hug: true, stick: 'bottom' }, slots: { body: [words('bar')] } },
  { use: 'card', props: { emphasis: 'picked' }, text: { label: 'picked' }, slots: { body: [
    { use: 'stack', props: { wash: 'action' }, slots: { items: [words('filled')] } },
    { use: 'stack', props: { wash: 'action', surface: 'inverse' }, slots: { items: [words('inverse')] } },
    field('usual', {}),
    field('bare', { look: 'bare' }),
    field('underlined', { look: 'underlined' }),
  ] } },
  { use: 'text', props: { clamp: 3, keeplines: true }, text: { text: 'lines' } },
  { use: 'row', slots: { items: [{ use: 'stack', slots: { items: [{ use: 'row', container: true, slots: { items: [words('contained')] } }, { use: 'row', slots: { items: [words('own')] } }] } }] } },
  { use: 'checkbox', props: { tone: 'action' }, text: { label: 'action' } },
  { use: 'checkbox', props: { tone: 'danger' }, text: { label: 'danger' } },
  { use: 'checkbox', text: { label: 'plain' } },
  { use: 'columns', props: { proportions: '1:2', stick: 'first', split: 'sm' }, slots: { items: [words('kept'), words('rest')] } },
  { use: 'columns', props: { proportions: '1:2', stick: 'last', split: 'lg' }, slots: { items: [words('rest'), words('kept from lg')] } },
  { use: 'table', props: { stickyheads: true }, text: { caption: 'rows' }, slots: { headers: [words('head')], cells: [words('cell')] } },
  { use: 'stack', props: { look: 'menu' }, slots: { items: [{ use: 'button', props: { emphasis: 'primary' }, text: { label: 'row' } }] } },
  { use: 'stack', props: { look: 'options' }, slots: { items: [{ use: 'option', props: { value: 'one' }, text: { label: 'one' } }] } },
  { use: 'stack', props: { look: 'label-raised' }, slots: { items: [words('name'), { use: 'button', text: { label: 'raised' } }] } },
  { use: 'stack', props: { look: 'label-resting' }, slots: { items: [words('name'), { use: 'button', text: { label: 'resting' } }] } },
  // The button may stand in a row with what comes after it, as in `listbox-select`.
  { use: 'stack', props: { look: 'label-resting', gap: 1 }, slots: { items: [words('name'), { use: 'row', slots: { items: [{ use: 'button', text: { label: 'resting in a row' } }] } }] } },
  field('code', { boxes: true, maxlength: 4, disabled: true }),
  // A note in the part that is read aloud, as in `toast`.
  { use: 'stack', props: { look: 'notices' }, slots: { items: [{ use: 'stack', slots: { items: [{ use: 'card', props: { emphasis: 'overlay' }, slots: { body: [words('note')] } }] } }] } },
];

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'styles-as-classes-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  // A picked card swaps nothing until a brand gives chosen words.
  const site = structuredClone(definition);
  Object.assign(site.brands['a'] ?? {}, { '--chosen-surface': '#111a33', '--chosen-text': '#ffffff' });
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brands.css': brandStylesheet(site) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const path = new URL(request.url).pathname;
      if (path === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[path];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Classes</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
  page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition: COMPOSITION });
  await page.waitForSelector('ir-table th', { state: 'attached' });
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const read = (selector: string, ...names: string[]): Promise<string[]> => page.$eval(selector, (element, asked) => asked.map(name => getComputedStyle(element).getPropertyValue(name)), names);
/** What the brand's own setting is, as a browser works it out where the brand is set. */
const brand = (name: string): Promise<string> => page.evaluate(asked => getComputedStyle(document.documentElement).getPropertyValue(asked), name);

describe('what an atom said in its style, a class says (#530)', () => {
  test('only what is measured, counted or a word is left in a style', async () => {
    const styled = await page.$$eval('[data-ir-page] [style]', all => all.flatMap(one => [...(one as HTMLElement).style].map(name => `${one.closest('[data-ir-atom]')?.localName} ${name}`)));
    expect([...new Set(styled)].sort()).toEqual(['ir-columns --ir-split', 'ir-table --ir-col-1', 'ir-table --ir-table-cols', 'ir-table --ir-table-head', 'ir-text-field --ir-pitch', 'ir-text-field width']);
  });

  test('a filled stack and an inverse one hand on their own two colours, in a picked card too', async () => {
    const [text, surface, disabled] = await read('ir-stack[wash]:not([surface])', '--color-text', '--color-surface', '--color-disabled');
    expect([text, surface, disabled]).toEqual([await brand('--wash-action-text'), await brand('--wash-action'), await brand('--wash-action-text')]);
    // A surface takes the place of the wash: none of the wash's colours is left, not even the one a panel says nothing of.
    const [words, panel, off] = await read('ir-stack[surface=inverse]', '--color-text', '--color-surface', '--color-disabled');
    expect([words, panel, off]).toEqual([await brand('--inverse-text'), await brand('--inverse-panel'), await brand('--color-disabled')]);
    expect(Object.keys(INVERSE_SETTINGS).length).toBeGreaterThan(40);
    expect(Object.keys(FILLED_SETTINGS).length).toBeGreaterThan(35);
  });

  test('a picked card does point what it holds at its own colours', async () => {
    expect(await read('ir-text-field[name=usual]', '--color-text', '--field-line')).toEqual([await brand('--chosen-text'), await brand('--chosen-text')]);
    expect((await read('ir-text-field[name=usual]', '--field-surface'))[0]).not.toBe(await brand('--field-surface'));
  });

  test("a field's look wins over what a picked card points it at", async () => {
    expect(await read('ir-text-field[look=bare]', '--field-surface', '--field-line')).toEqual(['transparent', 'transparent']);
    expect(await read('ir-text-field[look=underlined]', '--field-surface', '--radius-control')).toEqual(['transparent', '0px']);
  });

  test('room is kept for every line of a clamp', async () => {
    const [least, line] = await read('ir-text[keeplines] > p', 'min-height', 'line-height');
    expect(Number.parseFloat(least as string)).toBeCloseTo(3 * Number.parseFloat(line as string), 0);
  });

  test('an atom a page makes a size container is one inside a row, where one that asks for itself is not', async () => {
    expect(await read('ir-row[data-ir-container]', 'container-type')).toEqual(['inline-size']);
    expect(await read('ir-row ir-stack > ir-row:not([data-ir-container])', 'container-type')).toEqual(['normal']);
  });

  test('a tick in the action tone is filled as a tick with no tone is, and another tone in its own', async () => {
    const plain = await read('ir-checkbox:not([tone]) input', 'accent-color');
    expect(plain[0]).not.toBe('auto');
    expect(await read('ir-checkbox[tone=action] input', 'accent-color')).toEqual(plain);
    expect(await read('ir-checkbox[tone=danger] input', 'accent-color')).not.toEqual(plain);
  });

  test('a column, a head and a bar stand where they did', async () => {
    const root = (value: string): Promise<void> => page.evaluate(room => document.documentElement.style.setProperty('--ir-bar-top', room), value);
    await root('37px');
    expect(await read('ir-columns > :first-child', 'position', 'top')).toEqual(['sticky', '37px']);
    expect(await read('ir-table th', 'position', 'top')).toEqual(['sticky', '37px']);
    await root('0px');
    expect(await read('ir-bar', 'position', 'bottom', 'margin-right')).toEqual(['sticky', '0px', '0px']);
  });

  test('a column is kept in view from the screen size its columns split at', async () => {
    const column = 'ir-columns[split=lg] > :last-child';
    expect(await read(column, 'position', 'align-self', 'top')).toEqual(['sticky', await page.$eval('ir-columns[split=sm] > :first-child', one => getComputedStyle(one).alignSelf), '0px']);
    expect(await read(column, 'align-self')).not.toEqual(['auto']);
    await page.setViewportSize({ width: 1000, height: 720 });
    expect(await read(column, 'position')).toEqual(['static']);
    expect(await read('ir-columns[split=sm] > :first-child', 'position')).toEqual(['sticky']);
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('each box of a code that is off has the grey of what is off', async () => {
    expect(await read('ir-text-field[boxes] [data-ir-code] > span', '--field-line', 'border-top-style')).toEqual([await brand('--color-disabled'), 'dashed']);
    expect(await read('ir-text-field[boxes] [data-ir-code]', 'container-type')).toEqual(['inline-size']);
  });

  test('a menu draws its buttons as rows, and a list of options its options', async () => {
    const wide = (selector: string): Promise<number> => page.$eval(selector, element => element.getBoundingClientRect().width);
    const row = 'ir-stack[look=menu] button';
    expect(await read(row, 'display', 'background-color', 'border-top-width', 'text-align', 'font-weight')).toEqual(['flex', 'rgba(0, 0, 0, 0)', '0px', 'start', '400']);
    // A browser may report flex-start by another name, so this holds only that the words are not centred, as a button's are.
    expect(await read(row, 'justify-content')).not.toEqual(['center']);
    expect(await wide(row)).toBe(await wide('ir-stack[look=menu]'));
    await page.hover(row);
    const [under] = await read(row, 'background-color');
    expect(under).not.toBe('rgba(0, 0, 0, 0)');
    await page.mouse.move(0, 0);
    // An option hides itself until a list's behaviour takes it on and shows it (0055), so the test does that part.
    await page.$eval('ir-stack[look=options] ir-option', option => {
      option.setAttribute('data-ir-listed-by', 'test');
      (option as HTMLElement).hidden = false;
    });
    await page.hover('ir-stack[look=options] ir-option');
    expect(await read('ir-stack[look=options] ir-option', 'display', 'cursor', 'background-color')).toEqual(['flex', 'pointer', under as string]);
    await page.mouse.move(0, 0);
  });

  test('a name lies over the box after it: resting on its words, or raised on its edge', async () => {
    const name = (look: string): Promise<string[]> => read(`ir-stack[look=label-${look}] > ir-text`, 'position', 'pointer-events', 'translate', 'scale');
    expect(await name('raised')).toEqual(['absolute', 'none', '0px -50%', '0.75']);
    expect(await name('resting')).toEqual(['absolute', 'none', '0px -50%', 'none']);
    expect(await read('ir-stack[look=label-resting] button > span', 'opacity')).toEqual(['0']);
    expect(await read('ir-stack[look=label-resting] > ir-row button > span', 'opacity')).toEqual(['0']);
    expect(await read('ir-stack[look=label-raised] button > span', 'opacity')).toEqual(['1']);
  });

  test('a note is as wide as the corner it stands in, one part down too', async () => {
    const [corner] = await read('ir-stack[look=notices]', 'width');
    expect(Number.parseFloat(corner ?? '')).toBeGreaterThan(300);
    expect(await read('ir-stack[look=notices] > ir-stack > ir-card', 'width')).toEqual([corner ?? '']);
  });
});
