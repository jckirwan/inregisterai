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
      ['link', 'Inbox, work, 3, unread', ''],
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

/** What each send of the page's forms gathered. */
const sent = (page: Page): Promise<[string, Record<string, string>][]> => page.evaluate(() => Reflect.get(window, 'sent') as [string, Record<string, string>][]);

describe('a control does its form duties', () => {
  test('controls elsewhere are sent with the form they join, with the pressed button and the picked value', async () => {
    const page = await open();
    await page.getByRole('button', { name: 'Send' }).click();
    expect(await sent(page)).toEqual([['order.send', { gift: 'yes', terms: 'on', size: '30', extra: 'on', fruit: 'apple' }]]);
    // The pressed button's own pair goes with the send, as with any submit button.
    expect(await page.evaluate(() => new FormData(document.querySelector('#page form') as HTMLFormElement, document.querySelector('#page button[name="how"]') as HTMLElement).get('how'))).toBe('fast');
    await page.close();
  });

  test('a button that resets puts every field back to how it started', async () => {
    const page = await open();
    const [gift, extra] = [page.getByRole('switch', { name: 'Gift' }), page.getByRole('checkbox', { name: 'Extra' })];
    await gift.click();
    await extra.click();
    expect([await gift.isChecked(), await extra.isChecked()]).toEqual([false, false]);
    await page.getByRole('button', { name: 'Start again' }).click();
    await page.waitForTimeout(20);
    expect([await gift.isChecked(), await extra.isChecked()]).toEqual([true, true]);
    await page.close();
  });

  test('a full code is sent with no press, and the words that say so are read with it', async () => {
    const page = await open();
    const code = page.getByRole('textbox', { name: 'Code' });
    await code.pressSequentially('123');
    expect(await sent(page)).toEqual([]);
    await code.pressSequentially('4');
    await page.waitForTimeout(20);
    expect(await sent(page)).toEqual([['code.send', { code: '1234' }]]);
    expect(await page.getByRole('textbox', { name: 'Code', description: 'Sends by itself at four digits' }).count()).toBe(1);
    await page.close();
  });
});

describe('read only and waiting', () => {
  test('a read only box and slider say so and do not change', async () => {
    const page = await open();
    const terms = page.getByRole('checkbox', { name: 'Terms' });
    await terms.focus();
    await page.keyboard.press('Space');
    await terms.click();
    expect([await terms.isChecked(), await terms.getAttribute('aria-readonly')]).toEqual([true, 'true']);
    const slider = page.locator('#size');
    await slider.scrollIntoViewIfNeeded();
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('End');
    const box = (await slider.boundingBox())!;
    await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
    expect([await slider.inputValue(), await slider.getAttribute('aria-readonly')]).toEqual(['30', 'true']);
    await page.close();
  });

  test('a switch and a button waiting from outside are busy and ignore presses', async () => {
    const page = await open();
    const news = page.getByRole('switch', { name: 'News' });
    await news.focus();
    await page.keyboard.press('Space');
    expect([await news.isChecked(), await news.getAttribute('aria-busy'), await news.getAttribute('aria-disabled')]).toEqual([false, 'true', 'true']);
    const button = page.getByRole('button', { name: 'Export' });
    await page.waitForSelector('button[aria-busy="true"] [data-ir-ring]');
    expect(await button.getAttribute('aria-disabled')).toBe('true');
    await page.evaluate(() => document.querySelector('#page ir-button[waiting]')?.removeAttribute('waiting'));
    expect([await button.getAttribute('aria-busy'), await page.locator('#page button [data-ir-ring]').count()]).toEqual([null, 0]);
    await page.close();
  });
});

describe('a slider', () => {
  const middle = async (locator: import('playwright').Locator): Promise<{ x: number; y: number }> => {
    const box = (await locator.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  test('takes the larger step by Page Up, shows its value and says the words of a mark', async () => {
    const page = await open();
    const volume = page.getByRole('slider', { name: 'Volume' });
    await volume.focus();
    await page.keyboard.press('PageDown');
    expect([await volume.inputValue(), await volume.getAttribute('aria-valuetext')]).toEqual(['15', null]);
    await page.keyboard.press('ArrowRight');
    for (let at = 0; at < 9; at += 1) await page.keyboard.press('ArrowRight');
    expect([await volume.inputValue(), await volume.getAttribute('aria-valuetext')]).toEqual(['25', '25, Quiet']);
    expect(await page.locator('[data-ir-bubble]').first().textContent()).toBe('25');
    const quiet = await middle(page.locator('[data-ir-marks] > span', { hasText: 'Quiet' }).first());
    const bubble = await middle(page.locator('[data-ir-bubble]').first());
    expect(Math.abs(quiet.x - bubble.x)).toBeLessThan(2);
    await page.close();
  });

  test('stands upright, with more upwards', async () => {
    const page = await open();
    const height = page.getByRole('slider', { name: 'Height' });
    await height.scrollIntoViewIfNeeded();
    const box = (await height.boundingBox())!;
    expect(box.height).toBeGreaterThan(box.width);
    expect(await height.getAttribute('aria-orientation')).toBe('vertical');
    // The mark for more is over the mark for less, at the two ends of the line.
    const [low, high] = await page.locator('[data-ir-marks]').nth(1).locator(':scope > span').evaluateAll(marks => marks.map(mark => mark.getBoundingClientRect().top));
    expect((low as number) - (high as number)).toBeGreaterThan(box.height / 2);
    await height.focus();
    await page.keyboard.press('ArrowUp');
    expect(await height.inputValue()).toBe('76');
    // The value stands beside the thumb: three quarters of the way up.
    const bubble = (await page.locator('[data-ir-bubble]').nth(1).boundingBox())!;
    expect(Math.abs(bubble.y + bubble.height / 2 - (box.y + box.height * 0.25))).toBeLessThan(12);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height - 3);
    expect(Number(await height.inputValue())).toBeLessThan(10);
    await page.close();
  });

  test('several share one track, never pass each other, and a press moves the nearest', async () => {
    const page = await open();
    const [low, mid, high] = ['low', 'mid', 'high'].map(name => page.getByRole('slider', { name, exact: true })) as [import('playwright').Locator, import('playwright').Locator, import('playwright').Locator];
    const all = async (): Promise<number[]> => Promise.all([low, mid, high].map(async one => Number(await one.inputValue())));
    const boxes = await Promise.all([low, mid, high].map(async one => (await one.boundingBox())!.y));
    expect(new Set(boxes).size).toBe(1);
    await mid.focus();
    await page.keyboard.press('End');
    expect(await all()).toEqual([20, 75, 80]);
    await page.keyboard.press('Home');
    expect(await all()).toEqual([20, 25, 80]);
    await low.scrollIntoViewIfNeeded();
    const box = (await low.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.95, box.y + box.height / 2);
    const after = await all();
    expect(after[2] as number).toBeGreaterThan(90);
    // A drag of a thumb works, since only the thumbs take the pointer.
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    expect((await all())[0]).toBe(20);
    await page.close();
  });
});

