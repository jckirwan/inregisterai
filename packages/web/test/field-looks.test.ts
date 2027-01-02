import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Looks of a field (record 0117, issue 375), measured in Chromium with the brand's settings unset and set. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET = { '--max-width-regular': '250px', '--text-small': '0.875rem', '--button-size': '0.875rem', '--small-leading': '1.43', '--reason-place': 'beside' };

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let plainSheet: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'field-looks-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  Object.assign(site.brands['a'] ?? {}, SET);
  plainSheet = brandStylesheet(definition);
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/plain.css': plainSheet, '/set.css': brandStylesheet(site) };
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

/** A folder to put pictures in, for a person to look at. None unless asked. */
const SHOTS = process.env['FIELD_SHOTS'];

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
const width = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!.width;
const row = (...items: unknown[]) => [{ use: 'row', slots: { items } }];
const option = (label: string) => ({ use: 'option', props: { value: label }, text: { label } });

describe('a field in a row', () => {
  const one = (use: string, props: Record<string, unknown>) => row({ use, props: { name: 'n', field: 'f', maxwidth: 'regular', ...props }, text: { label: 'Filter' }, ...(use === 'select' ? { slots: { options: [option('A')] } } : {}) }, { use: 'button', text: { label: 'Go' } });
  const USES = ['text-field', 'text-area', 'number-field', 'date-field', 'time-field', 'select'];

  test('is as wide as what it holds, and with fullwidth takes its whole maxwidth step', async () => {
    for (const use of USES) {
      const plain = await open(one(use, {}), { brands: 'set' });
      expect(await width(plain, `ir-${use}`)).toBeLessThan(250);
      await plain.close();
      const full = await open(one(use, { fullwidth: true }), { brands: 'set' });
      expect([use, await width(full, `ir-${use}`)]).toEqual([use, 250]);
      // The control in it fills it, and the button stays on the same line.
      expect(await width(full, `ir-${use} :is(input,select,textarea)`)).toBe(250);
      await full.close();
    }
  }, 60_000);

  test('gives way where the row is narrower', async () => {
    const page = await open(one('text-field', { fullwidth: true }), { brands: 'set', width: 220 });
    expect(await width(page, 'ir-text-field')).toBeLessThanOrEqual(await width(page, 'ir-row'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.close();
  });
});

describe('a field with no edge at rest', () => {
  const composition = [
    { use: 'text-area', props: { field: 'a', name: 'a', look: 'bare' }, text: { placeholder: 'Write a message' } },
    { use: 'text-field', props: { name: 't', field: 't', look: 'bare' }, text: { label: 'Search', placeholder: 'Search' } },
    { use: 'text-field', props: { name: 'o', field: 'o' }, text: { label: 'Own' } },
    { use: 'select', props: { field: 's', name: 's', look: 'bare' }, slots: { options: [option('10'), option('20')] } },
  ];
  const CLEAR = 'rgba(0, 0, 0, 0)';

  test('has no line and no fill, is as tall as the rest, and has its edge under a pointer and its ring in use', async () => {
    const page = await open(composition);
    for (const id of ['#a', '#t', '#s']) expect([await style(page, id, 'border-top-color'), await style(page, id, 'background-color')]).toEqual([CLEAR, CLEAR]);
    expect((await page.locator('#t').boundingBox())!.height).toBe((await page.locator('#o').boundingBox())!.height);
    await page.hover('#t');
    expect(await style(page, '#t', 'border-top-color')).not.toBe(CLEAR);
    await page.focus('#a');
    expect(await style(page, '#a', 'outline-style')).toBe('solid');
    // The arrow of a select says it is one, at rest.
    expect(await page.locator('ir-select > [data-ir-icon]').count()).toBe(1);
    await page.close();
  });

  test('has the edge of an error', async () => {
    const page = await open([...composition, { use: 'field-error', props: { for: 't' }, text: { text: 'Too short' } }]);
    expect(await style(page, '#t', 'border-top-color')).not.toBe(CLEAR);
    await page.close();
  });
});

describe('a bare field with words in it', () => {
  test('has a line under it at rest, with no pointer needed, and loses it when emptied', async () => {
    const page = await open([
      { use: 'text-field', props: { name: 't', field: 't', look: 'bare' }, text: { label: 'Search', placeholder: 'Search' } },
      { use: 'text-area', props: { name: 'a', field: 'a', look: 'bare' }, text: { placeholder: 'Write' } },
      { use: 'text-field', props: { name: 'n', field: 'n', look: 'bare' }, text: { label: 'No example' } },
    ]);
    for (const id of ['#t', '#a']) {
      expect(await style(page, id, 'box-shadow')).toBe('none');
      await page.fill(id, 'Words');
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      expect(await style(page, id, 'box-shadow')).toContain('inset');
      await page.fill(id, '');
      expect(await style(page, id, 'box-shadow')).toBe('none');
    }
    expect(await style(page, '#n', 'box-shadow')).toContain('inset');
    await page.close();
  });
});

describe('a code in boxes', () => {
  const code = (extra: Record<string, unknown> = {}, more: unknown[] = []) => [{ use: 'text-field', props: { name: 'code', field: 'code', boxes: true, digits: true, minlength: 6, maxlength: 6, autocomplete: 'one-time-code', ...extra }, text: { label: 'Code', invalid: 'Six digits' } }, ...more];
  const value = (page: Page) => page.locator('#code').inputValue();
  /** How far the middle of each digit is from the middle of its box, read from a picture of the row, one box at a time. */
  const offMiddle = (page: Page) =>
    page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('#code')!;
      const look = getComputedStyle(input);
      const context = document.createElement('canvas').getContext('2d')!;
      context.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
      const digit = context.measureText('0').width;
      const start = input.getBoundingClientRect().left + parseFloat(look.paddingLeft);
      const step = digit + parseFloat(look.letterSpacing);
      return [...input.parentElement!.querySelectorAll('span')].map((box, index) => {
        const place = box.getBoundingClientRect();
        return Math.abs(start + index * step + digit / 2 - (place.left + place.width / 2));
      });
    });

  test('is one input with one name over a box for each digit, told apart by nothing else', async () => {
    const page = await open(code());
    expect(await page.getByRole('textbox').count()).toBe(1);
    expect(await page.getByRole('textbox', { name: 'Code' }).getAttribute('autocomplete')).toBe('one-time-code');
    expect(await page.locator('#code').getAttribute('inputmode')).toBe('numeric');
    expect(await page.locator('[data-ir-code] > span[aria-hidden=true]').count()).toBe(6);
    for (const off of await offMiddle(page)) expect(off).toBeLessThan(1.5);
    expect((await page.locator('[data-ir-code] > span').first().boundingBox())!.width).toBeGreaterThanOrEqual(43);
    await page.close();
  });

  test('is typed, moved in and cleared with the keys, takes digits alone and stops at the last box', async () => {
    const page = await open(code());
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('code');
    expect(await style(page, '[data-ir-code]', 'outline-style')).toBe('solid');
    await page.keyboard.type('12a3-4567');
    expect(await value(page)).toBe('123456');
    // The row does not slide along under the boxes when it is full.
    expect(await page.locator('#code').evaluate(element => element.scrollLeft)).toBe(0);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Backspace');
    expect(await value(page)).toBe('12346');
    await page.keyboard.type('9');
    expect(await value(page)).toBe('123496');
    await page.close();
  });

  test('takes a paste whole, with the spaces and hyphens left out, and says it changed', async () => {
    const page = await open(code());
    await page.locator('#code').focus();
    const paste = (text: string) =>
      page.evaluate(words => {
        const data = new DataTransfer();
        data.setData('text/plain', words);
        const input = document.querySelector<HTMLInputElement>('#code')!;
        return input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      }, text);
    // It is left to the browser when there is nothing to take out.
    expect(await paste('123456')).toBe(true);
    await page.evaluate(() => document.querySelector('ir-text-field')!.addEventListener('change', event => Reflect.set(window, 'said', (event as CustomEvent).detail.value)));
    expect(await paste('123 456')).toBe(false);
    expect(await value(page)).toBe('123456');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => Reflect.get(window, 'said'))).toBe('123456');
    await page.close();
  });

  test('fits a narrow screen, and runs from the left where the page is read the other way', async () => {
    const page = await open(code(), { width: 220, dir: 'rtl' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const off of await offMiddle(page)) expect(off).toBeLessThan(1.5);
    await page.close();
  });

  test('keeps what is typed and the input when a setting changes, and shows an error and a disabled code', async () => {
    const page = await open(code({}, [{ use: 'field-error', props: { for: 'code' }, text: { text: 'Wrong code' } }]));
    const line = await style(page, '[data-ir-code] > span', 'border-top-color');
    const clean = await open(code());
    expect(line).not.toBe(await style(clean, '[data-ir-code] > span', 'border-top-color'));
    await clean.locator('#code').fill('123');
    await clean.evaluate(() => {
      Reflect.set(window, 'kept', document.querySelector('#code'));
      document.querySelector('ir-text-field')!.setAttribute('boxes', 'false');
    });
    expect(await clean.locator('[data-ir-code]').count()).toBe(0);
    await clean.evaluate(() => document.querySelector('ir-text-field')!.setAttribute('boxes', 'true'));
    expect(await clean.evaluate(() => Reflect.get(window, 'kept') === document.querySelector('#code'))).toBe(true);
    expect(await value(clean)).toBe('123');
    await clean.evaluate(() => {
      document.querySelector('ir-text-field')!.setAttribute('reason', 'Ask for a code first');
      document.querySelector('ir-text-field')!.setAttribute('disabled', 'true');
    });
    expect(await style(clean, '[data-ir-code] > span', 'border-top-style')).toBe('dashed');
    expect(await clean.locator('#code').getAttribute('aria-disabled')).toBe('true');
    await clean.close();
    await page.close();
  });
});

describe('a code in boxes, as people set their own screens', () => {
  const code = [{ use: 'text-field', props: { name: 'code', field: 'code', boxes: true, digits: true, maxlength: 6, value: '123456' }, text: { label: 'Code', invalid: 'Six digits' } }];

  test('fits and keeps every box at 200% and 400% zoom', async () => {
    for (const zoom of [2, 4]) {
      const page = await browser.newPage({ viewport: { width: 1280 / zoom, height: 800 / zoom }, deviceScaleFactor: zoom });
      await mount(page, code);
      const seen = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, room: innerWidth, boxes: [...document.querySelectorAll('[data-ir-code] > span')].map(box => box.getBoundingClientRect()).map(box => box.width > 20 && box.left >= 0 && box.right <= innerWidth) }));
      expect(seen.wide).toBeLessThanOrEqual(seen.room);
      expect(seen.boxes).toEqual([true, true, true, true, true, true]);
      if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/zoom-${zoom}.png` });
      await page.close();
    }
  });

  test('is one long box with the letter spacing a person sets, so no edge runs through a digit, and boxes again without it', async () => {
    const page = await open(code);
    await page.focus('#code');
    expect(await page.locator('[data-ir-code] > span').count()).toBe(6);
    await page.evaluate(() => document.querySelectorAll<HTMLElement>('*').forEach(element => element.style.setProperty('letter-spacing', '0.12em', 'important')));
    await page.keyboard.press('End');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('6');
    expect(await page.locator('[data-ir-code] > span').count()).toBe(1);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('code');
    const seen = await page.locator('#code').evaluate(element => ({ spacing: parseFloat(getComputedStyle(element).letterSpacing) / parseFloat(getComputedStyle(element).fontSize), slid: element.scrollLeft, value: (element as HTMLInputElement).value }));
    // The person's spacing is in force, not the block's.
    expect(seen.spacing).toBeCloseTo(0.12, 2);
    expect(seen).toMatchObject({ slid: 0, value: '123456' });
    if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/spacing.png` });
    await page.locator('#code').evaluate(element => element.style.removeProperty('letter-spacing'));
    await page.keyboard.press('Backspace');
    expect(await page.locator('[data-ir-code] > span').count()).toBe(6);
    await page.close();
  });

  test('has its boxes, its digits and its ring in forced colours', async () => {
    const page = await open(code);
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    await page.focus('#code');
    const behind = await style(page, 'body', 'background-color');
    const [box, digits, ring, over] = await Promise.all([style(page, '[data-ir-code] > span', 'border-top-color'), style(page, '#code', 'color'), style(page, '[data-ir-code]', 'outline-color'), style(page, '#code', 'background-color')]);
    for (const colour of [box, digits, ring]) expect(colour).not.toBe(behind);
    // The input over the boxes is see-through still, so it hides none of them.
    expect(over).toMatch(/, 0\)$/);
    if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/forced.png` });
    // The browser paints a plate behind words in forced colours, which would cut the sides out of the boxes. So the picture is read.
    const picture = (await page.locator('[data-ir-code]').screenshot()).toString('base64');
    const sides = await page.evaluate(async data => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      canvas.drawImage(image, 0, 0);
      const row = document.querySelector('[data-ir-code]')!.getBoundingClientRect();
      return [...document.querySelectorAll('[data-ir-code] > span')].map(box => canvas.getImageData(Math.round(box.getBoundingClientRect().left - row.left), Math.round(row.height / 2), 1, 1).data[0]);
    }, picture);
    expect(sides).toEqual([0, 0, 0, 0, 0, 0]);
    await page.close();
  });

  test('is a plain field when a value asks for more than 12', async () => {
    const page = await open([{ use: 'text-field', props: { name: 'code', field: 'code', boxes: true, digits: true, maxlength: 16 }, text: { label: 'Code', invalid: 'Digits' } }]);
    expect(await page.locator('[data-ir-code]').count()).toBe(0);
    await page.fill('#code', '1234567890123456');
    await page.close();
  });
});

describe('the size of the words of a field by screen', () => {
  test('is the first step on a phone and the later one from its size up', async () => {
    const fields = [
      { use: 'select', props: { field: 's', name: 's', size: 'lede md:small' }, slots: { options: [option('10')] } },
      { use: 'text-area', props: { field: 'a', name: 'a', size: 'lede md:small' } },
      { use: 'number-field', props: { field: 'n', name: 'n', size: 'lede md:small' } },
    ];
    const sizes = async (at: number) => {
      const page = await open(fields, { width: at });
      const found = await Promise.all(['#s', '#a', '#n'].map(id => style(page, id, 'font-size')));
      await page.close();
      return found.map(parseFloat);
    };
    const [phone, desk] = [await sizes(380), await sizes(1000)];
    for (const size of phone) expect(size).toBeGreaterThanOrEqual(16);
    for (const size of desk) expect(size).toBe(13);
  });
});

describe('the line height of small words', () => {
  const words = [
    { use: 'text-field', props: { name: 'l', labelleading: 'loose' }, text: { label: 'Loose' } },
    { use: 'field-label', props: { for: 't' }, text: { text: 'Label' } },
    { use: 'number-field', props: { field: 't', name: 't' } },
    { use: 'field-hint', props: { for: 't' }, text: { text: 'Hint' } },
    { use: 'button', text: { label: 'Save' } },
    { use: 'text', text: { text: 'Plain' } },
  ];
  const PARTS = ['ir-field-label label', 'ir-field-hint p', 'ir-button button'];

  test('is the brand\'s when it sets one, and the page\'s when it does not', async () => {
    const plain = await open(words);
    const before = await Promise.all(PARTS.map(part => style(plain, part, 'line-height')));
    const around = parseFloat(await style(plain, 'ir-text p', 'line-height')) / parseFloat(await style(plain, 'ir-text p', 'font-size'));
    for (const [index, part] of PARTS.entries()) expect(parseFloat(before[index]!) / parseFloat(await style(plain, part, 'font-size'))).toBeCloseTo(around, 2);
    await plain.close();
    const set = await open(words, { brands: 'set' });
    for (const part of PARTS) expect(Math.round(parseFloat(await style(set, part, 'line-height')))).toBe(20);
    // A leading step of its own wins.
    expect(parseFloat(await style(set, 'ir-text-field label', 'line-height'))).toBeGreaterThan(22);
    await set.close();
    // A brand that sets none has not one byte more.
    expect(plainSheet).not.toContain('line-height:var(--small-leading');
  });
});

describe('a reason beside a field with no room', () => {
  test('cuts no words, at any width', async () => {
    const why = 'Choose a country first, then the region is ready to be picked';
    const field = (use: string) => ({ use, props: { field: use, name: use, disabled: true }, text: { label: 'Region', reason: why } });
    for (const at of [160, 220, 320, 480, 800]) {
      const page = await open([field('text-field'), field('number-field'), field('text-area'), ...row(field('date-field'), { use: 'button', text: { label: 'Go' } })], { brands: 'set', width: at });
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-ir-reason]')].filter(note => {
          const place = note.getBoundingClientRect();
          const control = note.parentElement!.querySelector('input,textarea')!.getBoundingClientRect();
          const over = place.left < control.right - 0.5 && place.right > control.left + 0.5 && place.top < control.bottom - 0.5 && place.bottom > control.top + 0.5;
          return over || place.right > innerWidth + 0.5 || place.left < -0.5 || note.scrollWidth > note.clientWidth + 1;
        }).map(note => note.parentElement!.localName),
      );
      expect([at, cut]).toEqual([at, []]);
      await page.close();
    }
  }, 60_000);
});
