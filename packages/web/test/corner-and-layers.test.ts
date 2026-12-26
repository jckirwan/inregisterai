import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A picture that fills its layer, a bar held at a corner, a count in a tone of its own, and a row that keeps a long line (issue 375). */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'corner-and-layers-'));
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
      if (url.pathname.startsWith('/assets/')) return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#888"/></svg>', { headers: { 'content-type': 'image/svg+xml' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Room</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>body{margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(composition: readonly unknown[], dir: 'ltr' | 'rtl' = 'ltr', frame: 'full' | 'plain' = 'full', width = 1000): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  const card = { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', frame, composition };
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), card);
  if (dir === 'rtl') await page.evaluate(() => document.querySelector('[data-ir-page]')!.setAttribute('dir', 'rtl'));
  return page;
}

const box = async (page: Page, selector: string, n = 0) => (await page.locator(selector).nth(n).boundingBox())!;
const words = (text: string) => ({ use: 'text', text: { text } });

describe('a picture in a layer beside something taller', () => {
  const layer = (image: Record<string, unknown>) => ({ use: 'layer', props: { stretch: true }, slots: { fill: [{ use: 'image', props: { name: 'landscape', width: 'full', ...image } }, { use: 'stack', props: { height: 'screen' }, slots: { items: [words('over')] } }] } });

  test('fills the layer when it is asked to cover', async () => {
    const page = await open([layer({ fit: 'cover' })], 'ltr', 'full', 390);
    expect((await box(page, 'ir-image img')).height).toBe((await box(page, 'ir-layer')).height);
    await page.close();
  });

  test('keeps its own shape when nothing asks, or it has a ratio', async () => {
    for (const image of [{}, { fit: 'cover', ratio: 'wide' }]) {
      const page = await open([layer(image)], 'ltr', 'full', 390);
      expect((await box(page, 'ir-image img')).height).toBeLessThan((await box(page, 'ir-layer')).height);
      await page.close();
    }
  });

  test('alone, a covering picture still sets the height of its layer', async () => {
    const page = await open([{ use: 'layer', slots: { fill: [{ use: 'image', props: { name: 'landscape', width: 'full', fit: 'cover' } }] } }], 'ltr', 'full', 390);
    const picture = await box(page, 'ir-image img');
    expect(picture.height).toBeCloseTo(picture.width / 1.5, 0);
    expect((await box(page, 'ir-layer')).height).toBeCloseTo(picture.height, 0);
    await page.close();
  });
});

describe('a long truncated line in the growing item of a row', () => {
  const long = 'A very long line of words that cannot fit on a phone screen at all, not even nearly, so it has to be cut';
  const items = [{ use: 'icon', props: { name: 'arrow-right' } }, { use: 'stack', slots: { items: [{ use: 'text', props: { truncate: true }, text: { text: long } }] } }, { use: 'button', text: { label: 'Open' } }];
  const at = async (props: Record<string, unknown>) => {
    const page = await open([{ use: 'row', props, slots: { items } }], 'ltr', 'full', 390);
    // truncate is a clamp of one line: cut words are taller than the box that shows them.
    const line = await page.locator('ir-stack p').evaluate(one => ({ height: one.getBoundingClientRect().height, cut: one.scrollHeight > one.clientHeight }));
    const tops = await page.evaluate(() => [...document.querySelectorAll('ir-row > *')].map(one => one.getBoundingClientRect()).map(one => one.y + one.height / 2));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    await page.close();
    return { line, spread: Math.max(...tops) - Math.min(...tops), wide };
  };

  test('is one cut line, and never widens the page', async () => {
    const { line, wide } = await at({ grow: 'second' });
    expect(line.height).toBeLessThan(30);
    expect(line.cut).toBe(true);
    expect(wide).toBe(390);
  });

  test('stays beside its neighbours with narrow keep', async () => {
    const { line, spread } = await at({ grow: 'second', narrow: 'keep' });
    expect(line.cut).toBe(true);
    expect(spread).toBeLessThan(2);
  });
});

describe('a count on a button with a wash of its own', () => {
  const button = (props: Record<string, unknown>) => ({ use: 'button', props: { badgecount: 3, ...props }, text: { label: 'Alerts', badgelabel: 'new' } });
  /** The words and the fill of each count and badge. */
  const looks = (page: Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('ir-button button > span:last-child, ir-badge span')].map(one => {
        const { color, backgroundColor } = getComputedStyle(one);
        return `${color} on ${backgroundColor}`;
      }),
    );

  test('takes the wash whatever the button is, on the page and on an inverse panel, and leaves a badge as it was', async () => {
    const all = [button({ badgetone: 'action' }), button({ badgetone: 'action', emphasis: 'secondary' }), button({}), { use: 'badge', text: { label: 'Live' } }];
    const page = await open([...all, { use: 'stack', props: { surface: 'inverse' }, slots: { items: all } }]);
    const [primary, secondary, plain, badge, darkPrimary, darkSecondary] = await looks(page);
    expect(plain).toBe(badge!);
    expect(primary).not.toBe(badge!);
    expect(secondary).toBe(primary!);
    expect(darkSecondary).toBe(darkPrimary!);
    await page.close();
  });
});

describe('a bar held at a corner', () => {
  const links = (count: number) => Array.from({ length: count }, (_, n) => ({ use: 'link', props: { to: '/docs' }, text: { label: `Page number ${n}, with words enough to reach across a narrow screen` } }));
  const corner = { use: 'bar', props: { stick: 'bottom', hug: true }, slots: { body: [{ use: 'outside-link', props: { href: 'https://example.com', look: 'button' }, text: { label: 'Help' } }] } };
  const shown = async (page: Page) => ({ bar: await box(page, 'ir-bar'), help: await box(page, 'ir-bar a'), view: page.viewportSize()! });

  for (const dir of ['ltr', 'rtl'] as const) {
    test(`is only as wide as what it holds, at the bottom end of the screen, ${dir}`, async () => {
      const page = await open([...links(40), corner], dir, 'full', 390);
      const { bar, view } = await shown(page);
      expect(bar.y + bar.height).toBeCloseTo(view.height, 0);
      expect(bar.width).toBeLessThan(view.width / 2);
      const toEnd = dir === 'ltr' ? view.width - (bar.x + bar.width) : bar.x;
      expect(toEnd).toBeLessThan(view.width - bar.width - toEnd);
      await page.close();
    });
  }

  test('stays above the strip a phone keeps at the bottom, and leaves that room for focus too', async () => {
    const page = await open([...links(40), corner], 'ltr', 'full', 390);
    const phone = await page.context().newCDPSession(page);
    await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34, bottomMax: 34 } });
    // A phone has its strip before the page is drawn, so the bar is drawn again here to measure with it.
    await page.evaluate(() => document.querySelector('ir-bar')!.setAttribute('edge', 'none'));
    const { bar, view } = await shown(page);
    expect(bar.y + bar.height).toBeCloseTo(view.height - 34, 0);
    // The room is measured again a frame or two after the bar is drawn. If it never is, the line below says what it was.
    await page.waitForFunction(least => Number.parseFloat(document.documentElement.style.getPropertyValue('--ir-bar-bottom')) >= least, bar.height + 34, { timeout: 5_000 }).catch(() => undefined);
    expect(await page.evaluate(() => Number.parseFloat(document.documentElement.style.getPropertyValue('--ir-bar-bottom')))).toBeGreaterThanOrEqual(bar.height + 34);
    await page.close();
  });

  test('covers no focused link, nor the end of the page, on a screen 320 by 256, and widens nothing', async () => {
    const page = await open([...links(12), corner], 'ltr', 'full', 320);
    await page.setViewportSize({ width: 320, height: 256 });
    for (let n = 0; n < 12; n += 1) {
      await page.keyboard.press('Tab');
      const focused = (await page.locator(':focus').boundingBox())!;
      expect(focused.y + focused.height).toBeLessThanOrEqual((await box(page, 'ir-bar')).y + 0.5);
    }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const last = await box(page, 'ir-link', 11);
    expect(last.y + last.height).toBeLessThanOrEqual((await box(page, 'ir-bar')).y + 0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.close();
  });

  test('is at the foot of the screen on a short page too, is not printed, and lies under a window over the page', async () => {
    const page = await open([words('Short'), { use: 'spacer', props: { size: 'fill' } }, corner, { use: 'overlay', props: { open: true }, text: { label: 'Window' }, slots: { body: [words('In it')] } }], 'ltr', 'full', 390);
    const { bar, help, view } = await shown(page);
    expect(bar.y + bar.height).toBeGreaterThan(view.height - 40);
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('ir-bar') === null, [help.x + help.width / 2, help.y + help.height / 2])).toBe(true);
    await page.emulateMedia({ media: 'print' });
    expect(await page.locator('ir-bar').isVisible()).toBe(false);
    await page.close();
  });
});

describe('a layer inside a layer keeps its own inset', () => {
  const nested = (outer: number, inner: Record<string, unknown>) => ({
    use: 'layer',
    props: { inset: outer, width: 'card' },
    slots: {
      fill: [{ use: 'image', props: { name: 'landscape', width: 'full' } }],
      'top-start': [{ use: 'layer', props: { width: 'thumbnail', ...inner }, slots: { fill: [{ use: 'image', props: { name: 'landscape', width: 'full' } }], 'bottom-end': [words('in')] } }],
    },
  });
  /** How far the inner layer stands from the outer one's corner, and the inner words from the inner corner. */
  const gaps = async (card: unknown) => {
    const page = await open([card]);
    const [outer, inner, held] = [await box(page, 'ir-layer'), await box(page, 'ir-layer', 1), await box(page, 'ir-text')];
    await page.close();
    return { outer: inner.x - outer.x, inner: inner.x + inner.width - (held.x + held.width) };
  };

  test('an inner inset moves only what the inner layer holds', async () => {
    const own = await gaps(nested(6, { inset: 2 }));
    expect(own.outer).toBeGreaterThan(own.inner);
    const none = await gaps(nested(6, { inset: 0 }));
    expect(none).toEqual({ outer: own.outer, inner: 0 });
  });

  test('left out, the inner layer takes none from the outer one', async () => {
    const seen = await gaps(nested(6, {}));
    expect(seen.outer).toBeGreaterThan(0);
    expect(seen.inner).toBe(0);
  });
});

describe('a radio drawn as a card', () => {
  const radio = (value: string, props: Record<string, unknown>) => ({ use: 'radio', props: { name: 'theme', value, look: 'card', ...props }, text: { label: value } });
  /** The room above the words, and the card's height, chosen and not. */
  const measure = async (props: Record<string, unknown>) => {
    const page = await open([radio('one', { checked: true, ...props }), radio('two', props)]);
    const seen = await page.locator('ir-radio label').evaluateAll(labels => labels.map(label => ({ room: label.querySelector('span')!.getBoundingClientRect().top - label.getBoundingClientRect().top, height: label.getBoundingClientRect().height })));
    const space = await page.locator('ir-radio').first().evaluate(one => ['1', '3', '6'].map(step => parseFloat(getComputedStyle(one).getPropertyValue(`--space-${step}`)) * (getComputedStyle(one).getPropertyValue(`--space-${step}`).endsWith('rem') ? 16 : 1)));
    await page.close();
    return { seen, one: space[0]!, three: space[1]!, six: space[2]! };
  };

  test('takes its room from a step of the space scale, the same chosen or not', async () => {
    for (const [props, step] of [[{}, 'three'], [{ padding: 1 }, 'one'], [{ padding: 6 }, 'six']] as const) {
      const got = await measure(props);
      // The edge is part of the distance, and is the same in both states once the room gives way to it.
      const [chosen, other] = got.seen;
      expect(chosen).toEqual(other!);
      expect(other!.room - got[step]).toBeGreaterThan(0);
      expect(other!.room - got[step]).toBeLessThanOrEqual(2);
    }
  });

  test('does not change size when chosen, even with no room asked for', async () => {
    const [chosen, other] = (await measure({ padding: 0 })).seen;
    expect(chosen).toEqual(other!);
  });
});
