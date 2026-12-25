import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Room on a page (issue 375): a card that stays one press target, a page filled to its foot, and a row that keeps its words. */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'page-room-'));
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
const row = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'row', props, slots: { items } });
const card = (body: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'card', props, slots: { body } });

describe('a link that covers its card and nudges', () => {
  const covering = [
    { use: 'outside-link', props: { href: 'https://example.com', icon: 'arrow-right', show: 'icon-only', cover: true, cardhover: 'nudge' }, text: { label: 'Docs' } },
    { use: 'link', props: { to: '/docs', cover: true, cardhover: 'nudge' }, text: { label: 'Docs' } },
  ];

  for (const dir of ['ltr', 'rtl'] as const) {
    test(`keeps the whole card pressable while it moves, ${dir}`, async () => {
      const page = await open(covering.map(link => card([link, words('Find in depth information about the features')])), dir);
      for (const n of [0, 1]) {
        const whole = await box(page, 'ir-card', n);
        const point = { x: whole.x + whole.width / 2, y: whole.y + whole.height - 12 };
        const rest = await box(page, 'ir-card a', n);
        await page.mouse.move(point.x, point.y);
        const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('a') !== null, [point.x, point.y]);
        const moved = await box(page, 'ir-card a', n);
        expect(hit).toBe(true);
        expect(Math.sign(moved.x - rest.x)).toBe(dir === 'ltr' ? 1 : -1);
        expect(moved.width).toBe(rest.width);
        expect(await box(page, 'ir-card', n)).toEqual(whole);
      }
      await page.close();
    });
  }
});

describe('a page filled to its foot', () => {
  for (const [name, props] of [['fill', { size: 'fill' }], ['no size', {}]] as const) {
    test(`a spacer with ${name} in a page takes the room left over`, async () => {
      const page = await open([words('At the head'), { use: 'spacer', props }, words('At the foot')]);
      const root = await box(page, '[data-ir-page]');
      const foot = await box(page, 'ir-text', 1);
      expect(root.height).toBe(700);
      expect(foot.y + foot.height).toBeGreaterThan(600);
      expect(foot.width).toBe((await box(page, 'ir-text', 0)).width);
      await page.close();
    });
  }

  test('two share the room, so what is between them sits in the middle', async () => {
    const page = await open([{ use: 'spacer' }, words('In the middle'), { use: 'spacer' }]);
    const middle = await box(page, 'ir-text');
    expect(Math.abs(middle.y + middle.height / 2 - 350)).toBeLessThan(2);
    await page.close();
  });

  test('a page with no such spacer is laid out as it was', async () => {
    const page = await open([words('Alone'), { use: 'spacer', props: { size: '4' } }]);
    expect(await page.$eval('[data-ir-page]', element => getComputedStyle(element).display)).toBe('block');
    await page.close();
  });
});

describe('a row in a box as wide as what it holds', () => {
  const inside = (props: Record<string, unknown> = {}) => card([{ use: 'stack', props: { padding: '4' }, slots: { items: [row([words('Get started by editing'), words('src/app')], props)] } }], { padding: '0' });

  for (const [name, props] of [['wrapping', {}], ['kept', { narrow: 'keep' }], ['stacking', { narrow: 'stack' }]] as const) {
    test(`a ${name} row keeps its words whole in a card in a row`, async () => {
      const page = await open([row([inside(props), words('By someone')], { spread: 'apart' })]);
      expect((await box(page, 'ir-text', 0)).width).toBeGreaterThan(100);
      await page.close();
    });
  }

  test('and in a card in a centred stack', async () => {
    const page = await open([{ use: 'stack', props: { align: 'center' }, slots: { items: [inside()] } }]);
    expect((await box(page, 'ir-text', 0)).width).toBeGreaterThan(100);
    await page.close();
  });

  test('a row whose width its parent gives is still a size container', async () => {
    const page = await open([card([row([words('One')])])]);
    expect(await page.$eval('ir-row', element => getComputedStyle(element).containerType)).toBe('inline-size');
    await page.close();
  });
});

describe('a column that takes the screen\'s height', () => {
  const tall = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'stack', props: { height: 'screen', ...props }, slots: { items } });
  const middle = [{ use: 'spacer' }, words('In the middle'), { use: 'spacer' }];

  test('takes it where no page does, and spacers centre what it holds', async () => {
    const page = await open([{ use: 'container', slots: { body: [tall(middle)] } }], 'ltr', 'plain');
    expect((await box(page, 'ir-stack')).height).toBe(700);
    const text = await box(page, 'ir-text');
    expect(Math.abs(text.y + text.height / 2 - 350)).toBeLessThan(2);
    await page.close();
  });

  test('two halves side by side both fill it, a card stretched to its row too', async () => {
    const page = await open([{ use: 'columns', props: { proportions: '1:1', gap: '0' }, slots: { items: [tall(middle), card(middle)] } }], 'ltr', 'plain');
    const half = await box(page, 'ir-card');
    expect(half.height).toBeGreaterThanOrEqual(700);
    const text = await box(page, 'ir-text', 1);
    expect(Math.abs(text.y + text.height / 2 - (half.y + half.height / 2))).toBeLessThan(2);
    await page.close();
  });

  test('a stack with no height is as tall as what it holds', async () => {
    const page = await open([{ use: 'stack', slots: { items: [words('One')] } }]);
    expect((await box(page, 'ir-stack')).height).toBeLessThan(100);
    await page.close();
  });
});

describe('a block shown at some screen widths only', () => {
  const link = (to: string, screens: string) => ({ use: 'link', screens, props: { to }, text: { label: to } });
  const composition = [link('/wide', 'lg'), link('/narrow', 'max-lg')];

  for (const [name, width, shown, gone] of [['a wide screen', 1200, '/wide', '/narrow'], ['a phone', 390, '/narrow', '/wide']] as const) {
    test(`on ${name}, what is left out is out of reach of the keyboard and a screen reader`, async () => {
      const page = await open(composition, 'ltr', 'full', width);
      expect(await page.getByRole('link', { name: shown }).count()).toBe(1);
      expect(await page.getByRole('link', { name: gone }).count()).toBe(0);
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(shown);
      await page.close();
    });
  }

  test('a composition is left out whole', async () => {
    const page = await open([{ use: 'alert', screens: 'lg', props: { tone: 'info' }, text: { headline: 'Note', toneword: 'Note' } }], 'ltr', 'full', 390);
    expect(await page.locator('ir-card').isVisible()).toBe(false);
    await page.close();
  });
});
