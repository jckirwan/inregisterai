import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Surfaces: sizes, tints, pins, windows, tabs and the focus ring, and the bugs found in them, in a real browser. */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'surfaces-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Parts</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>body{margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 30_000);

async function open(composition: readonly unknown[], width = 390): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(card => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(card), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition });
  return page;
}

const box = async (page: Page, selector: string, n = 0) => (await page.locator(selector).nth(n).boundingBox())!;
const style = (page: Page, selector: string, property: string): Promise<string> => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);
/** The colour a brand setting gives, as the page computes it. */
const token = (page: Page, name: string): Promise<string> =>
  page.evaluate(one => {
    const probe = document.createElement('i');
    probe.style.color = `var(${one})`;
    document.querySelector('[data-brand]')!.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);

const words = (text: string) => ({ use: 'text', text: { text } });
const long = words('A very long message that wants all of the room on this narrow line of the page, and more than that');
const row = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'row', props, slots: { items } });
const stack = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'stack', props, slots: { items } });

const card = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'card', props, slots: { body: items } });

describe('a heading in rich text', () => {
  test('is drawn as the heading atom of the same rank', async () => {
    const page = await open([{ use: 'rich-text', props: { value: [{ heading: 2, parts: [{ text: 'Title' }] }] } }, { use: 'heading', props: { rank: 2 }, text: { text: 'Title' } }]);
    for (const property of ['font-weight', 'font-family', 'text-transform', 'letter-spacing']) {
      expect(await style(page, 'ir-rich-text h2', property)).toBe(await style(page, 'ir-heading h2', property));
    }
    expect(Number(await style(page, 'ir-rich-text h2', 'font-weight'))).toBeGreaterThan(400);
    await page.close();
  });
});

describe('a container that steps', () => {
  for (const [widen, width, wanted] of [['step', 900, 768], ['step', 1200, 1024], ['step', 1800, 1280], ['step', 500, 436], ['fill', 900, 836]] as const) {
    test(`with widen ${widen} is ${wanted} wide on a ${width} screen`, async () => {
      const page = await open([{ use: 'container', props: { widen }, slots: { body: [words('x')] } }], width);
      expect((await box(page, 'ir-container')).width).toBe(wanted);
      await page.close();
    });
  }
});

describe("a menu's card straight in a row", () => {
  test("keeps the brand's least menu width", async () => {
    const page = await open([row([card([words('a')], { emphasis: 'menu' })]), stack([card([words('a')], { emphasis: 'menu' })])], 900);
    const [inRow, inStack] = [await style(page, 'ir-row ir-card', 'min-width'), await style(page, 'ir-stack ir-card', 'min-width')];
    expect(parseFloat(inStack)).toBeGreaterThan(0);
    expect(inRow).toBe(inStack);
    await page.close();
  });
});

describe('a card with a shadow step', () => {
  for (const props of [{ emphasis: 'raised' }, { emphasis: 'bare' }, { emphasis: 'plain' }, { emphasis: 'dashed' }, { picked: true }, { tone: 'info' }, { emphasis: 'tip' }, { emphasis: 'normal' }]) {
    test(`${JSON.stringify(props)} draws it, and none without one`, async () => {
      const page = await open([card([words('a')], { ...props, shadow: 'floating' }), card([words('a')], props)]);
      const wanted = await style(page, 'ir-card', 'box-shadow');
      expect(wanted).not.toBe('none');
      if (!('picked' in props) && props.emphasis !== 'normal') expect(await page.locator('ir-card').nth(1).evaluate(element => getComputedStyle(element).boxShadow)).toBe('none');
      await page.close();
    });
  }
});

describe('a tag with a tone', () => {
  test('takes the edge its outline names', async () => {
    const page = await open([{ use: 'tag', props: { tone: 'accent', outline: 'none' }, text: { label: 'a' } }]);
    expect(await style(page, 'ir-tag > span', 'border-top-color')).toBe('rgba(0, 0, 0, 0)');
    await page.close();
  });
});

describe('a width and a height by step on one use', () => {
  const picture = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"/>';

  test('a card, a scroll box, a placeholder and an avatar take them, and no other does', async () => {
    const page = await open([
      card([words('a')], { boxwidth: 'xl', boxheight: 'lg' }),
      card([words('a')], {}),
      { use: 'scroll-box', props: { boxwidth: 'xl', boxheight: 'sm' }, text: { label: 'log' }, slots: { body: [long, long, long] } },
      { use: 'placeholder', props: { shape: 'block', boxwidth: 'md', boxheight: 'sm' } },
      { use: 'placeholder', props: { shape: 'circle', boxwidth: 'sm' } },
      { use: 'avatar', props: { boxwidth: 'sm', src: picture }, text: { name: 'Ann Lee' } },
    ], 900);
    const size = async (selector: string, n = 0) => {
      const found = await box(page, selector, n);
      return [found.width, found.height];
    };
    expect(await size('ir-card')).toEqual([256, 192]);
    expect((await box(page, 'ir-card', 1)).width).toBeGreaterThan(700);
    expect(await size('ir-scroll-box')).toEqual([256, 64]);
    expect(await size('ir-placeholder > div')).toEqual([128, 64]);
    expect(await size('ir-placeholder > div', 1)).toEqual([64, 64]);
    expect(await size('ir-avatar img')).toEqual([64, 64]);
    await page.close();
  });

  test('is never wider than its room', async () => {
    const page = await open([card([words('a')], { boxwidth: '4xl' })], 390);
    expect((await box(page, 'ir-card')).width).toBeLessThanOrEqual(390);
    await page.close();
  });
});

describe('the focus ring', () => {
  const press = { use: 'button', text: { label: 'Go' } };

  test('takes the width, colour and softness the brand sets, and is the tier edge in the text colour without them', async () => {
    const page = await open([press]);
    await page.keyboard.press('Tab');
    const ring = async () => [await style(page, 'ir-button button', 'outline-width'), await style(page, 'ir-button button', 'outline-color')];
    const [width, colour] = await ring();
    expect(width).toBe('2px');
    expect(colour).toBe("color(srgb 0.0666667 0.101961 0.2)");
    await page.evaluate(() => {
      const brand = document.querySelector<HTMLElement>('[data-brand]')!;
      brand.style.setProperty('--focus-ring-width', '4px');
      brand.style.setProperty('--focus-ring-color', '#0000ff');
      brand.style.setProperty('--focus-ring-softness', '50%');
      brand.style.setProperty('--color-surface', '#ffffff');
    });
    const [wide, soft] = await ring();
    expect(wide).toBe('4px');
    expect(soft).toContain('0.5');
    await page.close();
  });
});

describe('a tinted fill and a matching edge', () => {
  test('a card, a stack, a bar, a chip and an icon square take one, in info, pale and data colours', async () => {
    const page = await open([
      card([words('a')], { wash: 'info', washedge: true }),
      stack([words('a')], { wash: 'data-1', washedge: true }),
      { use: 'bar', props: { wash: 'pale', washedge: true }, slots: { body: [words('a')] } },
      { use: 'tag', props: { wash: 'success', washedge: true }, text: { label: 'a' } },
      { use: 'icon', props: { name: 'info', framed: true, wash: 'data-3', washedge: true } },
      card([words('a')], { emphasis: 'bare', wash: 'danger', washedge: true }),
      card([words('a')], { tone: 'warning', wash: 'warning', washedge: true }),
    ]);
    const edge = (selector: string, n: number) => page.locator(selector).nth(n).evaluate(element => [getComputedStyle(element).borderTopColor, getComputedStyle(element).borderTopWidth, getComputedStyle(element).backgroundColor]);
    for (const [selector, n, colour] of [['ir-card', 0, '--color-muted'], ['ir-stack', 0, '--data-1'], ['ir-bar', 0, '--color-action'], ['ir-tag > span', 0, '--color-success'], ['ir-icon > span', 0, '--data-3'], ['ir-card', 1, '--color-danger']] as const) {
      const [line, width, fill] = await edge(selector, n);
      expect([selector, line]).toEqual([selector, await token(page, colour)]);
      expect(parseFloat(width!)).toBeGreaterThanOrEqual(1);
      expect(fill).not.toBe('rgba(0, 0, 0, 0)');
    }
    expect(parseFloat(await page.locator('ir-card').nth(2).evaluate(element => getComputedStyle(element).borderInlineStartWidth))).toBeGreaterThanOrEqual(4);
    await page.close();
  });
});

describe('a place for notices and for a bar that hugs', () => {
  for (const [pin, x, y] of [['bottom-end', 'end', 'bottom'], ['bottom', 'middle', 'bottom'], ['bottom-start', 'start', 'bottom'], ['top-end', 'end', 'top'], ['top', 'middle', 'top'], ['top-start', 'start', 'top'], ['start', 'start', 'middle'], ['end', 'end', 'middle']] as const) {
    test(`notices at ${pin}, a named distance from the edge`, async () => {
      const page = await open([stack([card([words('a')])], { look: 'notices', pin, offset: 5 })], 900);
      const [found, gap] = [await box(page, 'ir-stack'), parseFloat(await page.$eval('[data-brand]', element => getComputedStyle(element).getPropertyValue('--space-5'))) * 16];
      if (x === 'start') expect(found.x).toBeCloseTo(gap, 0);
      else if (x === 'end') expect(900 - found.x - found.width).toBeCloseTo(gap, 0);
      else expect(found.x + found.width / 2).toBeCloseTo(450, 0);
      if (y === 'top') expect(found.y).toBeCloseTo(gap, 0);
      else if (y === 'bottom') expect(700 - found.y - found.height).toBeCloseTo(gap, 0);
      else expect(found.y + found.height / 2).toBeCloseTo(350, 0);
      await page.close();
    });
  }

  test('a bar that hugs stands where at and offset say, and keeps that room', async () => {
    const page = await open([{ use: 'spacer', props: { size: 'fill' } }, { use: 'bar', props: { stick: 'bottom', hug: true, at: 'start', offset: 5 }, slots: { body: [{ use: 'button', text: { label: 'Help' } }] } }], 900);
    const gap = parseFloat(await page.$eval('[data-brand]', element => getComputedStyle(element).getPropertyValue('--space-5'))) * 16;
    const found = await box(page, 'ir-bar');
    expect(700 - found.y - found.height).toBeCloseTo(gap, 0);
    expect(found.x).toBeLessThan(100);
    const room = await page.evaluate(() => document.documentElement.style.getPropertyValue('--ir-bar-bottom'));
    expect(parseFloat(room)).toBeGreaterThanOrEqual(found.height + gap - 1);
    await page.close();
  });
});

/** A brand's size as a page draws it at 16px to the rem (0303). */
const pixels = (size: string): number => parseFloat(size) * (size.trim().endsWith('rem') ? 16 : 1);

describe('a window', () => {
  const win = (props: Record<string, unknown>) => ({ use: 'overlay', props: { open: true, label: 'w', ...props }, slots: { body: [words('a')] } });

  test('near the top stands below the edge at its own width', async () => {
    const page = await open([win({ place: 'top', width: 'small' })], 900);
    const found = await box(page, 'ir-overlay dialog');
    const margin = pixels(await page.$eval('[data-brand]', element => getComputedStyle(element).getPropertyValue('--panel-margin')));
    expect(found.y).toBeGreaterThanOrEqual(margin || 32);
    expect(found.y).toBeLessThan((margin || 32) + 8);
    await page.close();
  });

  test('at an edge is as tall as its content, and floats off the edge with round corners', async () => {
    const page = await open([win({ side: 'end', height: 'fit', float: true, motion: 'none' })], 900);
    const found = await box(page, 'ir-overlay dialog');
    expect(found.height).toBeLessThan(400);
    expect(900 - found.x - found.width).toBeGreaterThan(8);
    expect(parseFloat(await style(page, 'ir-overlay dialog', 'border-top-right-radius'))).toBeGreaterThan(0);
    await page.close();
  });

  test('can leave the page behind it as it is', async () => {
    const page = await open([win({ backdrop: 'none' })]);
    expect(await page.$eval('ir-overlay dialog', element => getComputedStyle(element, '::backdrop').backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    await page.close();
  });
});

describe('tabs and segments', () => {
  const tabs = (props: Record<string, unknown>) => row([{ use: 'button', text: { label: 'A' } }, { use: 'button', text: { label: 'A much longer tab' } }], props);

  for (const look of ['tabs', 'pills', 'track', 'cards', 'outline'] as const) {
    test(`${look} may share the width equally`, async () => {
      const page = await open([tabs({ look, equal: true })]);
      expect((await box(page, 'ir-row button', 0)).width).toBeCloseTo((await box(page, 'ir-row button', 1)).width, 0);
      await page.close();
    });

    test(`${look} may stand upright`, async () => {
      const page = await open([tabs({ look, upright: true })]);
      expect((await box(page, 'ir-row button', 1)).y).toBeGreaterThan((await box(page, 'ir-row button', 0)).y + 20);
      await page.close();
    });
  }

  test('segments may be equal, upright, and raised on a track', async () => {
    const radio = (label: string) => ({ use: 'radio', props: { name: 'r', value: label }, text: { label } });
    const page = await open([row([radio('A'), radio('A much longer one')], { look: 'segments', equal: true, raised: true }), row([radio('A'), radio('B')], { look: 'segments', upright: true })]);
    expect((await box(page, 'ir-radio', 0)).width).toBeCloseTo((await box(page, 'ir-radio', 1)).width, 0);
    expect(await style(page, 'ir-row', 'background-color')).not.toBe('rgba(0, 0, 0, 0)');
    expect((await box(page, 'ir-radio', 3)).y).toBeGreaterThan((await box(page, 'ir-radio', 2)).y + 20);
    await page.close();
  });
});

describe('a set of upright tabs', () => {
  test('says it is vertical and moves with the up and down arrows', async () => {
    const page = await open([{ use: 'tab-set', props: { upright: true, look: 'tabs', tabs: [{ key: 'a', label: 'One' }, { key: 'b', label: 'Two' }] }, text: { title: 'Sections' } }]);
    const list = page.getByRole('tablist', { name: 'Sections' });
    expect(await list.getAttribute('aria-orientation')).toBe('vertical');
    await page.getByRole('tab', { name: 'One' }).focus();
    await page.keyboard.press('ArrowDown');
    expect(await page.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected')).toBe('true');
    await page.close();
  });
});

test('a picture beside what has focus keeps its glow: the focus ring sets none of the names a picture reads (0184)', async () => {
  const page = await open([{ use: 'card', slots: { body: [{ use: 'button', text: { label: 'Press' } }] } }]);
  await page.locator('button').focus();
  const halo = await page.locator('button').evaluate(button => {
    const picture = document.createElement('i');
    picture.style.cssText = '--ir-glow:0 0 9px 1px red;box-shadow:var(--ir-ring, 0 0 0 0 transparent), var(--ir-glow, 0 0 0 0 transparent)';
    button.parentElement!.append(picture);
    const seen = getComputedStyle(picture).boxShadow;
    picture.remove();
    return seen;
  });
  expect(halo).toContain('9px');
  await page.close();
});
