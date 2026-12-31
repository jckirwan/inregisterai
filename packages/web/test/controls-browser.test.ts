import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The controls, in Chromium: what only a real browser shows. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'controls-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'controls-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Controls</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

/** The colour of the box, and of the mark drawn on it. */
const drawn = (page: Page, selector: string): Promise<{ box: string; tick: string; dot: string }> =>
  page.$eval(`${selector} input`, input => ({
    box: getComputedStyle(input).backgroundColor,
    tick: getComputedStyle(input, '::after').borderRightColor,
    dot: getComputedStyle(input, '::after').backgroundColor,
  }));

describe('a drawn box or radio that is disabled and chosen', () => {
  test('still shows its tick, dot or bar', async () => {
    const page = await open();
    const box = await drawn(page, '#box');
    const dot = await drawn(page, '#dot');
    const mixed = await drawn(page, '#mixed');
    expect(box.tick).not.toBe(box.box);
    expect(dot.dot).not.toBe(dot.box);
    expect(mixed.dot).not.toBe(mixed.box);
    // And it looks disabled, not like one that can be pressed.
    expect(box.box).not.toBe((await drawn(page, '#on')).box);
    await page.close();
  });
});

describe('a disabled radio in a set', () => {
  test('is reached by the arrows and does not trap them', async () => {
    const page = await open();
    const at = (): Promise<string> => page.evaluate(() => `${document.activeElement?.closest('ir-radio')?.id}/${new FormData(document.querySelector('form') as HTMLFormElement).get('pick')}`);
    await page.focus('#one input');
    await page.keyboard.press('ArrowDown');
    expect(await at()).toBe('two/one');
    await page.keyboard.press('ArrowDown');
    expect(await at()).toBe('three/three');
    await page.keyboard.press('ArrowUp');
    expect(await at()).toBe('two/three');
    await page.keyboard.press('ArrowUp');
    expect(await at()).toBe('one/one');
    // Space on the disabled one chooses nothing.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    expect(await at()).toBe('two/one');
    await page.close();
  });
});

describe('a controlsize step', () => {
  test('makes the whole control smaller or larger, never under 24px', async () => {
    const page = await open();
    const sizes = (id: string): Promise<number[]> =>
      page.$eval(`#${id}`, box => {
        const height = (selector: string): number => (box.querySelector(selector) as HTMLElement).getBoundingClientRect().height;
        const style = (selector: string): CSSStyleDeclaration => getComputedStyle(box.querySelector(selector) as HTMLElement);
        return [height('ir-button button'), height('ir-toggle-button button'), height('ir-checkbox label'), height('ir-checkbox input'), height('ir-radio input'), parseFloat(style('ir-switch input').width), parseFloat(style('ir-button button').fontSize), parseFloat(style('ir-checkbox label').fontSize)];
      });
    const [small, regular, large] = [await sizes('small'), await sizes('regular'), await sizes('large')];
    for (let at = 0; at < regular.length; at += 1) {
      expect(small[at] as number).toBeLessThan(regular[at] as number);
      expect(large[at] as number).toBeGreaterThan(regular[at] as number);
    }
    for (const height of small.slice(0, 3)) expect(height).toBeGreaterThanOrEqual(24);
    await page.close();
  });
});

describe('a fuller spoken name and a second line', () => {
  test('the name is the fuller words, and the second line describes the control', async () => {
    const page = await open();
    const at = page.locator('#words');
    for (const [role, name, description] of [
      ['link', 'Read more about pricing', ''],
      ['link', 'Inbox, work 3 unread', ''],
      ['button', '30 of 50 bites', ''],
      ['button', 'Pro', 'Ten seats'],
      ['link', 'Home', 'Your work'],
      ['button', 'Bold', 'Heavier words'],
      ['checkbox', 'News', 'Once a week'],
      ['radio', 'Team', 'Shared work'],
      ['switch', 'Wifi at home', 'Home network'],
    ] as const) {
      const found = at.getByRole(role, { name, exact: true });
      expect([name, await found.count()]).toEqual([name, 1]);
      if (description !== '') expect(await at.getByRole(role, { name, exact: true, description }).count()).toBe(1);
    }
    await page.close();
  });

  test('icon above puts the icon over the words', async () => {
    const page = await open();
    for (const selector of ['#words ir-button[icon] button', '#words ir-link[icon] a']) {
      const [icon, words] = await page.$eval(selector, control => [...control.children].map(part => part.getBoundingClientRect().bottom));
      expect(icon as number).toBeLessThan(words as number);
    }
    await page.close();
  });
});
