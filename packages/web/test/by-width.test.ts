import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Layout by width (0102): where things sit at each screen size, room on one side, and which rows are size containers. */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'by-width-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Room</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>body{margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 60_000);

async function open(composition: readonly unknown[], dir: 'ltr' | 'rtl' = 'ltr', frame: 'full' | 'plain' = 'full', width = 1000): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  const card = { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', frame, composition };
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), card);
  if (dir === 'rtl') await page.evaluate(() => document.querySelector('[data-ir-page]')!.setAttribute('dir', 'rtl'));
  return page;
}

const box = async (page: Page, selector: string, n = 0) => (await page.locator(selector).nth(n).boundingBox())!;
const words = (text: string) => ({ use: 'text', text: { text } });
const row = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'row', props, slots: { items } });
const stack = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'stack', props, slots: { items } });
const card = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'card', props, slots: { body: items } });
// This browser names a flex value "flow-end" where the class says "flex-end".
const style = async (page: Page, selector: string, name: string) => (await page.$eval(selector, (element, property) => getComputedStyle(element).getPropertyValue(property), name)).replace('flow-', 'flex-');

describe('a place that changes with the screen', () => {
  const composition = [
    stack([row([words('a')], { spread: 'center lg:start', align: 'end md:center' }), { use: 'text', props: { align: 'center lg:start' }, text: { text: 'Words' } }], { align: 'center lg:start' }),
  ];

  for (const [width, expected] of [
    [500, { justify: 'center', row: 'flex-end', items: 'center', stackWords: 'center', words: 'center' }],
    [800, { justify: 'center', row: 'center', items: 'center', stackWords: 'center', words: 'center' }],
    [1200, { justify: 'flex-start', row: 'center', items: 'normal', stackWords: 'start', words: 'start' }],
  ] as const) {
    test(`is drawn at ${width}px`, async () => {
      const page = await open(composition, 'ltr', 'full', width);
      expect({
        justify: await style(page, 'ir-row', 'justify-content'),
        row: await style(page, 'ir-row', 'align-items'),
        items: await style(page, 'ir-stack', 'align-items'),
        stackWords: await style(page, 'ir-stack', 'text-align'),
        words: await style(page, 'ir-stack > ir-text p', 'text-align'),
      }).toEqual(expected);
      await page.close();
    });
  }

  test('a later change to one value leaves nothing of the steps behind', async () => {
    const page = await open([row([words('a')], { spread: 'center lg:end' })], 'ltr', 'full', 1200);
    expect(await style(page, 'ir-row', 'justify-content')).toBe('flex-end');
    await page.$eval('ir-row', element => element.setAttribute('spread', 'center'));
    expect(await style(page, 'ir-row', 'justify-content')).toBe('center');
    await page.close();
  });
});

describe('room on one side', () => {
  for (const [name, make] of [['card', (props: object) => card([words('a')], { ...props })], ['stack', (props: object) => stack([words('a')], { ...props })], ['row', (props: object) => row([words('a')], { ...props })], ['region', (props: object) => ({ use: 'region', props, text: { label: 'Head' }, slots: { body: [words('a')] } })]] as const) {
    test(`a ${name} takes its own step above and below`, async () => {
      const page = await open([make({ paddingblock: '4', paddingstart: '5', paddingend: '2' })]);
      expect([await style(page, `ir-${name}`, 'padding-top'), await style(page, `ir-${name}`, 'padding-bottom')]).toEqual(['32px', '8px']);
      await page.close();
    });
  }
});

describe('a row deep inside a box in a row', () => {
  const inner = row([words('One'), words('Two')], { narrow: 'stack' });
  const aside = words('A long line of words that takes most of the width of the row that it is in, so little is left.');
  const grown = [row([aside, card([stack([inner])])], { grow: 'second', narrow: 'keep' })];
  const tops = async (page: Page) => [(await box(page, 'ir-card ir-text', 0)).y, (await box(page, 'ir-card ir-text', 1)).y];
  const ruleOff = (page: Page) => page.addStyleTag({ content: 'ir-row .ir\\:\\@container{container-type:inline-size!important}' });

  test('follows the box it is in when that box takes the room left, as with the rule off', async () => {
    const page = await open(grown, 'ltr', 'full', 900);
    expect((await box(page, 'ir-card')).width).toBeLessThan(384);
    const [first, second] = await tops(page);
    expect(second!).toBeGreaterThan(first!);
    await ruleOff(page);
    expect(await tops(page)).toEqual([first!, second!]);
    await page.close();
  });

  test('is no size container where the box is as wide as what it holds', async () => {
    const page = await open([row([card([stack([inner])]), words('By someone')], { spread: 'apart' })]);
    expect(await style(page, 'ir-card ir-row', 'container-type')).toBe('normal');
    expect((await box(page, 'ir-card ir-text')).width).toBeGreaterThan(10);
    await page.close();
  });

  test('in a container, which takes its whole box, stays a size container', async () => {
    const page = await open([row([{ use: 'container', slots: { body: [inner] } }])]);
    expect(await style(page, 'ir-container ir-row', 'container-type')).toBe('inline-size');
    await page.close();
  });

  test('columns by width follow the marked box, with the rule on or off', async () => {
    const columns = { use: 'columns', props: { columns: '1 @md:2' }, slots: { items: [words('a'), words('b')] } };
    const page = await open([row([words('aside'), { ...card([columns]), container: true }], { grow: 'second' })], 'ltr', 'full', 900);
    const template = await style(page, 'ir-columns', 'grid-template-columns');
    expect(template.split(' ')).toHaveLength(2);
    await ruleOff(page);
    expect(await style(page, 'ir-columns', 'grid-template-columns')).toBe(template);
    await page.close();
  });
});
