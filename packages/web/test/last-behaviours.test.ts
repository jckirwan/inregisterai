import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** What pages rebuilt from other kits still lost with the keyboard, and the looks beside them, in a browser with the stylesheet a site loads. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-last-behaviours-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'last-behaviours-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Last behaviours</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css">${url.searchParams.has('moves') ? '' : '<style>*{transition:none!important;animation:none!important}</style>'}</head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 60_000);

async function open(name: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  page.setDefaultTimeout(8000);
  await page.goto(`http://localhost:${server.port}/t?case=${name}`);
  await page.waitForSelector('body[data-ready]');
  expect(await page.evaluate('window.problems')).toEqual([]);
  return page;
}

const run = <T>(page: Page, script: string): Promise<T> => page.evaluate(script) as Promise<T>;
const settle = (page: Page): Promise<void> => page.waitForTimeout(250);
const focused = (page: Page): Promise<string> => run(page, `(document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent).trim()`);

test('Escape in a field with no fitting choice puts the chosen words back, as Tab does', async () => {
  const page = await open('kept');
  const field = page.getByRole('combobox', { name: 'City' });
  for (const key of ['Tab', 'Escape']) {
    await field.fill('zzz');
    await settle(page);
    expect(await field.getAttribute('aria-expanded')).toBe('false');
    await page.keyboard.press(key);
    await settle(page);
    expect({ key, words: await field.inputValue() }).toEqual({ key, words: 'Paris' });
  }
  // Once it is put back there is nothing left to put away, so the next Escape is the page's.
  await run(page, `document.addEventListener('keydown', event => { window.held = event.defaultPrevented; })`);
  await page.keyboard.press('Escape');
  expect(await run<boolean>(page, 'window.held')).toBe(false);
  await page.close();
}, 30_000);

test('a press on the words that name a button over a list puts focus on the button', async () => {
  const page = await open('named');
  await page.getByText('Town').click();
  expect(await focused(page)).toBe('Pick');
  expect(await page.getByRole('combobox', { name: 'Town' }).getAttribute('aria-expanded')).toBe('false');
  await page.close();
}, 30_000);

const opened = (page: Page): Promise<string[]> => run(page, `[...document.querySelectorAll('button[aria-expanded="true"]')].map(one => one.textContent.trim())`);

test('a popover of a group stays open on the next button, and Shift and Tab goes back into it', async () => {
  const page = await open('group');
  await page.getByRole('button', { name: 'One', exact: true }).focus();
  await page.keyboard.press('Enter');
  await settle(page);
  const walked: string[] = [];
  for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Tab']) {
    await page.keyboard.press(key);
    walked.push(await focused(page));
  }
  expect(walked).toEqual(['One first', 'One last', 'Two', 'One last', 'Two']);
  expect(await opened(page)).toEqual(['One']);
  // Escape on another button of the group puts it away, and focus stays where the person is.
  await page.keyboard.press('Escape');
  await settle(page);
  expect({ open: await opened(page), at: await focused(page) }).toEqual({ open: [], at: 'Two' });
  await page.close();
}, 30_000);

test('one popover of a group is open at a time, and none once focus leaves the group', async () => {
  const page = await open('group');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('One').focus();
  await page.keyboard.press('Enter');
  await settle(page);
  await button('Two').focus();
  await page.keyboard.press('Enter');
  await settle(page);
  expect(await opened(page)).toEqual(['Two']);
  expect(await run<boolean>(page, `document.activeElement.closest('ir-card') !== null`)).toBe(true);
  await button('Three').click();
  await settle(page);
  expect(await opened(page)).toEqual(['Three']);
  await button('One').focus();
  expect(await opened(page)).toEqual(['Three']);
  await button('After').focus();
  await settle(page);
  expect(await opened(page)).toEqual([]);
  await page.close();
}, 30_000);

test('a popover with no group, or one that would hide the button focus went to, is put away', async () => {
  for (const name of ['alone', 'covers']) {
    const page = await open(name);
    await page.getByRole('button', { name: 'One', exact: true }).focus();
    await page.keyboard.press('Enter');
    await settle(page);
    await page.getByRole('button', { name: 'Two', exact: true }).focus();
    await settle(page);
    expect({ name, open: await opened(page) }).toEqual({ name, open: [] });
    await page.close();
  }
}, 30_000);

test('with lettertakes a letter on a closed select picks its match and leaves the list closed', async () => {
  const page = await open('letters');
  await run(page, `(window.said = [], document.ariaNotify = words => window.said.push(words))`);
  for (const field of await page.getByRole('combobox', { name: 'Town' }).all()) {
    await field.focus();
    const seen: string[] = [];
    for (const key of ['a', 'a', 'z']) {
      await page.keyboard.press(key);
      seen.push((await field.textContent())!.trim());
      await page.waitForTimeout(750);
    }
    // Porto cannot be taken, and letters typed close together add up.
    await page.keyboard.type('pr');
    seen.push((await field.textContent())!.trim());
    await settle(page);
    expect({ seen, open: await field.getAttribute('aria-expanded'), at: await focused(page) }).toEqual({ seen: ['Amsterdam', 'Athens', 'Athens', 'Prague'], open: 'false', at: 'Prague' });
    expect(await run<string[]>(page, 'window.said.splice(0)')).toEqual(['Amsterdam', 'Athens', 'Paris', 'Prague']);
  }
  await page.close();
}, 30_000);

test('without it a letter opens the list at its match, as before', async () => {
  const page = await open('opens');
  await page.getByRole('combobox', { name: 'Town' }).focus();
  await page.keyboard.press('p');
  await settle(page);
  expect(await focused(page)).toBe('Paris');
  await page.keyboard.press('Escape');
  await settle(page);
  // A press on the words that name it goes to the button.
  await page.getByText('Town').click();
  expect(await focused(page)).toBe('Pick');
  await page.close();
}, 30_000);

test('a scroll bar shown on hover stays for a named time after the pointer has gone', async () => {
  const page = await open('bars&moves');
  const shown = (label: string) => run<boolean>(page, `getComputedStyle(document.querySelector('[aria-label="${label}"]')).scrollbarColor !== 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)'`);
  const seen: Record<string, boolean[]> = {};
  for (const label of ['At once', 'Short', 'Long']) {
    await page.getByRole('region', { name: label }).hover();
    await page.waitForTimeout(50);
    seen[label] = [await shown(label)];
    await page.mouse.move(990, 690);
    for (const wait of [150, 900, 1100]) {
      await page.waitForTimeout(wait);
      seen[label].push(await shown(label));
    }
  }
  expect(seen).toEqual({ 'At once': [true, false, false, false], Short: [true, true, false, false], Long: [true, true, true, false] });
  await page.close();
}, 30_000);

test('a label beside its field lines up with the others, and stands above where there is no room', async () => {
  const page = await open('labels');
  const places = (): Promise<{ name: string; label: number[]; field: number[] }[]> => run(page, `[...document.querySelectorAll('ir-stack > [label]')].map(host => {
    const label = host.querySelector('label').getBoundingClientRect();
    const field = host.querySelector(':scope > [data-ir-field-box], :scope > [data-ir-mid], :scope > input:not([type=hidden]), :scope > textarea, :scope > select, :scope > div').getBoundingClientRect();
    return { name: host.getAttribute('label'), label: [label.left, label.right, label.top, label.bottom].map(Math.round), field: [field.left, field.right, field.top, field.bottom].map(Math.round) };
  })`);
  const wide = await places();
  expect(wide.length).toBe(10);
  for (const { name, label, field } of wide) {
    // 10rem of label and the gap between, in every kind of field, with the label on the field's first line.
    expect({ name, label: label[1]! - label[0]!, starts: field[0]!, beside: label[2]! >= field[2]! && label[2]! < field[2]! + 30 }).toEqual({ name, label: 160, starts: wide[0]!.field[0]!, beside: true });
  }
  await page.setViewportSize({ width: 320, height: 700 });
  // A field of a few characters still has room beside its label there.
  for (const { name, label, field } of (await places()).filter(one => one.name !== 'Code')) expect({ name, above: label[3]! <= field[2]!, starts: field[0], fits: field[1]! <= 320 }).toEqual({ name, above: true, starts: label[0], fits: true });
  await page.close();
}, 30_000);

test('the mark of a navigation may follow the open button alone, past the link of the current page', async () => {
  const page = await open('marked');
  await settle(page);
  const mark = (): Promise<string | null> => run(page, `document.querySelector('ir-row').getAttribute('data-ir-mark')`);
  expect(await page.getByRole('link', { name: 'Here' }).getAttribute('aria-current')).toBe('page');
  expect(await mark()).toBe(null);
  await page.getByRole('button', { name: 'Start' }).click();
  await settle(page);
  expect(await mark()).toBe('line');
  expect(await run<number>(page, `Math.round(parseFloat(document.querySelector('ir-row').style.getPropertyValue('--ir-mark-w')) - document.querySelector('ir-row button').getBoundingClientRect().width)`)).toBe(0);
  await page.close();
}, 30_000);

test('a field of tags that can each be chosen and taken away is walked by its keys, and back to the field', async () => {
  const page = await open('tags');
  const field = page.getByRole('textbox', { name: 'Colours' });
  await field.fill('Blue');
  await page.keyboard.press('Enter');
  await settle(page);
  const row = (): Promise<string> => run(page, `(document.activeElement.closest('[role=row]')?.textContent ?? document.activeElement.localName).trim()`);
  // Backspace in the empty field goes to the last tag, whichever held the stop before.
  await page.keyboard.press('Backspace');
  expect(await row()).toBe('Blue');
  await page.keyboard.press('Space');
  await settle(page);
  expect(await page.getByRole('button', { name: 'Blue', exact: true }).getAttribute('aria-pressed')).toBe('true');
  // Past the last tag and its two buttons is the field again.
  for (const _ of [1, 2, 3]) await page.keyboard.press('ArrowRight');
  expect(await row()).toBe('input');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Delete');
  await settle(page);
  expect(await page.getByRole('row').count()).toBe(2);
  await page.close();
}, 30_000);

test('typing finds a row of a grid list, and a field in a row keeps its letters', async () => {
  const page = await open('typed');
  const row = (): Promise<string> => run(page, `document.activeElement.getAttribute('role') === 'row' ? document.activeElement.textContent.trim().split('Open')[0] : document.activeElement.localName`);
  await page.getByRole('row').first().focus();
  await page.keyboard.press('b');
  expect(await row()).toBe('Brief');
  await page.waitForTimeout(800);
  await page.keyboard.type('bu');
  expect(await row()).toBe('Budget');
  // From a button in a row too.
  await page.waitForTimeout(800);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('n');
  expect(await row()).toBe('Notes');
  const field = page.getByRole('textbox').first();
  await field.focus();
  await page.keyboard.type('no');
  expect(await field.inputValue()).toBe('no');
  await page.close();
}, 30_000);

test('a column of hours in a scrolling box opens with the chosen hour in view, standing and in a popover', async () => {
  const page = await open('column');
  await settle(page);
  const seen = (at: number): Promise<object> => page.evaluate(at => {
    const list = [...document.querySelectorAll('[role=listbox]')][at]!;
    const box = list.closest('ir-scroll-box')!;
    const chosen = list.querySelector('[aria-selected=true]')!;
    const [outer, inner] = [box.getBoundingClientRect(), chosen.getBoundingClientRect()];
    return { words: chosen.textContent!.trim(), marked: list.querySelectorAll('[aria-selected=true]').length, scrolls: list.scrollHeight > outer.height, inView: inner.height > 0 && inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1, stops: [...list.querySelectorAll<HTMLElement>('*')].filter(one => one.tabIndex === 0).length, page: scrollY };
  }, at);
  const wanted = { words: '18', marked: 1, scrolls: true, inView: true, stops: 1, page: 0 };
  expect(await seen(0)).toEqual(wanted);
  await page.getByRole('button', { name: 'Time' }).click();
  await settle(page);
  expect(await seen(1)).toEqual(wanted);
  await page.close();
}, 30_000);

test('a column of hours may open with the chosen hour at its top', async () => {
  const page = await open('columntop');
  await settle(page);
  const gap = await run<number>(page, `(() => { const list = document.querySelector('[role=listbox]'); const box = list.scrollHeight > list.clientHeight ? list : list.closest('ir-scroll-box'); return list.querySelector('[aria-selected=true]').getBoundingClientRect().top - box.getBoundingClientRect().top; })()`);
  expect(Math.abs(gap)).toBeLessThanOrEqual(2);
  await page.close();
}, 30_000);

test('the fields of a colour are set by a picker beside them, and the picker by the fields', async () => {
  const page = await open('colours');
  const fields = (): Promise<string[]> => Promise.all([...['Hex'].map(name => page.getByRole('textbox', { name })), ...['Red', 'Green', 'Blue', 'Opacity'].map(name => page.getByRole('spinbutton', { name }))].map(one => one.inputValue()));
  expect(await fields()).toEqual(['#102030', '16', '32', '48', '100']);
  const typed = page.getByRole('textbox', { name: 'Typed' });
  await typed.fill('#ff8000');
  await typed.press('Tab');
  await settle(page);
  expect(await fields()).toEqual(['#ff8000', '255', '128', '0', '100']);
  const blue = page.getByRole('spinbutton', { name: 'Blue' });
  await blue.fill('255');
  await blue.press('Tab');
  await settle(page);
  expect(await typed.inputValue()).toBe('#ff80ff');
  // The picker again, once the fields have been used.
  await typed.fill('#001122');
  await typed.press('Tab');
  await settle(page);
  expect(await fields()).toEqual(['#001122', '0', '17', '34', '100']);
  await page.close();
}, 30_000);

test('a dragged item that is neither a file nor words is taken by its kind, dropped or pasted, and another kind is left alone', async () => {
  const page = await open('dragged');
  /** Sends a drag or a paste of one kind to the button in the place, and says whether the page took it. */
  const send = (type: string, kind: string, value: string, outside = false): Promise<boolean> =>
    page.evaluate(
      ([type, kind, value, outside]) => {
        const data = new DataTransfer();
        data.setData(kind, value);
        const event = type === 'paste' ? new ClipboardEvent(type, { clipboardData: data, bubbles: true, cancelable: true, composed: true }) : new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true, composed: true });
        (outside ? document.body : document.querySelector('button')!).dispatchEvent(event);
        return event.defaultPrevented;
      },
      [type, kind, value, outside] as const,
    );
  const words = async (): Promise<string> => {
    await settle(page);
    return run(page, `[...document.querySelectorAll('ir-text')].map(one => one.textContent.trim()).join('|')`);
  };
  expect(await send('dragover', 'application/x-card', '7')).toBe(true);
  expect(await words()).toBe('|over');
  expect(await send('dragover', 'application/x-card', '7', true)).toBe(false);
  expect(await words()).toBe('|out');
  expect(await send('drop', 'application/x-card', '7')).toBe(true);
  expect(await words()).toBe('application/x-card = 7|out');
  expect(await send('dragover', 'application/x-other', '8')).toBe(false);
  expect(await send('drop', 'application/x-other', '8')).toBe(false);
  expect(await send('drop', 'application/x-card', '9', true)).toBe(false);
  expect(await send('paste', 'text/uri-list', 'https://example.com/')).toBe(true);
  expect(await words()).toBe('text/uri-list = https://example.com/|out');
  await page.close();
}, 30_000);
