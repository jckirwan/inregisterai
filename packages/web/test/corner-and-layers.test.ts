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
