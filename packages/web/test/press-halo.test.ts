import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { fillOptional, loadDefinition, writtenSettings } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A press that spreads from the point that was pressed, a halo round a box the browser draws, and words between the steps of a trail, in Chromium. */

const ROOT = join(import.meta.dir, '..', '..', '..');
/** The motion is slow, so a test can look at a wash on its way. */
const LOOKS = { '--press-wash': '8%', '--halo-size': 'var(--space-2)', '--halo-tint': '#ffe0e0', '--motion-steady': '2s' };

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'press-halo-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'press-halo-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/atoms.css': await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), []), '/plain.css': brandStylesheet(definition) };
  const site = structuredClone(definition) as Definition & { brands: Record<string, Record<string, string>>; filled: Record<string, string[]> };
  const full = fillOptional({ ...writtenSettings(site.brands['a']!, site.filled?.['a']), ...LOOKS }, site.sharedTokens, site.optionalSettings);
  site.brands['a'] = full.tokens;
  site.filled['a'] = full.filled;
  sheets['/looks.css'] = brandStylesheet(site);
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const brand = url.searchParams.get('sheet') === 'plain' ? 'plain' : 'looks';
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Press</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${brand}.css"></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(sheet = 'looks', options: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto(`http://localhost:${server.port}/?sheet=${sheet}`);
  await page.waitForSelector('body[data-ready]');
  await page.waitForFunction(() => {
    const inside = document.querySelector('#part')?.shadowRoot?.querySelector('button');
    // The part's own sheets have arrived once its button is drawn by them.
    return inside != null && getComputedStyle(inside).position === 'relative';
  });
  return page;
}

/** What a button shows of a press: the point, and what is drawn under its words. */
const press = (page: Page, id: string) =>
  page.locator(`#${id} button`).evaluate(button => {
    const wash = getComputedStyle(button, '::before');
    return { marked: button.hasAttribute('data-ir-press-point'), x: button.style.getPropertyValue('--ir-press-at').split(' ')[0] ?? '', y: button.style.getPropertyValue('--ir-press-at').split(' ')[1] ?? '', animation: wash.animationName, strength: Number(wash.opacity), fill: wash.backgroundColor, words: getComputedStyle(button).color, under: wash.zIndex };
  });

/** Puts the mouse down at a point of a button, counted from its corner. */
async function down(page: Page, id: string, x: number, y: number): Promise<void> {
  const box = await page.locator(`#${id} button`).boundingBox();
  if (box === null) throw new Error(`${id} is not on the page`);
  await page.mouse.move(box.x + x, box.y + y);
  await page.mouse.down();
}

const NONE = { marked: false, x: '', y: '', animation: 'none' };

describe('a press spreads from the point that was pressed', () => {
  test('a mouse: from where it went down, under the words, and nothing is left when it has gone', async () => {
    const page = await open();
    await down(page, 'filled', 30, 12);
    const edge = await page.locator('#filled button').evaluate(button => button.clientLeft);
    const seen = await press(page, 'filled');
    expect([seen.marked, seen.animation, seen.under]).toEqual([true, 'ir-press', '-1']);
    expect(Number.parseFloat(seen.x)).toBeCloseTo(30 - edge, 0);
    expect(Number.parseFloat(seen.y)).toBeCloseTo(12 - edge, 0);
    expect(seen.strength).toBeCloseTo(0.08, 3);
    expect(seen.fill).toBe(seen.words);
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('#filled button')!.hasAttribute('data-ir-press-point'));
    expect(await page.locator('#filled button').getAttribute('style')).toBeNull();
    await page.context().close();
  });

  test('pressed again on its way, it starts again from the new point', async () => {
    const page = await open();
    await down(page, 'filled', 20, 12);
    await page.mouse.up();
    await page.waitForTimeout(600);
    await down(page, 'filled', 120, 12);
    const seen = await press(page, 'filled');
    expect(Number.parseFloat(seen.x)).toBeGreaterThan(100);
    const at = await page.locator('#filled button').evaluate(button => button.getAnimations({ subtree: true }).map(one => Number(one.currentTime))[0] ?? 0);
    expect(at).toBeLessThan(500);
    await page.context().close();
  });

  test('a key: from the middle, and focus is still ringed', async () => {
    const page = await open();
    await page.locator('#quiet button').focus();
    await page.keyboard.press('Enter');
    expect(await press(page, 'quiet')).toMatchObject({ marked: true, x: '50%', y: '50%' });
    expect(await page.locator('#quiet button').evaluate(button => getComputedStyle(button).outlineStyle)).toBe('solid');
    await page.context().close();
  });

  test('a finger: as it lifts, at its point, since a finger that goes down may be scrolling', async () => {
    const page = await open('looks', { hasTouch: true });
    const box = await page.locator('#filled button').boundingBox();
    await page.touchscreen.tap((box?.x ?? 0) + 40, (box?.y ?? 0) + 10);
    const seen = await press(page, 'filled');
    expect(seen.marked).toBe(true);
    expect(Math.abs(Number.parseFloat(seen.x) - 40)).toBeLessThanOrEqual(3);
    await page.context().close();
  });

  test('a button in a part with a shadow root of its own', async () => {
    const page = await open();
    await down(page, 'inside', 30, 12);
    expect(await press(page, 'inside')).toMatchObject({ marked: true, animation: 'ir-press' });
    await page.context().close();
  });

  test('nothing on a disabled button, on a segment, for less motion, in forced colours, or in a brand with no wash', async () => {
    const page = await open();
    for (const id of ['off', 'segment']) {
      await down(page, id, 12, 12);
      expect([id, await press(page, id)]).toEqual([id, expect.objectContaining({ marked: false, x: '' })]);
      await page.mouse.up();
    }
    await page.context().close();
    for (const still of [await open('looks', { reducedMotion: 'reduce' }), await open('looks', { forcedColors: 'active' }), await open('plain')]) {
      await down(still, 'filled', 30, 12);
      expect(await press(still, 'filled')).toMatchObject(NONE);
      await still.context().close();
    }
  });
});

/** The circle behind a box, beside the box itself. */
const halo = (page: Page, id: string) =>
  page.locator(`#${id} label`).evaluate(label => {
    const circle = getComputedStyle(label, '::before');
    const box = (label.querySelector('input') as HTMLElement).getBoundingClientRect();
    const around = label.getBoundingClientRect();
    const drawn = circle.content === '""';
    const middle = around.top + (Number.parseFloat(circle.top) || 0) + (Number.parseFloat(circle.marginTop) || 0) + Number.parseFloat(circle.height) / 2;
    const wide = Number.parseFloat(circle.width);
    const start = around.left + (Number.parseFloat(circle.left) || 0);
    return { drawn, wide: drawn ? wide : 0, off: drawn ? Math.abs(start + wide / 2 - (box.left + box.width / 2)) : 0, low: drawn ? Math.abs(middle - (box.top + box.height / 2)) : 0, round: drawn && circle.width === circle.height, onBox: getComputedStyle(label.querySelector('input') as HTMLElement, '::before').content, fill: circle.backgroundColor, box: box.width };
  });

describe('one halo, round a box the browser draws and one drawn from settings', () => {
  test('a checkbox and a radio have it under a pointer, in the middle of the box, at either end of its line', async () => {
    const page = await open();
    for (const id of ['box', 'radio', 'end', 'drawn']) {
      await page.mouse.move(0, 0);
      expect([id, (await halo(page, id)).drawn]).toEqual([id, false]);
      await page.locator(`#${id} input`).hover();
      const seen = await halo(page, id);
      expect([id, seen.drawn, seen.wide - seen.box, seen.fill]).toEqual([id, true, 16, 'rgb(255, 224, 224)']);
      expect(seen.off).toBeLessThanOrEqual(1);
      expect(seen.low).toBeLessThanOrEqual(1);
      expect([id, seen.round, seen.onBox]).toEqual([id, true, 'none']);
    }
    await page.context().close();
  });

  test('keyboard focus shows it too, and keeps its ring', async () => {
    const page = await open();
    await page.locator('#box input').focus();
    await page.keyboard.press('Space');
    expect((await halo(page, 'box')).drawn).toBe(true);
    expect(await page.locator('#box input').evaluate(input => getComputedStyle(input).outlineStyle)).toBe('solid');
    await page.context().close();
  });

  test('not on a disabled box, and not on a radio drawn as a segment', async () => {
    const page = await open();
    for (const id of ['disabled', 'day']) {
      await page.locator(`#${id} label`).hover();
      expect([id, (await halo(page, id)).drawn]).toEqual([id, false]);
    }
    await page.context().close();
  });
});

test('words between the steps of a trail take the tone the use names, and are muted with none', async () => {
  const page = await open();
  const colours = await page.evaluate(() => {
    const of = (setting: string): string => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = `var(${setting})`;
      const seen = getComputedStyle(probe).color;
      probe.remove();
      return seen;
    };
    const mark = (id: string): (string | null)[] => {
      const one = document.querySelector(`#${id} > [data-ir-separator]`) as HTMLElement;
      return [one.textContent, one.getAttribute('aria-hidden'), getComputedStyle(one).color];
    };
    return { words: mark('words'), plain: mark('plain'), danger: of('--color-danger'), muted: of('--color-muted') };
  });
  expect(colours.words).toEqual(['/', 'true', colours.danger]);
  expect(colours.plain).toEqual(['/', 'true', colours.muted]);
  await page.context().close();
});
