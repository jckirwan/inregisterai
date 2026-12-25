import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Controls in a drawer, a command menu, code and keys that open overlays, and a dialog over a drawer (issue 375), in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const FIELD = 'ir-text-field[name=command] input';

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-overlays-keys-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'overlays-keys-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Keys</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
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
  const page = await browser.newPage({ hasTouch: true });
  page.setDefaultTimeout(8000);
  await page.goto(`http://localhost:${server.port}/t`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

/** Long enough for the stack to tell the page, and for a history step. */
const rest = (page: Page): Promise<void> => page.waitForTimeout(200);
const run = <T>(page: Page, script: string): Promise<T> => page.evaluate(script) as Promise<T>;
const opened = async (page: Page): Promise<string[]> => (await run<string[]>(page, 'test.stack.opened()')).map(id => id.replace(/^ir-(.*)-[0-9a-z]{11}$/, '$1'));
const chosen = (page: Page): Promise<boolean[]> => run(page, `[...document.querySelectorAll('ir-radio input')].map(input => input.checked)`);
const focused = (page: Page): Promise<string> => run(page, 'document.activeElement.textContent.trim()');
const picked = (page: Page): Promise<string[]> => run(page, 'test.picked.filter((one, at, all) => all[at - 1] !== one)');
const press = async (page: Page, words: string): Promise<void> => {
  await page.click(`button:has-text("${words}")`);
  await rest(page);
};

describe('a control in a drawer', () => {
  test('takes a click, a tap and a drag, and a pull still closes it', async () => {
    const page = await open();
    await press(page, 'Open menu');
    await page.click('text=picture of dark');
    expect(await chosen(page)).toEqual([false, true]);
    await page.tap('text=picture of light');
    expect(await chosen(page)).toEqual([true, false]);
    const slider = (await page.locator('input[type=range]').boundingBox())!;
    await page.mouse.move(slider.x + 5, slider.y + slider.height / 2);
    await page.mouse.down();
    await page.mouse.move(slider.x + slider.width - 5, slider.y + slider.height / 2, { steps: 8 });
    await page.mouse.up();
    expect(await run<string>(page, `document.querySelector('input[type=range]').value`)).toBe('100');
    const panel = (await page.locator('dialog[open]').boundingBox())!;
    await page.mouse.move(panel.x + panel.width / 2, panel.y + panel.height - 20);
    await page.mouse.down();
    // The drawer is on the end side: pulled back that way past a third of its width, it closes.
    await page.mouse.move(panel.x + panel.width - 2, panel.y + panel.height - 20, { steps: 8 });
    await page.mouse.up();
    await rest(page);
    expect(await opened(page)).toEqual([]);
    await page.close();
  }, 30_000);
});

describe('a stacking dialog over a drawer', () => {
  test('opens on top, and focus goes back in order', async () => {
    const page = await open();
    await press(page, 'Open menu');
    await press(page, 'Sign out');
    expect(await opened(page)).toEqual(['menu', 'confirm']);
    await page.keyboard.press('Escape');
    await rest(page);
    expect(await opened(page)).toEqual(['menu']);
    expect(await focused(page)).toBe('Sign out');
    await page.keyboard.press('Escape');
    await rest(page);
    expect(await opened(page)).toEqual([]);
    expect(await focused(page)).toBe('Open menu');
    await page.close();
  }, 30_000);
});

describe('code', () => {
  test('opens and closes an overlay by its handle', async () => {
    const page = await open();
    expect(await run<string>(page, `test.stack.open('menu')`)).toBe('opened');
    await rest(page);
    expect(await page.isVisible('dialog[open]')).toBe(true);
    expect(await run<boolean>(page, `test.stack.isOpen('menu')`)).toBe(true);
    expect(await run<boolean>(page, `test.stack.close('menu')`)).toBe(true);
    await rest(page);
    expect(await page.isVisible('dialog[open]')).toBe(false);
    await page.close();
  }, 30_000);

  test('moves as it closes one, and the move stays', async () => {
    const page = await open();
    await press(page, 'Open menu');
    await run(page, `test.closeAndMove('menu', '/next')`);
    await rest(page);
    expect(new URL(page.url()).pathname).toBe('/next');
    await run(page, 'history.back()');
    await rest(page);
    expect(new URL(page.url()).pathname).toBe('/t');
    await page.close();
  }, 30_000);
});

describe('the shortcut behaviour', () => {
  test('presses its button from the page or a field, says its keys, and leaves a lone letter alone', async () => {
    const page = await open();
    expect(await page.getAttribute('button:has-text("Open search")', 'aria-keyshortcuts')).toBe('Control+K Meta+K');
    await page.keyboard.press('k');
    await page.focus('ir-text-field[name=other] input');
    await rest(page);
    expect(await opened(page)).toEqual([]);
    await page.keyboard.press('Control+k');
    await rest(page);
    expect(await opened(page)).toEqual(['search']);
    await page.close();
  }, 30_000);

  test('closes the window its button opened, from a field inside it', async () => {
    const page = await open();
    for (const first of ['keys', 'a press']) {
      if (first === 'keys') await page.keyboard.press('Control+k');
      else await press(page, 'Open search');
      await rest(page);
      await page.focus(FIELD);
      await page.keyboard.press('Control+k');
      await rest(page);
      expect(await opened(page)).toEqual([]);
    }
    await page.close();
  }, 30_000);

  test('leaves a field its own keys, a key the field took, Alt and AltGr', async () => {
    const page = await open();
    await page.focus('ir-text-field[name=other] input');
    const send = (init: string): Promise<boolean> =>
      run(page, `(() => { const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ${init} }); document.activeElement.dispatchEvent(event); return event.defaultPrevented; })()`);
    expect(await send(`key: 'k', ctrlKey: true, altKey: true, modifierAltGraph: true`)).toBe(false);
    await run(page, `document.activeElement.addEventListener('keydown', event => event.preventDefault(), { once: true })`);
    await send(`key: 'k', ctrlKey: true`);
    await rest(page);
    expect(await opened(page)).toEqual([]);
    await page.close();
  }, 30_000);

  test('does nothing behind a drawer', async () => {
    const page = await open();
    await press(page, 'Open menu');
    await page.keyboard.press('Meta+k');
    await rest(page);
    expect(await opened(page)).toEqual(['menu']);
    await page.close();
  }, 30_000);
});

describe('a command menu', () => {
  test('filters an option added to a group after the first draw', async () => {
    const page = await open();
    await press(page, 'Open search');
    await page.fill(FIELD, 'dar');
    await rest(page);
    await press(page, 'More');
    const shown = (): Promise<string[]> => run(page, `[...document.querySelectorAll('ir-option')].filter(one => one.getClientRects().length).map(one => one.textContent)`);
    await page.focus(FIELD);
    expect(await shown()).toEqual(['Darker', 'Dark']);
    await page.fill(FIELD, 'apps');
    await rest(page);
    expect(await shown()).toEqual(['Apps']);
    await page.close();
  }, 30_000);

  test('has the first match ready, gives its value, reaches options in groups, and Escape closes it at once', async () => {
    const page = await open();
    await press(page, 'Open search');
    await page.focus(FIELD);
    expect(await page.getAttribute(FIELD, 'aria-activedescendant')).not.toBeNull();
    await page.keyboard.press('Enter');
    expect(await picked(page)).toEqual(['/tasks']);
    await page.fill(FIELD, 'dar');
    await rest(page);
    expect(await run<string[]>(page, `[...document.querySelectorAll('ir-option')].filter(one => one.getClientRects().length).map(one => one.textContent)`)).toEqual(['Dark']);
    expect(await run<boolean[]>(page, `[...document.querySelectorAll('ir-option-group')].map(one => one.hidden)`)).toEqual([true, false]);
    await page.keyboard.press('Enter');
    expect(await picked(page)).toEqual(['/tasks', 'theme:dark']);
    await page.keyboard.press('Escape');
    await rest(page);
    expect(await opened(page)).toEqual([]);
    await page.close();
  }, 30_000);
});
