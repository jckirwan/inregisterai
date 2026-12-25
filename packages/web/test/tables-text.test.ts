import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Looks of tables, pagers, rich text, dividers and boxes that scroll (issue 375), measured in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

setDefaultTimeout(30_000);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'tables-text-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'shell-parts-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Parts</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body style="margin:0"><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

/** A page holding the HTML, drawn, at a screen of this width and 600 tall. */
async function open(html: string, width = 1280): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 600 }, reducedMotion: 'reduce' });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('body[data-ready]', { state: 'attached' });
  await page.evaluate(async body => {
    document.body.insertAdjacentHTML('afterbegin', body);
    await new Promise(done => setTimeout(done, 100));
  }, html);
  return page;
}

const box = (page: Page, selector: string): Promise<{ x: number; y: number; width: number; height: number }> =>
  page.$eval(selector, one => {
    const { x, y, width, height } = one.getBoundingClientRect();
    return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
  });

const css = (page: Page, selector: string, name: string): Promise<string> => page.$eval(selector, (one, wanted) => getComputedStyle(one).getPropertyValue(wanted), name);
const brand = (page: Page, settings: string) => page.addStyleTag({ content: `:root, [data-brand="a"] { ${settings} }` });

const LONG = 'A very long title that does not fit in the column it was given and so runs on and on past the end';
const table = (settings: string, first = '<ir-checkbox label="Pick" labelunseen="true" value="a" data-ir-slot="cells"></ir-checkbox>', second = `<ir-text text="${LONG}" data-ir-slot="cells"></ir-text>`): string =>
  `<ir-table id="t" caption="Tasks" ${settings}><ir-text text="A" data-ir-slot="headers"></ir-text><ir-text text="Title" data-ir-slot="headers"></ir-text><ir-text text="State" data-ir-slot="headers"></ir-text>${first}${second}<ir-text text="Open" data-ir-slot="cells"></ir-text></ir-table>`;

describe("the room at the sides of a table's cells", () => {
  const sides = (page: Page) => page.$$eval('th, td', cells => [...new Set(cells.map(cell => getComputedStyle(cell).paddingInlineStart))]);

  test("is the brand's third space until the brand says, for heads and cells alike", async () => {
    const page = await open(table(''));
    expect(await sides(page)).toEqual([await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--space-3'))]);
    await brand(page, '--table-cell-padding-inline: 20px');
    expect(await sides(page)).toEqual(['20px']);
    await page.close();
  });

  test('is the table\'s own when it names a step', async () => {
    const page = await open(table('paddinginline="2"'));
    await brand(page, '--table-cell-padding-inline: 20px');
    expect(await sides(page)).toEqual(['8px']);
    await page.close();
  });
});

describe('the widths of columns', () => {
  test('fit is no wider than a tick box and its room, and rest takes what is left', async () => {
    const wide = await open(table(''));
    const before = (await box(wide, 'td')).width;
    await wide.close();
    const page = await open(table('widths="fit rest regular"'));
    const tick = (await box(page, 'ir-checkbox')).width;
    const fit = (await box(page, 'td')).width;
    expect(fit).toBeLessThanOrEqual(Math.max(tick, 24) + 25);
    expect(fit).toBeLessThan(before);
    expect((await box(page, 'td:last-child')).width).toBe(144);
    expect((await box(page, 'table')).width).toBe((await box(page, '#t')).width);
    await page.close();
  });
});

describe('a cut column', () => {
  const cut = (page: Page) => page.$eval('td:nth-child(2) :is(p, a)', one => ({ over: one.scrollWidth > one.clientWidth, dots: getComputedStyle(one).textOverflow, height: one.getBoundingClientRect().height, words: one.textContent }));

  test('is its step wide on any screen, with its words on one line that ends in an ellipsis', async () => {
    for (const width of [1280, 360]) {
      const page = await open(table('widths="fit regular rest" cut="2"'), width);
      expect((await box(page, 'td:nth-child(2)')).width).toBe(144);
      expect(await cut(page)).toMatchObject({ over: true, dots: 'ellipsis', words: LONG });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.close();
    }
  });

  test('shows its words in full to the keyboard, at the one stop the table has', async () => {
    const page = await open(table('widths="fit regular rest" cut="2"', '<ir-text text="1" data-ir-slot="cells"></ir-text>'));
    const before = await cut(page);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('region');
    const whole = await cut(page);
    expect(whole.over).toBe(false);
    expect(whole.height).toBeGreaterThan(before.height * 2);
    expect((await box(page, 'td:nth-child(2)')).width).toBe(144);
    await page.keyboard.press('Tab');
    expect((await cut(page)).over).toBe(true);
    await page.close();
  });

  test('shows the words of a cell that is pressed, and cuts them at the next press', async () => {
    const page = await open(table('widths="fit regular rest" cut="2"'));
    await page.click('td:nth-child(2)');
    expect((await cut(page)).over).toBe(false);
    await page.click('td:nth-child(2)');
    expect((await cut(page)).over).toBe(true);
    await page.close();
  });

  test('cuts a link too, which keeps its tap height and is whole while it has focus', async () => {
    const page = await open(table('widths="fit regular rest" cut="2"', undefined, `<ir-link to="/a" label="${LONG}" data-ir-slot="cells"></ir-link>`));
    const link = await cut(page);
    expect(link).toMatchObject({ over: true, dots: 'ellipsis' });
    expect(link.height).toBeGreaterThanOrEqual(24);
    await page.focus('td a');
    expect((await cut(page)).over).toBe(false);
    await page.close();
  });

  test('is whole on paper', async () => {
    const page = await open(table('widths="fit regular rest" cut="2"'));
    await page.emulateMedia({ media: 'print' });
    expect((await cut(page)).over).toBe(false);
    await page.close();
  });
});

describe("the size of a table's heads", () => {
  test('is as it was until the brand says, plain and muted', async () => {
    for (const [look, size] of [['', 'var(--text-body)'], ['headlook="muted"', 'var(--text-small)']] as const) {
      const page = await open(`${table(look)}<p id="as" style="font-size: ${size}">x</p>`);
      expect(await css(page, 'th p', 'font-size')).toBe(await css(page, '#as', 'font-size'));
      await brand(page, '--table-head-size: 11px');
      expect(await css(page, 'th p', 'font-size')).toBe('11px');
      expect(await css(page, 'td p', 'font-size')).not.toBe('11px');
      await page.close();
    }
  });

  test('gives way to a size and a tone the use names', async () => {
    const page = await open('<ir-table caption="T" headlook="muted"><ir-text text="A" size="title" tone="danger" data-ir-slot="headers"></ir-text><ir-text text="x" data-ir-slot="cells"></ir-text></ir-table><ir-text id="as" text="A" size="title" tone="danger"></ir-text>');
    await brand(page, '--table-head-size: 11px');
    for (const name of ['font-size', 'color']) expect(await css(page, 'th p', name)).toBe(await css(page, '#as p', name));
    await page.close();
  });
});

describe('rich text with a tone', () => {
  const VALUE = JSON.stringify([{ heading: 3, parts: [{ text: 'Head' }] }, { parts: [{ text: 'Some words and ' }, { text: 'a link', link: '/a' }] }, { item: 'bullets', parts: [{ text: 'Item' }] }]).replaceAll('"', '&quot;');

  test('draws every word in it, and a link keeps its line', async () => {
    const page = await open(`<ir-rich-text id="r" tone="muted" value="${VALUE}"></ir-rich-text><ir-rich-text id="p" value="${VALUE}"></ir-rich-text><ir-text id="as" tone="muted" text="x"></ir-text>`);
    const muted = await css(page, '#as p', 'color');
    for (const part of ['h3', 'p', 'a', 'li']) expect(await css(page, `#r ${part}`, 'color')).toBe(muted);
    expect(await css(page, '#r a', 'text-decoration-line')).toBe('underline');
    for (const part of ['h3', 'p', 'a', 'li']) expect(await css(page, `#p ${part}`, 'color')).not.toBe(muted);
    await page.close();
  });
});

describe('the current page in a pager', () => {
  const PAGER = '<ir-list look="pages" kind="bare" id="l"><ir-button emphasis="text" label="1"></ir-button><ir-button emphasis="text" label="2"></ir-button></ir-list>';
  const mark = (page: Page) => page.evaluate(() => document.querySelector('#l button')!.setAttribute('aria-current', 'page'));

  test('has words of the text colour until the brand says', async () => {
    const page = await open(PAGER);
    await mark(page);
    expect(await css(page, '#l button', 'color')).toBe(await css(page, '#l ir-button:last-child button', 'color'));
    await brand(page, '--pages-current-surface: #101418; --pages-current-text: #fefefe');
    expect(await css(page, '#l button', 'color')).toBe('rgb(254, 254, 254)');
    expect(await css(page, '#l ir-button:last-child button', 'color')).not.toBe('rgb(254, 254, 254)');
    await page.close();
  });

  test('takes the words of a dark area, with its fill given up', async () => {
    const page = await open(`<ir-stack surface="inverse">${PAGER}</ir-stack>`);
    await brand(page, '--pages-current-surface: #fefefe; --pages-current-text: #101418');
    await mark(page);
    expect(await css(page, '#l button', 'color')).toBe(await css(page, '#l ir-button:last-child button', 'color'));
    expect(await css(page, '#l button', 'background-color')).toBe('rgba(0, 0, 0, 0)');
    await page.close();
  });
});

describe('a divider that runs down', () => {
  test('fills the height left under a marker, in the middle of it, and is not read out', async () => {
    const page = await open('<ir-row align="stretch" narrow="keep" grow="last"><ir-stack id="s" align="center" gap="1"><ir-icon name="check" framed="true"></ir-icon><ir-divider id="d" direction="down"></ir-divider></ir-stack><div style="height: 300px">x</div></ir-row>', 360);
    const stack = await box(page, '#s');
    const line = await box(page, '#d hr');
    expect(stack.height).toBe(300);
    expect(line.height).toBeGreaterThan(200);
    expect(line.y + line.height).toBe(stack.y + stack.height);
    expect(line.width).toBeLessThanOrEqual(2);
    expect(line.width).toBeGreaterThanOrEqual(1);
    expect(Math.abs(line.x - (stack.x + stack.width / 2))).toBeLessThanOrEqual(1);
    expect(await page.getAttribute('#d hr', 'aria-hidden')).toBe('true');
    await page.close();
  });

  test('is as tall as its row, takes a tone and dashes, and stands beside its neighbour', async () => {
    const page = await open('<ir-row align="stretch" narrow="keep"><div style="height: 80px">x</div><ir-divider id="d" direction="down" line="dashed" tone="danger"></ir-divider><div id="n">y</div></ir-row><ir-text id="as" tone="danger" text="x"></ir-text>');
    expect(await box(page, '#d hr')).toMatchObject({ height: 80 });
    expect(await css(page, '#d hr', 'border-left-style')).toBe('dashed');
    expect(await css(page, '#d hr', 'border-left-color')).toBe(await css(page, '#as p', 'color'));
    expect((await box(page, '#n')).x).toBeLessThan(60);
    await page.close();
  });
});

describe('a group of rows in a card that scrolls sideways', () => {
  const row = '<ir-row narrow="keep" spread="apart"><ir-text text="Name of a person"></ir-text><ir-text text="Paid"></ir-text></ir-row>';
  const group = (settings: string) => `<ir-card id="c" padding="0"><ir-scroll-box id="b" label="People" look="bare" ${settings}><ir-stack id="s">${row.repeat(30)}</ir-stack></ir-scroll-box></ir-card>`;

  test('keeps its rows a step wide on a phone, moves by the arrow keys, and the page does not', async () => {
    const page = await open(group('contentwidth="narrow" height="all"'), 360);
    expect((await box(page, '#s')).width).toBe(640);
    expect((await box(page, '#b')).width).toBeLessThanOrEqual(360);
    expect(await page.$eval('#b', one => one.scrollHeight - one.clientHeight)).toBe(0);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('b');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#b')!.scrollLeft > 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await page.close();
  });

  test('fills the card where there is room, and without the settings is as it was', async () => {
    const page = await open(group('contentwidth="narrow"'));
    expect((await box(page, '#s')).width).toBe((await box(page, '#b')).width);
    expect((await box(page, '#b')).height).toBe(240);
    await page.close();
    const plain = await open(group(''), 360);
    expect((await box(plain, '#s')).width).toBe((await box(plain, '#b')).width);
    expect((await box(plain, '#b')).height).toBe(240);
    await plain.close();
  });
});

describe('a heading at display size', () => {
  test('balances its lines until the brand says to fill them', async () => {
    const page = await open('<ir-heading rank="1" size="display" text="Words of a title"></ir-heading>');
    expect(await css(page, 'h1', 'text-wrap-style')).toBe('balance');
    await brand(page, '--display-wrap: wrap');
    expect(await css(page, 'h1', 'text-wrap-style')).toBe('auto');
    await page.close();
  });
});
