import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A disabled control's reason shown on request (`--reason-place: request`, 0120), in Chromium. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const NOTE = '[data-ir-reason]';
const WHY = 'Pick a row first';

setDefaultTimeout(30_000);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let plainCss = '';

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'reason-on-request-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  Object.assign(site.brands['a'] ?? {}, { '--reason-place': 'request' });
  plainCss = brandStylesheet(definition);
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/plain.css': plainCss, '/set.css': brandStylesheet(site) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const brand = url.searchParams.get('brand') === 'plain' ? 'plain' : 'set';
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reasons</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${brand}.css"><style>body{margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(composition: readonly unknown[], brand: 'plain' | 'set' = 'set', options: BrowserContextOptions = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 600, height: 900 }, ...options });
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  const drawn = { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition };
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), drawn);
  return page;
}

/** Each kind of control that takes `disabled` and `reason`, with the element it opens its reason under. */
const KINDS: readonly (readonly [string, Record<string, unknown>, Record<string, string>, string])[] = [
  ['button', {}, { label: 'Save' }, 'ir-button button'],
  ['toggle-button', {}, { label: 'Star' }, 'ir-toggle-button button'],
  ['checkbox', {}, { label: 'Agree' }, 'ir-checkbox label'],
  ['switch', {}, { label: 'Alerts' }, 'ir-switch label'],
  ['slider', { field: 'a', name: 'a' }, {}, 'ir-slider input'],
  ['select', { field: 'a', name: 'a', options: [{ value: '1', label: 'One' }] }, {}, 'ir-select select'],
  ['text-field', { field: 'a', name: 'a' }, { label: 'Name' }, 'ir-text-field input'],
  ['text-area', { field: 'a', name: 'a' }, {}, 'ir-text-area textarea'],
  ['number-field', { field: 'a', name: 'a' }, {}, 'ir-number-field input'],
  ['date-field', { field: 'a', name: 'a' }, {}, 'ir-date-field input'],
  ['time-field', { field: 'a', name: 'a' }, {}, 'ir-time-field input'],
  ['disclosure', {}, { summary: 'More' }, 'ir-disclosure summary'],
];

const node = (use: string, props: Record<string, unknown>, text: Record<string, string>, off: boolean) => ({ use, props: { ...props, disabled: off }, text: { ...text, ...(off ? { reason: WHY } : {}) } });
const card = (inner: unknown) => ({ use: 'card', slots: { body: [inner] } });
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const gone = (page: Page) => page.locator(NOTE).waitFor({ state: 'hidden', timeout: 2000 });

describe('a reason shown on request (0120)', () => {
  for (const [use, props, text, pressed] of KINDS) {
    test(`${use}: takes no room, is heard, and is reached by keyboard, pointer and touch`, async () => {
      const tag = `ir-${use}`;
      const enabled = await open([node(use, props, text, false)]);
      const height = (await box(enabled, tag)).height;
      await enabled.close();

      const page = await open([node(use, props, text, true)], 'set', { hasTouch: true, viewport: { width: 320, height: 640 } });
      await page.locator(NOTE).waitFor({ state: 'attached' });
      expect((await box(page, tag)).height).toBe(height);
      expect(await page.locator(NOTE).isVisible()).toBe(false);
      const control = page.locator(`${tag} :is(button,input,select,textarea,summary)`).first();
      expect((await control.getAttribute('aria-describedby'))?.split(' ')).toContain((await page.locator(NOTE).getAttribute('id'))!);

      await page.keyboard.press('Tab');
      expect(await page.locator(NOTE).isVisible()).toBe(true);
      expect((await box(page, tag)).height).toBe(height);
      const [note, under] = [await box(page, NOTE), await box(page, pressed)];
      expect(note.y >= under.y + under.height || note.y + note.height <= under.y).toBe(true);
      expect(note.x).toBeGreaterThanOrEqual(0);
      expect(note.x + note.width).toBeLessThanOrEqual(320);
      await page.keyboard.press('Escape');
      await gone(page);
      await control.evaluate(one => (one as HTMLElement).blur());

      await page.mouse.move(under.x + 8, under.y + under.height / 2);
      await page.locator(NOTE).waitFor({ state: 'visible' });
      const over = await box(page, NOTE);
      await page.mouse.move(over.x + over.width / 2, over.y + over.height / 2, { steps: 4 });
      await page.waitForTimeout(600);
      expect(await page.locator(NOTE).isVisible()).toBe(true);
      await page.keyboard.press('Escape');
      await gone(page);
      await page.mouse.move(310, 630);

      await page.touchscreen.tap(under.x + 8, under.y + under.height / 2);
      await page.locator(NOTE).waitFor({ state: 'visible' });
      await page.touchscreen.tap(300, 620);
      await gone(page);
      await page.close();
    });
  }

  test('is not cut by a card, at the edge of a narrow screen', async () => {
    const page = await open([card(node('button', {}, { label: 'Save' }, true))], 'set', { viewport: { width: 320, height: 500 } });
    await page.locator(NOTE).waitFor({ state: 'attached' });
    await page.keyboard.press('Tab');
    const found = await page.locator(NOTE).evaluate(note => {
      const at = note.getBoundingClientRect();
      return { inside: at.left >= 0 && at.right <= window.innerWidth, on: note.contains(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)) };
    });
    expect(found).toEqual({ inside: true, on: true });
    await page.close();
  });

  test('a radio keeps its line, and a brand that says nothing draws as before', async () => {
    const radio = await open([node('radio', { name: 'r', value: '1' }, { label: 'One' }, true)]);
    await radio.locator(NOTE).waitFor({ state: 'attached' });
    expect(await radio.locator(NOTE).isVisible()).toBe(true);
    await radio.close();
    for (const [use, props, text] of KINDS) {
      const page = await open([node(use, props, text, true)], 'plain');
      await page.locator(NOTE).waitFor({ state: 'attached' });
      expect([use, await page.locator(NOTE).isVisible()]).toEqual([use, true]);
      expect(await page.locator(NOTE).getAttribute('popover')).toBeNull();
      await page.close();
    }
    expect(plainCss).not.toContain('--ir-reason-request');
  });

  test('a text field that draws itself again stays off, and its reason is still heard', async () => {
    const page = await open([], 'plain');
    const found = await page.evaluate(async why => {
      const field = document.createElement('ir-text-field');
      for (const [name, value] of [['label', 'Name'], ['disabled', 'true'], ['reason', why]] as const) field.setAttribute(name, value);
      document.body.append(field);
      await new Promise(done => setTimeout(done, 50));
      // Something put in its box later has it draw itself again.
      const unit = document.createElement('ir-text');
      unit.setAttribute('text', 'kg');
      unit.dataset['irSlot'] = 'end';
      field.append(unit);
      await new Promise(done => setTimeout(done, 50));
      const input = field.querySelector('input')!;
      const heard = (input.getAttribute('aria-describedby') ?? '').split(' ').some(id => document.getElementById(id)?.textContent === why);
      return { heard, readonly: input.readOnly, off: input.getAttribute('aria-disabled') };
    }, WHY);
    expect(found).toEqual({ heard: true, readonly: true, off: 'true' });
    await page.close();
  });

  test('follows the brand while the page is open', async () => {
    const page = await open([node('checkbox', {}, { label: 'Agree' }, true)]);
    await page.locator(NOTE).waitFor({ state: 'attached' });
    const swap = (to: string) => page.evaluate(async href => {
      const link = [...document.querySelectorAll('link')][1]!;
      await new Promise(done => ((link.onload = done), (link.href = href)));
      document.dispatchEvent(new CustomEvent('ir-brand'));
    }, to);
    await swap('/plain.css');
    expect(await page.locator(NOTE).isVisible()).toBe(true);
    await swap('/set.css');
    expect(await page.locator(NOTE).isVisible()).toBe(false);
    await page.keyboard.press('Tab');
    expect(await page.locator(NOTE).isVisible()).toBe(true);
    await page.close();
  });
});
