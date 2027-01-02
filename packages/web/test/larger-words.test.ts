import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A person who sets larger words in their browser gets larger words, room and controls: the sizes are in rem (0303). In Chromium. */

const ROOT = join(import.meta.dir, '..', '..', '..');
let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let plainSheet: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'larger-words-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  plainSheet = brandStylesheet(definition);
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

test('with larger words set in the browser, words, fields, buttons and the room between grow by a quarter, and nothing is cut', async () => {
  const page = await open([
    one('text', {}, { text: { text: 'Body words a person reads' } }),
    one('stack', { gap: '4' }, { slots: { items: [button('Save the changes'), one('text-field', { name: 't', value: 'Typed' }, { text: { label: 'Name' } })] } }),
    one('checkbox', { name: 'c' }, { text: { label: 'Yes' } }),
    one('segment-field', { name: 'd' }, { text: { label: 'Day', emptylabel: 'Empty' } }),
  ]);
  const measure = () =>
    page.evaluate(() => {
      const of = (selector: string) => getComputedStyle(document.querySelector(selector)!);
      const size = (selector: string, property: 'height' | 'width' = 'height') => document.querySelector(selector)!.getBoundingClientRect()[property];
      return {
        body: parseFloat(of('ir-text p').fontSize),
        button: parseFloat(of('ir-button button').fontSize),
        buttonHeight: size('ir-button button'),
        field: parseFloat(of('ir-text-field input').fontSize),
        fieldHeight: size('ir-text-field input'),
        room: parseFloat(of('ir-stack').rowGap),
        cut: [...document.querySelectorAll('ir-text p, ir-button button, ir-text-field input, label')].filter(each => each.scrollWidth > each.clientWidth + 1 || each.scrollHeight > each.clientHeight + 1).filter(each => getComputedStyle(each).display !== 'inline').map(each => each.outerHTML.slice(0, 120)),
        sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        small: [...document.querySelectorAll('button, input:not([type=checkbox], [type=hidden], .ir\\:sr-only), [data-ir-seg], ir-checkbox label')].filter(each => each.getBoundingClientRect().height < 24 || each.getBoundingClientRect().width < 24).map(each => each.outerHTML.slice(0, 120)),
      };
    });
  const usual = await measure();
  await page.addStyleTag({ content: 'html { font-size: 20px }' });
  const larger = await measure();
  for (const name of ['body', 'button', 'buttonHeight', 'field', 'fieldHeight', 'room'] as const) expect({ name, ratio: Math.round((larger[name] / usual[name]) * 100) / 100 }).toEqual({ name, ratio: 1.25 });
  expect({ cut: larger.cut, sideways: larger.sideways, small: larger.small }).toEqual({ cut: [], sideways: false, small: [] });
  await page.close();
}, 30_000);
