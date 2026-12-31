import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Menus, toolbars, floating panels and focus, by real keys and a real pointer in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-menus-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'menus-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Menus</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(search = ''): Promise<Page> {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => {
    throw error;
  });
  await page.goto(`http://localhost:${server.port}/t${search}`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const at = document.activeElement;
    return at === null || at === document.body ? 'nothing' : (at.getAttribute('aria-label') ?? at.textContent?.trim() ?? '') || (at.getAttribute('name') ?? at.localName);
  });
const rest = (page: Page): Promise<void> => page.waitForTimeout(150);
const named = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const enter = async (page: Page, name: string): Promise<void> => {
  await named(page, name).focus();
  await page.keyboard.press('Enter');
  await rest(page);
};

describe('focus-restore gives focus back', () => {
  for (const [what, opener, close] of [
    ['when the card it is on is removed by when', 'removed opener', 'removed close'],
    ['when the opener was hidden and drawn again', 'hidden opener', 'redrawn close'],
    ['when the opener and the card are both swapped by when', 'swap opener', 'swap close'],
  ] as const) {
    test(what, async () => {
      const page = await open();
      await enter(page, opener);
      expect(await focused(page)).toBe(close);
      await enter(page, close);
      expect(await focused(page)).toBe(opener);
      await page.close();
    }, 30_000);
  }

  test('to a text field puts focus in the field, not on a button in its start slot', async () => {
    const page = await open();
    await enter(page, 'find');
    expect(await page.evaluate(() => document.activeElement?.localName)).toBe('input');
    await page.close();
  }, 30_000);
});

const shown = (page: Page, words: string): Promise<boolean> => page.getByText(words, { exact: true }).isVisible();
const colourOf = (page: Page, words: string): Promise<string> => page.getByRole('menuitem', { name: words }).evaluate(element => getComputedStyle(element).color);

describe('a menu row', () => {
  test('keeps its tone, has its hint at the far end, and stays one menu item', async () => {
    const page = await open();
    await enter(page, 'Actions');
    expect(await colourOf(page, 'Delete Gone for good')).not.toBe(await colourOf(page, 'Copy Ctrl C'));
    const row = await page.getByRole('menuitem', { name: 'Copy Ctrl C' }).boundingBox();
    const hint = await page.getByText('Ctrl C', { exact: true }).boundingBox();
    expect((row?.x ?? 0) + (row?.width ?? 0) - ((hint?.x ?? 0) + (hint?.width ?? 0))).toBeLessThan(24);
    expect(await page.getByRole('menuitem', { name: 'Export' }).getAttribute('aria-disabled')).toBe('true');
    expect(await shown(page, 'Save first')).toBe(true);
    const seen: string[] = [];
    for (let at = 0; at < 5; at += 1) {
      seen.push(await focused(page));
      await page.keyboard.press('ArrowDown');
    }
    expect(seen.map(one => one.slice(0, 4))).toEqual(['Copy', 'Dele', 'Expo', 'grid', 'More']);
    await page.keyboard.press('PageDown');
    expect(await focused(page)).toBe('More');
    await page.keyboard.press('PageUp');
    expect(await focused(page)).toContain('Copy');
    const box = page.getByRole('menuitemcheckbox', { name: 'Grid' });
    expect(await box.evaluate(input => getComputedStyle(input).borderTopWidth)).toBe('0px');
    await page.close();
  }, 30_000);

  test('resting the pointer opens a submenu, and resting on another row puts it away', async () => {
    const page = await open();
    await named(page, 'Actions').click();
    await page.getByRole('menuitem', { name: 'More' }).hover();
    await page.waitForTimeout(700);
    expect(await shown(page, 'Deep')).toBe(true);
    await page.getByRole('menuitem', { name: 'Copy Ctrl C' }).hover();
    await page.waitForTimeout(700);
    expect(await shown(page, 'Deep')).toBe(false);
    expect(await shown(page, 'Grid')).toBe(true);
    await page.close();
  }, 30_000);
});

test('with one menu of a bar open, hovering another switches to it', async () => {
  const page = await open();
  await page.getByRole('menuitem', { name: 'File' }).hover();
  await page.waitForTimeout(500);
  expect(await shown(page, 'New file')).toBe(false);
  await page.getByRole('menuitem', { name: 'File' }).click();
  await rest(page);
  await page.getByRole('menuitem', { name: 'Edit' }).hover();
  await rest(page);
  expect([await shown(page, 'New file'), await shown(page, 'Undo')]).toEqual([false, true]);
  await page.close();
}, 30_000);

test('a menu that opens on focus shows its list and leaves focus on the button', async () => {
  const page = await open();
  await named(page, 'On focus').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await rest(page);
  expect([await focused(page), await shown(page, 'Inside focus')]).toEqual(['On focus', true]);
  await page.keyboard.press('ArrowDown');
  await rest(page);
  expect(await focused(page)).toBe('Inside focus');
  await page.keyboard.press('Escape');
  await rest(page);
  expect([await focused(page), await shown(page, 'Inside focus')]).toEqual(['On focus', false]);
  await page.close();
}, 30_000);

test('tabs that choose on a press only move focus with the arrows', async () => {
  const page = await open();
  await page.getByRole('tab', { name: 'One' }).focus();
  await page.keyboard.press('ArrowRight');
  await rest(page);
  expect(await focused(page)).toBe('Two');
  expect(await page.getByRole('tab', { name: 'One' }).getAttribute('aria-selected')).toBe('true');
  await page.keyboard.press('Enter');
  await rest(page);
  expect(await page.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected')).toBe('true');
  await page.close();
}, 30_000);

test('a toolbar is one Tab stop over its nested rows, named, with a separator', async () => {
  const page = await open();
  const bar = page.getByRole('toolbar', { name: 'Text style' });
  expect(await bar.count()).toBe(1);
  expect(await bar.getByRole('separator').count()).toBe(1);
  expect(await bar.getByRole('group').count()).toBe(1);
  await named(page, 'Bold').focus();
  const seen = [await focused(page)];
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'End', 'Home', 'ArrowLeft']) {
    await page.keyboard.press(key);
    seen.push(await focused(page));
  }
  expect(seen).toEqual(['Bold', 'Left', 'Centre', 'Undo tool', 'Bold', 'Undo tool', 'Bold', 'Undo tool']);
  expect(await bar.locator('button[tabindex="0"]').count()).toBe(1);
  await page.close();
}, 30_000);

test('a panel points at its button, a named step away', async () => {
  const page = await open();
  await named(page, 'Pointed').evaluate(one => one.scrollIntoView({ block: 'start' }));
  await named(page, 'Pointed').click();
  await rest(page);
  const card = page.locator('[data-ir-arrow]');
  expect(await card.count()).toBe(1);
  const size = await card.evaluate(one => getComputedStyle(one, '::after').width);
  expect(Number.parseFloat(size)).toBeGreaterThan(0);
  const button = await named(page, 'Pointed').boundingBox();
  const panel = await card.boundingBox();
  const step = await page.evaluate(() => { const probe = document.body.appendChild(document.createElement('div')); probe.style.width = 'var(--space-6)'; const wide = probe.getBoundingClientRect().width; probe.remove(); return wide; });
  expect(Math.abs((panel?.y ?? 0) - ((button?.y ?? 0) + (button?.height ?? 0)) - step)).toBeLessThan(2);
  await page.close();
}, 30_000);

test('a context menu opens at the pointer, and beside its button by a key', async () => {
  const page = await open();
  const words = page.getByText('report.pdf', { exact: false }).first();
  await words.scrollIntoViewIfNeeded();
  const box = (await words.boundingBox())!;
  await page.mouse.click(box.x + 60, box.y + 4, { button: 'right' });
  await rest(page);
  const list = page.getByRole('menu', { name: 'File actions' });
  const at = (await list.boundingBox())!;
  const panel = await list.evaluate(one => one.closest('ir-card')!.getBoundingClientRect().toJSON());
  expect(Math.abs(panel.y - (box.y + 4))).toBeLessThan(20);
  expect(at.x).toBeLessThan(box.x + 200);
  await page.keyboard.press('Escape');
  await named(page, 'File actions').focus();
  await page.keyboard.press('Enter');
  await rest(page);
  const beside = await list.evaluate(one => one.closest('ir-card')!.getBoundingClientRect().toJSON());
  const button = (await named(page, 'File actions').boundingBox())!;
  expect(Math.abs(beside.y - (button.y + button.height))).toBeLessThan(20);
  await page.close();
}, 30_000);

test('a popup opens by itself once, never while a person types, and closes with Escape', async () => {
  const page = await open();
  const offer = page.getByRole('dialog', { name: 'An offer' });
  const scroll = (): Promise<void> => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.getByRole('textbox', { name: 'Typing' }).focus();
  await scroll();
  await page.waitForTimeout(1500);
  expect(await offer.count()).toBe(0);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await offer.waitFor();
  await page.keyboard.press('Escape');
  await rest(page);
  expect(await offer.count()).toBe(0);
  // By its name, so one offer on every page of a site is one offer, wherever on each page it stands (0177).
  expect(await page.evaluate(() => localStorage.getItem('ir-shown:An offer') !== null)).toBe(true);
  // Not after a reload, and not on another page of the same site.
  const here = page.url();
  for (const address of [here, `${here.replace(/[?#].*$/, '').replace(/\/$/, '')}/another-page`]) {
    await page.goto(address);
    await page.waitForSelector('body[data-ready]');
    await scroll();
    await page.waitForTimeout(1500);
    expect(await offer.count()).toBe(0);
  }
  await page.close();
}, 30_000);

test('a popup opens by itself after a time, and waits while another window is open', async () => {
  const page = await open('?offer=after');
  const offer = page.getByRole('dialog', { name: 'An offer' });
  await page.evaluate(() => {
    const other = document.createElement('dialog');
    other.id = 'other';
    other.textContent = 'Another window';
    document.body.append(other);
    other.showModal();
  });
  await page.waitForTimeout(2600);
  expect(await offer.count()).toBe(0);
  await page.evaluate(() => (document.getElementById('other') as HTMLDialogElement).close());
  await offer.waitFor();
  await page.close();
}, 30_000);

test('a popup opens by itself as the pointer leaves at the top of the page, and not at its side', async () => {
  const page = await open('?offer=leaving');
  const offer = page.getByRole('dialog', { name: 'An offer' });
  const leave = (x: number, y: number): Promise<void> => page.evaluate(([clientX, clientY]) => void document.body.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: null, clientX: clientX!, clientY: clientY! })), [x, y]);
  await leave(0, 300);
  await page.waitForTimeout(400);
  expect(await offer.count()).toBe(0);
  await leave(300, -1);
  await offer.waitFor();
  await page.close();
}, 30_000);

test('a button says its hint also when it has a second line, a count or a fuller name (2.5.3)', async () => {
  const page = await open();
  const said = await page.evaluate(() => {
    const names: (string | null)[] = [];
    for (const extra of [{ description: 'Keeps a copy' }, { badgecount: '2', badgelabel: 'copies' }, { spokenlabel: 'Save this file' }]) {
      const block = document.createElement('ir-button');
      for (const [name, value] of Object.entries({ label: 'Save', hint: 'Ctrl S', ...extra })) block.setAttribute(name, value);
      document.body.append(block);
      names.push(block.querySelector('button')?.getAttribute('aria-label') ?? null);
      block.remove();
    }
    return names;
  });
  expect(said).toEqual(['Save, Ctrl S', 'Save, Ctrl S, 2 copies', 'Save this file, Ctrl S']);
  await page.close();
}, 30_000);
