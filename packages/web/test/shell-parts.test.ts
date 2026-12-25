import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The parts an app's frame is made of: a side bar, its bar, its pictures, links and table heads (issue 375), in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'shell-parts-'));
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
  const page = await browser.newPage({ viewport: { width, height: 600 } });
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

const SIDE = '<ir-stack id="side" look="side" height="stays"><ir-link to="/a" label="Home"></ir-link></ir-stack>';
const MAIN = '<ir-stack id="main"><ir-text text="Words"></ir-text></ir-stack><div style="height: 2000px"></div>';

describe('a side column that stays', () => {
  test('is the height of the window with the side look', async () => {
    const page = await open(SIDE);
    expect((await box(page, '#side')).height).toBe(600);
    await page.close();
  });

  const BAR = '<ir-bar id="bar"><ir-text text="Title"></ir-text></ir-bar>';

  test('is not pushed down by a bar in the column beside it', async () => {
    const page = await open(`<ir-row align="start">${SIDE}<ir-stack>${BAR}${MAIN}</ir-stack></ir-row>`);
    expect(await box(page, '#side')).toMatchObject({ y: 0, height: 600 });
    await page.close();
  });

  test('still holds below a bar across the page', async () => {
    const page = await open(`${BAR}<ir-row align="start">${SIDE}${MAIN}</ir-row>`);
    const bar = (await box(page, '#bar')).height;
    await page.evaluate(() => scrollTo(0, 500));
    expect(await box(page, '#side')).toMatchObject({ y: bar, height: 600 - bar });
    await page.close();
  });
});

describe('a side bar', () => {
  test('in a column of a row is the sidebar width, with no spacer', async () => {
    for (const main of ['<ir-stack><ir-text text="Words"></ir-text></ir-stack>', '']) {
      const page = await open(`<ir-row align="start"><ir-stack><ir-stack id="side" look="side"><ir-link to="/a" label="Home"></ir-link></ir-stack></ir-stack>${main}</ir-row>`);
      expect((await box(page, '#side')).width).toBe(256);
      await page.close();
    }
  });

  test('is no wider than its place', async () => {
    const page = await open('<ir-stack look="side" id="side"><ir-text text="x"></ir-text></ir-stack>', 200);
    expect((await box(page, '#side')).width).toBe(200);
    await page.close();
  });
});

describe('an avatar', () => {
  test('is as tall as its picture, with no room under it', async () => {
    const page = await open('<ir-stack align="start"><ir-avatar id="av" name="Ann" initials="A"></ir-avatar></ir-stack>');
    expect((await box(page, '#av')).height).toBe((await box(page, '#av span')).height);
    await page.close();
  });
});

describe('a picture that is a button', () => {
  test('is a card holding the avatar and a button that covers it: a press on the picture presses the button', async () => {
    const page = await open('<ir-card emphasis="bare" padding="1"><ir-row gap="1" align="center"><ir-avatar id="av" name="Ann" initials="A"></ir-avatar><ir-button id="b" label="Account" cover="true" emphasis="text" icon="down" iconalone="true"></ir-button></ir-row></ir-card>');
    await page.evaluate(() => document.querySelector('#b button')!.addEventListener('click', () => (document.body.dataset.pressed = 'true')));
    const picture = await box(page, '#av');
    await page.mouse.click(picture.x + picture.width / 2, picture.y + picture.height / 2);
    expect(await page.evaluate(() => document.body.dataset.pressed)).toBe('true');
    // The button's own symbol stands beside the picture, not under it.
    expect((await box(page, '#b svg')).x).toBeGreaterThanOrEqual(picture.x + picture.width);
    await page.close();
  });
});

describe("a table's cells", () => {
  const TABLE = (settings: string) => `<ir-table caption="T" ${settings}><ir-text text="Name" data-ir-slot="headers"></ir-text><ir-text text="x" data-ir-slot="cells"></ir-text></ir-table>`;
  const room = (page: Page) => page.$$eval('th, td', cells => cells.map(cell => getComputedStyle(cell).paddingBlockStart));

  test('take their room above and below from the brand, apart from the head', async () => {
    const page = await open(TABLE(''));
    const before = await room(page);
    expect(before[0]).toBe(before[1] as string);
    await page.addStyleTag({ content: ':root, [data-brand="a"] { --table-cell-padding-block: 12px; --table-head-padding-block: 0px }' });
    expect(await room(page)).toEqual(['0px', '12px']);
    await page.close();
  });

  test('leave the head the brand\'s room when a use gives only the sides', async () => {
    const page = await open(TABLE('paddinginline="4"'));
    await page.addStyleTag({ content: ':root, [data-brand="a"] { --table-head-padding-block: 0px }' });
    expect((await room(page))[0]).toBe('0px');
    await page.close();
  });
});

describe('a framed icon', () => {
  test('is 48px until the brand says how large its frame is', async () => {
    const page = await open('<ir-icon id="i" name="person" framed="true"></ir-icon>');
    expect(await box(page, '#i span')).toMatchObject({ width: 48, height: 48 });
    await page.addStyleTag({ content: ':root, [data-brand="a"] { --icon-frame-size: 56px }' });
    expect(await box(page, '#i span')).toMatchObject({ width: 56, height: 56 });
    await page.close();
  });
});

test('a side column that stays is not pushed down by a bar in the next of its columns', async () => {
  const page = await open(`<ir-columns proportions="side:rest" split="md">${SIDE}<ir-stack><ir-bar id="bar"><ir-text text="Title"></ir-text></ir-bar>${MAIN}</ir-stack></ir-columns>`);
  expect(await box(page, '#side')).toMatchObject({ y: 0, height: 600 });
  await page.close();
});

test('a stack as tall as the screen with a spacer is hidden at the widths its screens leave out', async () => {
  const page = await open('<ir-stack id="s" height="screen" class="ir:max-lg:hidden"><ir-text text="x"></ir-text><ir-spacer></ir-spacer></ir-stack>', 500);
  expect(await page.$eval('#s', one => getComputedStyle(one).display)).toBe('none');
  await page.close();
});

test("a list's own gap holds in a side navigation, and with none it is still flush", async () => {
  const list = (id: string, settings: string) => `<ir-list id="${id}" kind="bare" ${settings}><ir-link to="/a" label="A"></ir-link><ir-link to="/b" label="B"></ir-link></ir-list>`;
  const page = await open(`<ir-region kind="navigation" look="side" label="N">${list('given', 'gap="3"')}${list('none', '')}</ir-region>`);
  const gap = (id: string) => page.$eval(`#${id}`, one => getComputedStyle(one).rowGap);
  expect(await gap('given')).not.toBe('0px');
  expect(await gap('none')).toBe('0px');
  await page.close();
});

test('a card in a bar is as wide as what it holds, with rows in it', async () => {
  const page = await open('<ir-bar><ir-card id="c"><ir-row><ir-icon name="person"></ir-icon><ir-text text="Some words in a card"></ir-text></ir-row></ir-card></ir-bar>');
  expect((await box(page, '#c')).width).toBeGreaterThan(200);
  expect((await box(page, '#c ir-text')).height).toBeLessThan(30);
  await page.close();
});

describe('a link in a side bar', () => {
  const named = async (page: Page): Promise<string> => (await page.locator('ir-link a').ariaSnapshot()).split('\n')[0] ?? '';

  test('with its icon alone keeps its words as its name, and is a whole target', async () => {
    const page = await open('<ir-link to="/a" label="Inbox" icon="person" iconalone="true"></ir-link>');
    expect(await named(page)).toContain('link "Inbox"');
    const link = await box(page, 'ir-link a');
    expect(link.width).toBeGreaterThanOrEqual(24);
    expect(link.width).toBeLessThan(60);
    expect(await page.$$eval('ir-link a > *', parts => parts.map(part => Math.round(part.getBoundingClientRect().width)).sort((a, b) => a - b))).toEqual([1, 20]);
    await page.close();
  });

  test('shows a count at its end, heard after its words', async () => {
    const page = await open('<ir-stack look="side"><ir-link to="/a" label="Inbox" icon="person" badgecount="3" badgelabel="unread"></ir-link></ir-stack>');
    expect(await named(page)).toContain('link "Inbox 3 unread"');
    const link = await box(page, 'ir-link a');
    const badge = await box(page, 'ir-link [data-ir-count]');
    expect(badge.x + badge.width).toBeGreaterThanOrEqual(link.x + link.width - 12);
    await page.close();
  });

  test('shows no count of 0', async () => {
    const page = await open('<ir-link to="/a" label="Inbox" badgecount="0" badgelabel="unread"></ir-link>');
    expect(await named(page)).toContain('link "Inbox"');
    expect(await page.$$('ir-link [data-ir-count]')).toHaveLength(0);
    await page.close();
  });
});

test('the current item of a navigation draws its own icon, and follows the mark as it moves', async () => {
  const page = await open('<ir-link to="/a" label="Home" icon="person" currenticon="check"></ir-link>');
  const shown = () => page.$$eval('ir-link a > :not(span:last-child)', icons => icons.map(icon => getComputedStyle(icon).display !== 'none'));
  expect(await shown()).toEqual([true, false]);
  await page.$eval('ir-link a', link => link.setAttribute('aria-current', 'page'));
  expect(await shown()).toEqual([false, true]);
  await page.close();
});
