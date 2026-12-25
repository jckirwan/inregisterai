import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Frames and sizes a rebuilt app could not say (issue 375), measured in Chromium in each sample brand. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const BRANDS = ['a', 'b', 'c'];

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'frames-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'frames-and-sizes-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response(`<!doctype html><html lang="en" data-brand="${url.searchParams.get('brand')}"><head><meta charset="utf-8"><title>Frames</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>body{background:var(--color-surface);margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(html: string, brand = 'a'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForFunction(() => document.body.dataset.ready !== undefined);
  await page.evaluate(drawn => (window as unknown as { draw: (html: string) => void }).draw(drawn), html);
  return page;
}

const style = (page: Page, selector: string, property: string): Promise<string> => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);

function contrast(one: string, two: string): number {
  const light = (colour: string): number => {
    const scale = colour.startsWith('color(') ? 1 : 255;
    const [r, g, b] = (colour.replace('color(srgb', '').match(/[\d.]+/g) ?? []).slice(0, 3).map(value => Number(value) / scale).map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  return (Math.max(light(one), light(two)) + 0.05) / (Math.min(light(one), light(two)) + 0.05);
}

const box = (page: Page, selector: string): Promise<{ x: number; y: number; width: number; height: number }> =>
  page.$eval(selector, element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });

describe('a bare scroll box', () => {
  const html = '<ir-scroll-box id="bare" look="bare" label="Chats"><ir-link to="/a" label="One"></ir-link></ir-scroll-box><ir-scroll-box id="framed" label="More"><ir-text text="words"></ir-text></ir-scroll-box>';

  test('has no edge and no room, and a framed one keeps both', async () => {
    const page = await open(html);
    expect(await style(page, '#bare', 'border-top-width')).toBe('0px');
    expect(await style(page, '#bare', 'padding-top')).toBe('0px');
    expect(await style(page, '#framed', 'border-top-width')).not.toBe('0px');
    expect(await style(page, '#framed', 'padding-top')).not.toBe('0px');
    await page.close();
  }, 30_000);

  test('draws its ring, and the ring of what is in it, inside itself so nothing clips it', async () => {
    for (const brand of BRANDS) {
      const page = await open(html, brand);
      for (const selector of ['#bare', '#bare a']) {
        await page.keyboard.press('Tab');
        expect(await page.$eval(selector, element => element === document.activeElement)).toBe(true);
        expect(await style(page, selector, 'outline-style')).toBe('solid');
        expect(Number.parseFloat(await style(page, selector, 'outline-offset'))).toBe(-Number.parseFloat(await style(page, selector, 'outline-width')));
      }
      await page.close();
    }
  }, 30_000);
});

describe('a scroll box that takes the room left', () => {
  const rows = (count: number): string => Array.from({ length: count }, (_, at) => `<ir-text text="row ${at}"></ir-text>`).join('');
  const chat = (height: string, count: number): string =>
    `<ir-stack height="${height}" gap="0"><ir-text id="head" text="head"></ir-text><ir-scroll-box height="rest" look="bare" label="Chat">${rows(count)}</ir-scroll-box><ir-bar stick="bottom"><ir-button label="Send"></ir-button></ir-bar></ir-stack>`;

  test('lies between the head and the composer, short or long, on a phone too', async () => {
    for (const [height, count] of [['stays', 1], ['stays', 80], ['screen', 1]] as const) {
      const page = await open(chat(height, count));
      await page.setViewportSize({ width: 375, height: 700 });
      const [head, scroll, bar] = [await box(page, '#head'), await box(page, 'ir-scroll-box'), await box(page, 'ir-bar')];
      expect(Math.round(scroll.y)).toBe(Math.round(head.y + head.height));
      expect(Math.round(scroll.y + scroll.height)).toBe(Math.round(bar.y));
      expect(Math.round(bar.y + bar.height)).toBe(700);
      await page.close();
    }
  }, 30_000);
});

/** A search button of a set width in a bar, with a key hint, from blocks as they are. */
describe('a search button of a set width, with a key hint', () => {
  const card = '<ir-card maxwidth="regular" padding="0" paddinginline="3"><ir-row data-ir-slot="body" narrow="keep" grow="second"><ir-icon name="search"></ir-icon><ir-button cover="true" emphasis="text" align="start" label="Search"></ir-button><ir-key label="Ctrl K"></ir-key></ir-row></ir-card>';

  test('is as wide as the step in a bar when a row grows the card, with the key at its end and no arrow', async () => {
    const page = await open(`<ir-bar><ir-row grow="first" narrow="keep">${card}<ir-text text="after"></ir-text></ir-row></ir-bar>`);
    const [outer, key] = [await box(page, 'ir-card'), await box(page, 'ir-key')];
    expect(`${outer.width}px`).toBe(await style(page, 'ir-card', 'max-inline-size'));
    expect(outer.x + outer.width - (key.x + key.width)).toBeLessThan(20);
    expect(await page.$$('ir-button [data-ir-icon], ir-button svg')).toHaveLength(0);
    // A press on the key is a press on the button, which covers the card.
    await page.evaluate(() => document.querySelector('button')!.addEventListener('click', () => (document.body.dataset.pressed = 'yes')));
    await page.mouse.click(key.x + 2, key.y + 2);
    expect(await page.evaluate(() => document.body.dataset.pressed)).toBe('yes');
    await page.close();
  }, 30_000);
});

describe('a date field and a time field beside a typed field', () => {
  const room = 'paddingblock="1" tap="compact" size="small"';

  test('are as tall as it with the same room settings, and as tall as before with none', async () => {
    for (const brand of BRANDS) {
      const page = await open(`<ir-text-field id="t" label="T" name="t" ${room}></ir-text-field><ir-date-field id="d" field="d" name="d" ${room}></ir-date-field><ir-time-field id="h" field="h" name="h" ${room}></ir-time-field><ir-date-field id="plain" field="p" name="p"></ir-date-field>`, brand);
      const text = (await box(page, '#t input')).height;
      for (const one of ['#d input', '#h input']) {
        expect(Math.abs((await box(page, one)).height - text)).toBeLessThanOrEqual(1);
        expect(await style(page, one, 'font-size')).toBe(await style(page, '#t input', 'font-size'));
      }
      expect(text).toBeGreaterThanOrEqual(24);
      expect((await box(page, '#plain input')).height).toBeGreaterThan(text);
      await page.close();
    }
  }, 30_000);
});

describe('the count on a link', () => {
  const link = (tone: string): string => `<ir-link id="${tone || 'none'}" to="/i" label="Inbox" badgecount="3" badgelabel="unread" ${tone ? `badgetone="${tone}"` : ''}></ir-link>`;
  const html = ['', 'action', 'danger', 'success', 'warning'].map(link).join('');

  test('takes a tone, its words readable on it on a light side and a dark one', async () => {
    for (const brand of BRANDS) {
      const page = await open(`<ir-stack id="light">${html}</ir-stack>`, brand);
      const dark = await open(`<ir-stack surface="inverse">${html}</ir-stack>`, brand);
      for (const side of [page, dark]) {
        const plain = await style(side, '#none [data-ir-count]', 'background-color');
        for (const tone of ['action', 'danger', 'success', 'warning']) {
          const fill = await style(side, `#${tone} [data-ir-count]`, 'background-color');
          expect(fill).not.toBe(plain);
          expect(contrast(await style(side, `#${tone} [data-ir-count]`, 'color'), fill)).toBeGreaterThanOrEqual(4.5);
        }
      }
      await page.close();
      await dark.close();
    }
  }, 60_000);
});

describe('the current item of a narrow rail of icons', () => {
  const rail = (surface: string): string =>
    `<ir-stack look="rail" surface="${surface}"><ir-link id="here" to="/" icon="home" iconalone="true" label="Home"></ir-link><ir-link id="other" to="/x" icon="home" iconalone="true" label="Other"></ir-link></ir-stack>`;
  const open_ = (surface: string): string =>
    `<ir-stack look="side" surface="${surface}"><ir-region kind="navigation" look="side" label="n"><ir-stack data-ir-slot="body"><ir-link id="side" to="/" icon="home" label="Home"></ir-link></ir-stack></ir-region></ir-stack>`;

  test('is drawn as in the open side bar, light and dark, and reads at 3 to 1', async () => {
    for (const brand of BRANDS) {
      for (const surface of ['page', 'inverse']) {
        const page = await open(rail(surface) + open_(surface), brand);
        for (const property of ['color', 'background-color', 'box-shadow']) expect(await style(page, '#here', property)).toBe(await style(page, '#side', property));
        expect(await style(page, '#here', 'box-shadow')).not.toBe(await style(page, '#other', 'box-shadow'));
        const fill = await style(page, '#here', 'background-color');
        const behind = surface === 'page' ? fill : await style(page, 'ir-stack[look=rail]', 'background-color');
        // A dark area with no current fill of the brand's own marks the item by its bar alone, as the open side bar does.
        const under = fill === behind || surface === 'page' ? fill : behind;
        expect(contrast(await style(page, '#here', 'color'), under)).toBeGreaterThanOrEqual(3);
        const mark = (await style(page, '#here', 'box-shadow')).match(/(rgb|color)\([^)]*\)/)![0];
        expect(contrast(mark, under)).toBeGreaterThanOrEqual(3);
        await page.close();
      }
    }
  }, 60_000);
});

/** The inset panel of the blocks guide: a page ground, and one rounded panel filling what is left beside the side bar. */
describe('a main part inset beside a side bar', () => {
  const side = '<ir-stack look="side" edge="none" height="stays"><ir-link to="/x" label="Home"></ir-link></ir-stack>';
  const panel = '<ir-stack id="panel" surface="page" round="card" padding="4" push="last-down"><ir-stack data-ir-slot="items"><ir-heading rank="1" text="Title"></ir-heading></ir-stack><ir-spacer></ir-spacer></ir-stack>';
  const html = `<ir-stack surface="raised" height="screen" gap="0"><ir-row narrow="keep" grow="second" align="stretch" gap="0">${side}<ir-stack height="screen" padding="2">${panel}</ir-stack></ir-row></ir-stack>`;

  test('fills the screen beside the side bar with room round it, its content at the top', async () => {
    const page = await open(html);
    const [bar, inset, title] = [await box(page, 'ir-stack[look=side]'), await box(page, '#panel'), await box(page, 'ir-heading')];
    const room = inset.y;
    expect(room).toBeGreaterThan(0);
    expect(inset.x - (bar.x + bar.width)).toBe(room);
    expect(1280 - (inset.x + inset.width)).toBe(room);
    expect(800 - (inset.y + inset.height)).toBe(room);
    expect(title.y - inset.y).toBeLessThan(40);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(800);
    expect(Number.parseFloat(await style(page, '#panel', 'border-top-left-radius'))).toBeGreaterThan(0);
    await page.close();
  }, 30_000);
});

describe('a row on a wide screen that is a stack on a phone', () => {
  test('is a row with narrow stack: one line when wide, a full line each under 24rem of its own width', async () => {
    const page = await open('<ir-row narrow="stack" spread="end"><ir-button id="a" label="Attach"></ir-button><ir-button id="b" label="Send"></ir-button></ir-row>');
    expect((await box(page, 'ir-button:first-child')).y).toBe((await box(page, 'ir-button:last-child')).y);
    await page.setViewportSize({ width: 360, height: 700 });
    const [first, second] = [await box(page, 'ir-button:first-child'), await box(page, 'ir-button:last-child')];
    expect(second.y).toBeGreaterThan(first.y);
    expect(first.width).toBe(360);
    await page.close();
  }, 30_000);
});
