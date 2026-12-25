import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The last parts five rebuilt apps could not say (issue 375), in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'last-parts-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'last-parts-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response(`<!doctype html><html lang="en" data-brand="${url.searchParams.get("brand") ?? "a"}"><head><meta charset="utf-8"><title>Parts</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(name: string, brand = "a"): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 800, height: 700 } });
  await page.goto(`http://localhost:${server.port}/?case=${name}&brand=${brand}`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

describe('a table whose first column stays', () => {
  const place = (page: Page, selector: string): Promise<{ left: number; right: number; position: string; fill: string; colour: string }> =>
    page.$eval(selector, element => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { left: box.left, right: box.right, position: style.position, fill: style.backgroundImage, colour: style.backgroundColor };
    });

  test('keeps the column and its head at the start as it scrolls, on an opaque fill, with a chosen row tinted', async () => {
    const page = await open('table');
    const first = await place(page, 'tbody td:first-child');
    await page.$eval('ir-table [role=region]', box => (box.scrollLeft = 300));
    expect((await place(page, 'tbody td:first-child')).left).toBeCloseTo(first.left, 0);
    expect((await place(page, 'thead th:first-child')).left).toBeCloseTo(first.left, 0);
    expect(first.colour).not.toContain('rgba(0, 0, 0, 0)');
    expect((await place(page, 'tbody tr:nth-child(2) td:first-child')).fill).toContain('color');
    // The head in the corner is over the other heads and the cells under it.
    for (const selector of ['thead th:first-child', 'tbody td:first-child']) {
      expect(await page.$eval(selector, cell => {
        const box = cell.getBoundingClientRect();
        return cell.contains(document.elementFromPoint(box.left + box.width - 2, box.top + box.height / 2));
      }), selector).toBe(true);
    }
    await page.close();
  });

  test('never hides a control that takes focus under the column', async () => {
    const page = await open('table');
    for (const id of ['#b0-6', '#b0-1', '#b1-6', '#b1-1']) {
      await page.focus(id);
      const held = await place(page, 'tbody td:first-child');
      expect((await place(page, id)).left, id).toBeGreaterThanOrEqual(held.right - 1);
    }
    await page.close();
  });

  test('lets the column go where it would take most of the room', async () => {
    const page = await open('table');
    await page.$eval('body > div', room => ((room as HTMLElement).style.inlineSize = '90px'));
    await page.waitForFunction(() => getComputedStyle(document.querySelector('tbody td')!).position !== 'sticky');
    await page.close();
  });
});

describe('a scroll box that follows its end', () => {
  const left = (page: Page): Promise<number> => page.$eval('ir-scroll-box', box => box.scrollHeight - box.clientHeight - box.scrollTop);
  const add = (page: Page): Promise<void> => page.evaluate(() => (Reflect.get(window, 'add') as () => void)());
  const settle = (page: Page): Promise<void> => page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

  test('starts at its end, stays there, lets a person scroll up, and follows again', async () => {
    const page = await open('follow');
    expect(await left(page)).toBeLessThanOrEqual(1);
    await add(page);
    await settle(page);
    expect(await left(page)).toBeLessThanOrEqual(1);
    await page.$eval('ir-scroll-box', box => (box.scrollTop = 100));
    await settle(page);
    await add(page);
    await settle(page);
    expect(await page.$eval('ir-scroll-box', box => box.scrollTop)).toBe(100);
    await page.$eval('ir-scroll-box', box => (box.scrollTop = box.scrollHeight));
    await settle(page);
    await add(page);
    await settle(page);
    expect(await left(page)).toBeLessThanOrEqual(1);
    await page.close();
  });
});

describe('a listbox-select with a field', () => {
  test('is read with its hint and its error, marked not valid, and keeps its name after a pick', async () => {
    const page = await open('listbox');
    const button = page.locator('button[role=combobox]');
    expect(await button.getAttribute('id')).toBe('fruit');
    expect(await button.getAttribute('aria-describedby')).toBe('fruit-hint fruit-error');
    expect(await button.getAttribute('aria-invalid')).toBe('true');
    await button.press('Enter');
    await page.keyboard.press('Enter');
    expect(await button.textContent()).toContain('apple');
    expect(await page.getByRole('combobox', { name: 'Fruit', description: 'One a day. Pick one.' }).count()).toBe(1);
    await page.close();
  });
});

describe('a listbox-select with its label raised', () => {
  test('has it on its edge with nothing chosen, where a label inside rests, and both stand there once there is a choice', async () => {
    const page = await open('raised');
    // How far the middle of the label is from the top edge of its button.
    const off = async (name: string): Promise<number> => {
      const label = (await page.getByText(name, { exact: true }).boundingBox())!;
      const button = (await page.getByRole('combobox', { name }).boundingBox())!;
      return Math.abs(label.y + label.height / 2 - button.y);
    };
    expect(await off('Raised')).toBeLessThan(3);
    expect(await off('Inside')).toBeGreaterThan(10);
    expect(await page.getByRole('combobox', { name: 'Raised' }).textContent()).toContain('Pick a fruit');
    for (const name of ['Raised', 'Inside']) {
      await page.getByRole('combobox', { name }).press('Enter');
      await page.keyboard.press('Enter');
    }
    expect(await off('Raised')).toBeLessThan(3);
    expect(await off('Inside')).toBeLessThan(3);
    await page.close();
  });
});

describe('an icon in the label of a tick', () => {
  test('stands before the words, is not said, and with the control at the end stays beside the words', async () => {
    const page = await open('icons');
    for (const [tag, name] of [['ir-checkbox', 'Email me'], ['ir-radio', 'By phone'], ['ir-switch', 'Alerts']] as const) {
      const [icon, words] = await page.$eval(tag, element => [element.querySelector('[data-ir-lead]')!, element.querySelector('span:not([data-ir-lead])')!].map(part => part.getBoundingClientRect().toJSON() as DOMRect));
      expect(icon!.width, tag).toBeGreaterThan(0);
      expect(words!.left - icon!.right, tag).toBeGreaterThanOrEqual(0);
      expect(words!.left - icon!.right, tag).toBeLessThan(24);
      expect(await page.getByRole(tag === 'ir-switch' ? 'switch' : tag === 'ir-radio' ? 'radio' : 'checkbox', { name, exact: true }).count(), tag).toBe(1);
    }
    const [words, control] = await page.$eval('ir-switch', element => [element.querySelector('span:not([data-ir-lead])')!, element.querySelector('input')!].map(part => part.getBoundingClientRect().toJSON() as DOMRect));
    expect(control!.left).toBeGreaterThan(words!.right + 100);
    await page.close();
  });
});

describe('pages turned by buttons', () => {
  test('say the current page, and are buttons, not links', async () => {
    const page = await open('pages');
    const nav = page.getByRole('navigation', { name: 'Pages' });
    expect(await nav.locator('[aria-current=page]').allTextContents()).toEqual(['2']);
    expect(await nav.locator('a').count()).toBe(0);
    expect((await nav.locator('button').allTextContents()).map(text => text.trim())).toEqual(['Previous', '1', '2', '3', '4', '5', '9', 'Next']);
    await page.close();
  });

  test.each(['a', 'b', 'c'])('are drawn as the links are, in brand %s', async brand => {
    const page = await open('pages', brand);
    const look = (selector: string): Promise<[number, ...unknown[]]> =>
      page.$eval(selector, element => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return [box.width, box.height, style.borderTopColor, style.backgroundColor, style.fontWeight, style.color, style.fontSize, element.querySelector('[data-ir-chevron]') !== null];
      });
    for (const name of ['[aria-current=page]', ':is(a,button) >> nth=0', ':is(a,button) >> nth=-1']) {
      const [width, ...button] = await look(`[aria-label=Pages] ${name}`);
      const [wide, ...link] = await look(`[aria-label=Links] ${name}`);
      expect(button, name).toEqual(link);
      // The browser lays out a button's words to within a pixel or two of a link's.
      expect(Math.abs(width - wide), name).toBeLessThan(2);
    }
    await page.close();
  });

  test('ask for a page when pressed', async () => {
    const page = await open('pages');
    const nav = page.getByRole('navigation', { name: 'Pages' });
    const current = nav.locator('[aria-current=page]');
    await nav.getByRole('button', { name: '3' }).press('Enter');
    expect((await current.textContent())?.trim()).toBe('3');
    await nav.getByRole('button', { name: 'Next' }).click();
    expect((await current.textContent())?.trim()).toBe('4');
    await nav.getByRole('button', { name: 'Previous' }).click();
    expect((await current.textContent())?.trim()).toBe('3');
    await page.close();
  });
});

describe('a select with nothing chosen and no words', () => {
  test('is what value "" draws: it is empty, keeps its name, stays so when drawn again, and a label inside rests', async () => {
    const page = await open('blank');
    const picked = (id: string): Promise<number> => page.$eval(`#${id} select, select#${id}`, select => (select as HTMLSelectElement).selectedIndex);
    for (const id of ['plain', 'inside']) expect(await picked(id), id).toBe(-1);
    expect(await page.getByRole('combobox', { name: 'Fruit' }).count()).toBeGreaterThan(0);
    await page.$eval('ir-select', element => element.setAttribute('maxwidth', 'full'));
    expect(await picked('plain')).toBe(-1);
    const [label, select] = await page.$eval('ir-select[labelplace]', element => [element.querySelector('label')!, element.querySelector('select')!].map(part => part.getBoundingClientRect().toJSON() as DOMRect));
    expect(label!.top + label!.height / 2).toBeGreaterThan(select!.top + select!.height / 4);
    await page.selectOption('select#plain', 'Cherry');
    expect(await picked('plain')).toBe(1);
    await page.close();
  });
});

describe('room that changes with the screen', () => {
  test('paddinginline "3 sm:5" is one step on a phone and another from the small screen up', async () => {
    const page = await open('room');
    const sides = (): Promise<string[]> => page.$$eval('main ir-stack, main ir-row, main ir-card, main ir-region, main ir-bar', all => all.map(element => getComputedStyle(element).paddingLeft));
    await page.setViewportSize({ width: 390, height: 700 });
    const narrow = await sides();
    await page.setViewportSize({ width: 800, height: 700 });
    const wide = await sides();
    expect(narrow.length).toBe(5);
    for (const [index, side] of narrow.entries()) expect(parseFloat(wide[index]!), String(index)).toBeGreaterThan(parseFloat(side));
    await page.close();
  });
});

describe('a field filled or with a line under it, and a thin progress bar', () => {
  test('are brand settings, and a label inside still starts where the words do', async () => {
    const page = await open('underline');
    const look = await page.$eval('ir-text-field:nth-of-type(2) input', input => {
      const style = getComputedStyle(input);
      return [style.borderTopWidth, style.borderBottomWidth, style.backgroundColor];
    });
    expect(look).toEqual(['0px', '1px', 'rgb(238, 238, 238)']);
    const [label, input] = await page.$eval('ir-text-field[labelplace]', element => [element.querySelector('label')!, element.querySelector('input')!].map(part => part.getBoundingClientRect().toJSON() as DOMRect));
    const padding = await page.$eval('ir-text-field[labelplace] input', element => parseFloat(getComputedStyle(element).paddingLeft));
    expect(Math.abs(label!.left - (input!.left + padding))).toBeLessThan(2);
    expect(await page.$eval('progress', bar => getComputedStyle(bar).height)).toBe('3px');
    await page.close();
  });
});

describe('a file button with an icon', () => {
  test('shows it before the words or alone, keeps its name, and still opens the chooser by keyboard', async () => {
    const page = await open('file');
    const widths = await page.$$eval('ir-file-field [data-ir-file-face]', faces => faces.map(face => [face.querySelector('[data-ir-icon], svg')!.getBoundingClientRect().width, face.querySelector('span:not(:has(svg))')!.getBoundingClientRect().width, face.getBoundingClientRect().width]));
    expect(widths[0]![0]).toBeGreaterThan(0);
    expect(widths[1]![1]).toBeLessThanOrEqual(1);
    expect(widths[1]![2]).toBeLessThan(widths[0]![2]!);
    expect(widths[1]![2]).toBeGreaterThanOrEqual(24);
    await page.getByRole('button', { name: 'Attach a file' }).focus();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);
    expect(chooser).toBeDefined();
    await page.close();
  });
});

describe('an avatar that opens an account menu: a card holding it and a menu whose button covers the card', () => {
  const trigger = (page: Page) => page.getByRole('button', { name: 'Account' });
  const shown = (page: Page): Promise<boolean> => page.getByRole('menuitem', { name: 'Settings' }).isVisible();

  test('opens with a press on the avatar, closes, and its items are pressed on their own', async () => {
    const page = await open('account');
    const avatar = (await page.locator('ir-avatar').boundingBox())!;
    await page.mouse.click(avatar.x + avatar.width / 2, avatar.y + avatar.height / 2);
    expect(await shown(page)).toBe(true);
    expect(await trigger(page).getAttribute('aria-expanded')).toBe('true');
    await page.mouse.click(600, 500);
    expect(await shown(page)).toBe(false);
    await page.mouse.click(avatar.x + 2, avatar.y + 2);
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    expect(await shown(page)).toBe(false);
    await page.close();
  });

  test('opens by keyboard, moves, and Escape gives focus back', async () => {
    const page = await open('account');
    await page.keyboard.press('Tab');
    expect(await trigger(page).evaluate(button => button === document.activeElement)).toBe(true);
    await page.keyboard.press('Enter');
    expect(await shown(page)).toBe(true);
    const focused = (): Promise<string | undefined> => page.evaluate(() => document.activeElement?.textContent?.trim());
    expect(await focused()).toBe('Settings');
    await page.keyboard.press('ArrowDown');
    expect(await focused()).toBe('Sign out');
    await page.keyboard.press('Escape');
    expect(await shown(page)).toBe(false);
    expect(await trigger(page).evaluate(button => button === document.activeElement)).toBe(true);
    await page.close();
  });
});
