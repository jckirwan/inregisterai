import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A panel with a shadow and a corner by screen, a side column of a named width, room on one side by screen, and two repairs (0115). */

const ROOT = join(import.meta.dir, '..', '..', '..');
const definition = loadDefinition(join(ROOT, 'definition'));

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'surfaces-widths-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Changed</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 30_000);


async function open(composition: readonly unknown[], extra: Record<string, unknown> = {}, width = 1000, cards: readonly unknown[] = []): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(([card, added]) => (Reflect.get(window, 'mountPage') as (card: unknown, added: unknown) => void)(card, added), [{ name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition, ...extra }, cards] as const);
  await page.waitForTimeout(100);
  return page;
}
const use = (name: string, props = {}, text = {}, slots?: Record<string, unknown>) => ({ use: name, props, text, ...(slots ? { slots } : {}) });

const box = async (page: Page, selector: string, n = 0) => (await page.locator(selector).nth(n).boundingBox())!;
const words = (text: string) => use('text', {}, { text });
const style = (page: Page, selector: string, name: string): Promise<string> => page.locator(selector).first().evaluate((e: Element, n: string) => getComputedStyle(e).getPropertyValue(n), name);
/** What a brand setting gives a property, read from the same page. */
const wanted = (page: Page, property: string, value: string): Promise<string> =>
  page.locator('[data-ir-page]').first().evaluate((host: Element, [p, v]: string[]) => {
    const probe = document.createElement('i');
    probe.style.setProperty(p!, v!);
    host.append(probe);
    const read = getComputedStyle(probe).getPropertyValue(p!);
    probe.remove();
    return read;
  }, [property, value]);
const stack = (props: Record<string, unknown>, ...items: unknown[]) => use('stack', props, {}, { items });
const row = (props: Record<string, unknown>, ...items: unknown[]) => use('row', props, {}, { items });
const card = (props: Record<string, unknown>, ...body: unknown[]) => use('card', props, {}, { body });

describe('a panel with a shadow', () => {
  test('a stack takes a step of the shadow scale, and what it holds keeps its own', async () => {
    const page = await open([stack({ surface: 'page', shadow: 'floating' }, stack({}, words('in')), card({}, words('card')))]);
    expect(await style(page, 'ir-stack', 'box-shadow')).toBe(await wanted(page, 'box-shadow', 'var(--shadow-floating)'));
    expect(await style(page, 'ir-stack ir-stack', 'box-shadow')).toBe('none');
    expect(await style(page, 'ir-card', 'box-shadow')).toBe(await wanted(page, 'box-shadow', 'var(--card-shadow)'));
    await page.close();
  });
  test('its shadow and its corner may start at a screen size, on a stack and on a card', async () => {
    for (const [name, make] of [['ir-stack', stack], ['ir-card', card]] as const) {
      for (const width of [800, 1100]) {
        const page = await open([make({ shadow: 'none lg:raised', round: 'none lg:card' }, words('in'))], {}, width);
        const wide = width > 1023;
        expect(await style(page, name, 'box-shadow')).toBe(await wanted(page, 'box-shadow', `var(--shadow-${wide ? 'raised' : 'none'})`));
        expect(await style(page, name, 'border-top-left-radius')).toBe(await wanted(page, 'border-top-left-radius', wide ? 'var(--radius-card)' : '0'));
        await page.close();
      }
    }
  });
});

describe('the corner of one card', () => {
  test('is the step it names, whatever its emphasis or tone, and the brand\'s with none', async () => {
    const page = await open([card({}, words('a')), card({ round: 'none' }, words('b')), card({ round: 'round', tone: 'info' }, words('c')), card({ round: 'none', emphasis: 'overlay' }, words('d'))]);
    const seen = await page.$$eval('ir-card', all => all.map(e => getComputedStyle(e).borderTopLeftRadius));
    expect(seen).toEqual([await wanted(page, 'border-top-left-radius', 'var(--radius-card)'), '0px', await wanted(page, 'border-top-left-radius', 'var(--radius-avatar)'), '0px']);
    expect(seen[0]).not.toBe('0px');
    await page.close();
  });
});

describe('a side column of a named width', () => {
  const columns = (props: Record<string, unknown>) => [use('columns', { gap: 0, ...props }, {}, { items: [words('one'), words('two')] })];
  const widths = async (page: Page): Promise<number[]> => page.$eval('ir-columns', host => [host.getBoundingClientRect().width, ...[...host.children].map(one => one.getBoundingClientRect().width)]);
  test('a step of the maxwidth scale at the start or the end, and the brand\'s sidebar width with none', async () => {
    for (const [props, setting, side] of [
      [{ proportions: 'side:rest', sidewidth: 'regular' }, '--max-width-regular', 1],
      [{ proportions: 'rest:side', sidewidth: 'narrow' }, '--max-width-narrow', 2],
      [{ proportions: 'rest:side' }, '--sidebar-width', 2],
    ] as const) {
      const page = await open(columns(props), {}, 1200);
      const seen = await widths(page);
      const px = parseFloat(await wanted(page, 'width', `var(${setting})`));
      expect(seen[side]).toBeCloseTo(px, 0);
      expect(seen[3 - side]).toBeCloseTo(seen[0]! - px, 0);
      await page.close();
    }
  });
  test('is one column below the split', async () => {
    const page = await open(columns({ proportions: 'side:rest', sidewidth: 'regular', split: 'lg' }), {}, 800);
    const [all, first, second] = await widths(page);
    expect([first, second]).toEqual([all, all]);
    await page.close();
  });
  test('1:4 and 4:1 are a fifth beside four', async () => {
    for (const [proportions, share] of [['1:4', 0.2], ['4:1', 0.8]] as const) {
      const page = await open(columns({ proportions }));
      const [all, first] = await widths(page);
      expect(first).toBeCloseTo(all! * share, 0);
      await page.close();
    }
  });
});

test('room above and below may change with the screen', async () => {
  for (const [name, make] of [['ir-stack', stack], ['ir-row', row], ['ir-card', card]] as const) {
    for (const [width, above, below] of [[800, '--space-1', '--space-0'], [1100, '--space-0', '--space-4']] as const) {
      const page = await open([make({ padding: 3, paddingstart: '1 lg:0', paddingend: '0 lg:4' }, words('in'))], {}, width);
      expect(await style(page, name, 'padding-top')).toBe(await wanted(page, 'width', `var(${above})`));
      expect(await style(page, name, 'padding-bottom')).toBe(await wanted(page, 'width', `var(${below})`));
      expect(await style(page, name, 'padding-left')).toBe(await wanted(page, 'width', 'var(--space-3)'));
      await page.close();
    }
  }
});

describe('a picture in a stack in a tight row', () => {
  const long = 'Long words beside a small picture that run over more than one line on a phone, and then some more.';
  const face = (props = {}) => use('avatar', { width: 'icon', ...props }, { name: 'Ada', initials: 'A' });
  test('keeps its width, so the words start after it', async () => {
    const page = await open([row({ narrow: 'keep', gap: 2, align: 'start' }, stack({ paddingstart: 1 }, face()), words(long))], {}, 390);
    const picture = await box(page, 'ir-avatar > span');
    expect((await box(page, 'ir-stack')).width).toBeCloseTo(picture.width, 1);
    const gap = parseFloat(await wanted(page, 'width', 'var(--space-2)'));
    expect((await box(page, 'ir-row > ir-text')).x - picture.x - picture.width).toBeCloseTo(gap, 1);
    await page.close();
  });
  test('a stack with words beside its picture still shrinks, and nothing leaves the row', async () => {
    const page = await open([row({ narrow: 'keep', gap: 2 }, stack({}, face(), words(long)), words(long))], {}, 390);
    expect(await page.$eval('ir-row', e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    await page.close();
  });
});

describe('the quiet look', () => {
  const rich = (props = {}) => use('rich-text', { value: [{ parts: [{ text: 'rich' }] }], ...props });
  test('gives way to the leading and tone a text or rich-text names, and draws the rest as before', async () => {
    const page = await open([stack({ look: 'quiet' }, words('plain'), use('text', { leading: 'loose', tone: 'danger' }, { text: 'own' }), rich(), rich({ leading: 'tight' }), use('text', { leading: 'tight lg:loose' }, { text: 'screens' }))]);
    const seen = await page.$$eval('ir-stack p', all => all.map(e => { const s = getComputedStyle(e); return [parseFloat(s.lineHeight) / parseFloat(s.fontSize), s.color] as const; }));
    const colour = (name: string) => wanted(page, 'color', `var(${name})`);
    const step = async (name: string) => Number(await page.locator('[data-ir-page]').first().evaluate((e: Element, n: string) => getComputedStyle(e).getPropertyValue(n), name));
    const [muted, danger] = [await colour('--color-muted'), await colour('--color-danger')];
    expect(seen.map(one => one[1])).toEqual([muted, danger, muted, muted, muted]);
    for (const [index, name] of ['normal', 'loose', 'normal', 'tight', 'tight'].entries()) expect(seen[index]![0]).toBeCloseTo(await step(`--leading-${name}`), 2);
    await page.close();
  });
});
