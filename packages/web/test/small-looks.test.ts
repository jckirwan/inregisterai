import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Small looks of the controls (issue 369), drawn by the atoms in Chromium, with the settings unset and set. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET = { '--toggle-surface': '#eeeeee', '--chosen-weight': '500', '--reason-place': 'beside' };

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'small-looks-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  Object.assign(site.brands['a'] ?? {}, SET);
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/plain.css': brandStylesheet(definition), '/set.css': brandStylesheet(site) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const brands = url.searchParams.get('brands') === 'set' ? 'set' : 'plain';
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Looks</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${brands}.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const label = { use: 'field-label', props: { for: 'sort' }, text: { text: 'Sort by' } };
const pressed = { use: 'toggle-button', props: { pressed: true }, text: { label: 'On' } };
const off = { use: 'button', props: { disabled: true }, text: { label: 'Save', reason: 'Pick a row first' } };
const card = {
  name: 't',
  level: 'page',
  kind: 'composition',
  purpose: 't',
  route: '/t',
  composition: [
    label,
    { use: 'menu', props: { field: 'sort' }, text: { label: 'Newest' }, slots: { items: [] } },
    { use: 'toggle-button', text: { label: 'Off' } },
    pressed,
    { use: 'row', slots: { items: [off] } },
  ],
};

async function open(brands: 'plain' | 'set', width = 800): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 600 } });
  await page.goto(`http://localhost:${server.port}/?brands=${brands}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), card);
  await page.waitForSelector('[data-ir-reason]');
  return page;
}

const style = (page: Page, selector: string, property: string) => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;
const OFF = 'ir-toggle-button:not([pressed]) > button';
const ON = 'ir-toggle-button[pressed] > button';
const SAVE = 'ir-row ir-button';

describe('small looks of the controls (issue 369)', () => {
  test('a menu button is named by the label above it and then by its value', async () => {
    const page = await open('plain');
    expect(await page.getByRole('button', { name: 'Sort by Newest' }).count()).toBe(1);
    await page.close();
  });

  test('a press on that label puts an open menu away, and does not open it again', async () => {
    const page = await open('plain');
    const button = page.getByRole('button', { name: 'Sort by Newest' });
    const label = page.locator('ir-field-label label');
    await label.click();
    expect(await button.getAttribute('aria-expanded')).toBe('true');
    await label.click();
    await page.waitForTimeout(100);
    expect(await button.getAttribute('aria-expanded')).toBe('false');
    await page.close();
  });

  test('an error with no words draws nothing, and one with words has its symbol', async () => {
    const page = await open('plain');
    const seen = await page.evaluate(() => {
      const error = document.querySelector('[data-brand]')!.appendChild(document.createElement('ir-field-error'));
      const height = () => error.querySelector('p')!.getBoundingClientRect().height;
      const symbols = () => error.querySelectorAll('[data-ir-icon]').length;
      const empty = [height(), symbols()];
      error.setAttribute('text', 'Write a number');
      const full = [height() > 0, symbols(), error.querySelector('p')!.getAttribute('role')];
      error.setAttribute('text', '');
      return { empty, full, after: [height(), symbols()] };
    });
    expect(seen).toEqual({ empty: [0, 0], full: [true, 1, 'alert'], after: [0, 0] });
    await page.close();
  });

  test('a row lines up its items and not the words in them, and a label is as tall as its own words', async () => {
    const page = await open('plain');
    const seen = await page.evaluate(() => {
      const draw = (tag: string, settings: Record<string, string>, inside: Node[] = []) => {
        const block = document.createElement(`ir-${tag}`);
        for (const [name, value] of Object.entries(settings)) block.setAttribute(name, value);
        block.append(...inside);
        return document.querySelector('[data-brand]')!.appendChild(block);
      };
      const words = document.createElement('p');
      draw('row', { align: 'center' }, [words]);
      draw('row', { align: 'end' }, [words.cloneNode()]);
      const height = (block: Element) => block.getBoundingClientRect().height;
      return {
        align: [...document.querySelectorAll('ir-row[align] p')].map(one => getComputedStyle(one).textAlign),
        same: height(draw('field-label', { for: 'x', size: 'small', text: 'Name' })) === height(draw('text', { size: 'small', text: 'Name' })),
      };
    });
    expect(seen).toEqual({ align: ['start', 'start'], same: true });
    await page.close();
  });

  test('a link with reach words is as tall as its line, and as tall as the tap size without it', async () => {
    const page = await open('plain');
    const heights = await page.evaluate(() => {
      const link = (tag: string, reach: string) => {
        const block = document.createElement(`ir-${tag}`);
        for (const [name, value] of Object.entries({ label: 'A name', to: '/a', href: '/a', size: 'small', leading: 'tight', ...(reach === '' ? {} : { reach }) })) block.setAttribute(name, value);
        const row = document.querySelector('[data-brand]')!.appendChild(document.createElement('div'));
        row.style.display = 'flex';
        row.append(block);
        const line = Number.parseFloat(getComputedStyle(block.firstElementChild!).lineHeight);
        // What is pressed is as tall as its line (0048). Since no target may come within 24px of another's middle (WCAG 2.5.8), the
        // block round it has the missing room, which is no part of the link.
        const pressed = block.firstElementChild!.getBoundingClientRect().height;
        const room = block.getBoundingClientRect().height;
        const same = (one: number, other: number) => Math.abs(one - other) < 0.1;
        return [same(pressed, line), pressed >= 24, same(room, 24)];
      };
      return ['link', 'outside-link'].map(tag => [link(tag, 'words'), link(tag, '')]);
    });
    expect(heights).toEqual([[[true, false, true], [false, true, false]], [[true, false, true], [false, true, false]]]);
    await page.close();
  });

  test('a row with no density leaves the density of a button in it, whichever is drawn first', async () => {
    const page = await open('plain');
    const kept = await page.evaluate(() => {
      const place = document.querySelector('[data-brand]')!;
      const button = document.createElement('ir-button');
      button.setAttribute('label', 'Save');
      button.setAttribute('density', 'compact');
      place.append(button);
      const row = document.createElement('ir-row');
      row.append(button);
      place.append(row);
      const has = () => button.querySelector('button')!.classList.contains('ir-density-compact');
      const first = has();
      row.setAttribute('density', 'roomy');
      return [first, button.querySelector('button')!.classList.contains('ir-density-roomy')];
    });
    expect(kept).toEqual([true, true]);
    await page.close();
  });

  test('with nothing set, each draws as before', async () => {
    const page = await open('plain');
    const surface = await style(page, '[data-brand]', '--color-surface');
    const painted = await page.evaluate(colour => {
      const probe = document.querySelector('[data-brand]')!.appendChild(document.createElement('i'));
      probe.style.color = colour;
      return getComputedStyle(probe).color;
    }, surface);
    expect(await style(page, OFF, 'background-color')).toBe(painted);
    expect(await style(page, ON, 'font-weight')).toBe(await style(page, OFF, 'font-weight'));
    expect(await style(page, `${SAVE} [data-ir-reason]`, 'display')).toBe('block');
    expect((await box(page, `${SAVE} button`)).width).toBe((await box(page, SAVE)).width);
    await page.close();
  });

  test('the resting fill, the chosen weight and the reason beside its button', async () => {
    const page = await open('set');
    expect(await style(page, OFF, 'background-color')).toBe('rgb(238, 238, 238)');
    expect(await style(page, ON, 'background-color')).not.toBe('rgb(238, 238, 238)');
    expect(await style(page, ON, 'font-weight')).toBe('500');
    const button = await box(page, `${SAVE} button`);
    const reason = await box(page, `${SAVE} [data-ir-reason]`);
    expect(reason.x).toBeGreaterThan(button.x + button.width);
    expect(reason.y).toBeLessThan(button.y + button.height);
    const described = await page.$eval(`${SAVE} button`, one => document.getElementById(one.getAttribute('aria-describedby') ?? '')?.textContent);
    expect(described).toBe('Pick a row first');
    await page.close();
  });

  test('with no room on the line, the reason goes below', async () => {
    const page = await open('set', 130);
    const button = await box(page, `${SAVE} button`);
    const reason = await box(page, `${SAVE} [data-ir-reason]`);
    expect(reason.y).toBeGreaterThanOrEqual(button.y + button.height);
    await page.close();
  });

  test('inside a dark area the resting fill is not drawn', async () => {
    const page = await open('set');
    await page.$eval(OFF, button => (button.closest('ir-toggle-button') as HTMLElement).style.setProperty('--pick-surface', '#000'));
    expect(await style(page, OFF, 'background-color')).not.toBe('rgb(238, 238, 238)');
    await page.close();
  });
});
