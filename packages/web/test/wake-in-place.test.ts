import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { firstStyles } from '../src/server/first-styles.ts';
import { LATER } from './dom/wake-page.ts';

/**
 * A page drawn on a server and the same page once the browser has it are laid out the same (issue 421). Each page is shown as
 * the server drew it, then woken where it is, and nothing on it may move: not an element's box, and not one layout shift that
 * the browser itself counts.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SCREENS = { phone: { width: 412, height: 915 }, tablet: { width: 820, height: 1180 }, wide: { width: 1440, height: 900 } } as const;

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let pages: Record<string, { route: string; html: string; data: Record<string, unknown>; content?: unknown }> = {};

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-wake-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'wake-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const made = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'wake-server.ts'), join(out, 'pages.json')], { stdout: 'pipe', stderr: 'pipe' });
  if (made.exitCode !== 0) throw new Error(made.stderr.toString());
  pages = JSON.parse(readFileSync(join(out, 'pages.json'), 'utf8')) as typeof pages;
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets = [
    { href: '/atoms.css', css: await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder))) },
    { href: '/brand.css', css: brandStylesheet(definition) },
  ];
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname, search } = new URL(request.url);
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets.find(one => one.href === pathname);
      if (sheet !== undefined) return new Response(sheet.css, { headers: { 'content-type': 'text/css' } });
      if (pathname.startsWith('/assets/')) return new Response(Bun.file(join(ROOT, 'generated', 'web', pathname)));
      const [name, page] = Object.entries(pages).find(([, one]) => one.route === pathname) ?? [];
      const drawn = page?.html;
      if (drawn === undefined) return new Response('', { status: 404 });
      // The page's own element is the live one from the start, as a site writes it to wake the page where it is.
      const served = drawn.replace(/^<div /, `<ir-page page="${name}" `).replace(/<\/div>$/, '</ir-page>');
      // Asked for alone, the page comes empty, and the browser draws all of it.
      const html = search === '?alone' ? `<ir-page page="${name}"></ir-page>` : served;
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>x</title>${firstStyles({ html: served, sheets, brand: 'a' }).tags}</head><body style="margin:0">${html}</body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

/** Shows a page as the server drew it, does what a reader does `before` it wakes, wakes it, and says what moved. `look` sees it awake. */
async function wake(name: string, viewport: { width: number; height: number }, look?: (page: Page) => Promise<void>, before?: (page: Page) => Promise<void>, { alone = false, content }: { alone?: boolean; content?: unknown } = {}): Promise<{ elements: number; kept: number; moved: string[]; shifts: string[] }> {
  const context = await browser.newContext({ viewport });
  try {
    const page = await context.newPage();
    const failed: Error[] = [];
    page.on('pageerror', error => failed.push(error));
    await page.goto(`http://localhost:${server.port}${pages[name]?.route}${alone ? '?alone' : ''}`);
    // The whole sheets have taken over, and every font is in, before the first look: only waking is watched.
    await page.waitForFunction(() => document.querySelector('style[data-ir-first]') === null);
    await before?.(page);
    await page.addScriptTag({ url: '/app.js', type: 'module' });
    await page.waitForFunction(() => 'wake' in window);
    const seen = await page.evaluate(async ({ data, content }) => {
      const frames = async (count: number): Promise<void> => {
        for (let one = 0; one < count; one += 1) await new Promise(done => requestAnimationFrame(done));
      };
      await document.fonts.ready;
      // What comes in as the page first shows has come in. What a scroll drives never ends, and stands still here.
      await Promise.all(document.getAnimations().filter(one => one.timeline instanceof DocumentTimeline && one.effect?.getComputedTiming().endTime !== Infinity).map(one => one.finished.catch(() => undefined)));
      await frames(3);
      const called = (element: Element): string => `${element.localName}.${element.className} ${(element.textContent ?? '').trim().slice(0, 24)}`;
      const box = (element: Element): number[] => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height].map(one => Math.round(one * 10) / 10);
      };
      // Under 3 pixels is no layout shift to the browser either: a masonry block's height is rounded up to a whole pixel.
      const apart = (one: readonly number[], other: readonly number[]): boolean => one.some((side, index) => Math.abs(side - (other[index] ?? 0)) >= 3);
      // The atoms, and not what is inside each: an atom may draw its own parts again, and its box still says whether they moved.
      const before = Array.from(document.querySelectorAll('ir-page, ir-page *'))
        .filter(element => element.localName.startsWith('ir-'))
        .map(element => [element, box(element)] as const)
        // One that takes no room, such as an empty list of notices, shows nothing that could move.
        .filter(([, [, , width, height]]) => width !== 0 && height !== 0);
      const shifts: string[] = [];
      new PerformanceObserver(list => {
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number; sources: { node: Element | null }[] })[]) shifts.push(`${entry.value.toFixed(4)} ${entry.sources.map(({ node }) => (node instanceof Element ? called(node) : '')).join(' | ')}`);
      }).observe({ type: 'layout-shift' });
      (window as unknown as { wake: (data: unknown, content: unknown) => void }).wake(data, content);
      while (document.querySelector('ir-page')?.hasAttribute('data-ir-drawing') !== false || document.querySelector('ir-page')?.childElementCount === 0) await frames(1);
      await frames(10);
      await new Promise(done => setTimeout(done, 100));
      const moved = before.filter(([element, was]) => apart(box(element), was));
      // An atom that holds another that moved most often moved because of it, so only the innermost are named.
      const innermost = moved.filter(([element]) => !moved.some(([other]) => other !== element && element.contains(other)));
      return { elements: before.length, kept: before.filter(([element]) => element.isConnected).length, shifts, moved: innermost.map(([element, was]) => `${called(element)} ${was.join()} -> ${box(element).join()}`) };
    }, { data: pages[name]?.data, content: content ?? pages[name]?.content });
    if (failed.length > 0) throw failed[0] as Error;
    await look?.(page);
    return seen;
  } finally {
    await context.close();
  }
}

describe('a page a server drew, woken where it is', () => {
  for (const [screen, viewport] of Object.entries(SCREENS)) {
    test(`nothing on it moves on a ${screen} screen`, async () => {
      expect(Object.keys(pages).length).toBeGreaterThan(5);
      // The page of every atom shows links that fold by the screen's width, which is worked out in script (0055). A page drawn on
      // a server folds by its container, in CSS.
      const names = Object.keys(pages).filter(name => screen !== 'phone' || name !== 'atoms-page');
      const seen = await Promise.all(names.map(async name => ({ name, ...(await wake(name, viewport)) })));
      for (const { name, elements, kept, moved, shifts } of seen) {
        expect(elements).toBeGreaterThan(10);
        expect({ name, kept, moved: moved.slice(0, 10), shifts }).toEqual({ name, kept: elements, moved: [], shifts: [] });
      }
    }, 60_000);
  }

  test('each atom keeps what the server drew, once, and marks only the page it is on', async () => {
    await wake('wake-page', SCREENS.wide, async page => {
      const count = (selector: string): Promise<number> => page.locator(selector).count();
      expect({ selects: await count('ir-select select'), details: await count('ir-disclosure details'), summaries: await count('ir-disclosure summary'), words: await count('ir-option > span'), pictures: await count('ir-image img') }).toEqual({ selects: 1, details: 1, summaries: 1, words: 2, pictures: 1 });
      expect(await page.locator('ir-select select').inputValue()).toBe('m');
      expect(await page.locator('[aria-current="page"]').allTextContents()).toEqual(['This page']);
      await page.getByText('More of it').click();
      await page.getByText('What was folded away.').waitFor({ state: 'visible', timeout: 3000 });
    });
    expect(pages['wake-page']?.html.match(/<a [^>]*aria-current="page"[^>]*>[^<]*/g)?.map(link => link.split('>')[1])).toEqual(['This page']);
  }, 30_000);

  test('a disclosure the reader opened before it woke stays open, and closes at one press', async () => {
    const open = (page: Page): Promise<boolean> => page.locator('ir-disclosure details').evaluate(details => (details as HTMLDetailsElement).open);
    await wake('wake-page', SCREENS.wide, async page => {
      expect(await open(page)).toBe(true);
      await page.getByText('More of it').click();
      expect(await open(page)).toBe(false);
    }, page => page.getByText('More of it').click());
  }, 30_000);

  test('each control shows what it was given, before it wakes and after', async () => {
    /** The controls of the page of every atom that do not hold what their atom says. */
    const wrong = (page: Page): Promise<{ seen: number; wrong: string[] }> =>
      page.evaluate(() => {
        const held = Array.from(document.querySelectorAll('ir-switch, ir-checkbox, ir-radio, ir-slider, ir-number-field, ir-date-field, ir-time-field, ir-colour-field, ir-select')).flatMap(atom => {
          const control = atom.querySelector<HTMLInputElement | HTMLSelectElement>('input, select');
          const ticks = control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio');
          const said = atom.getAttribute(ticks ? 'checked' : 'value');
          return control === null || said === null || said === '' ? [] : [{ name: `${atom.localName} ${control.name}`, said, shown: ticks ? String((control as HTMLInputElement).checked) : control.value }];
        });
        return { seen: held.length, wrong: held.filter(({ said, shown }) => said !== shown).map(({ name, said, shown }) => `${name}: ${said}, shown ${shown}`) };
      });
    const right = async (page: Page): Promise<void> => {
      const { seen, wrong: found } = await wrong(page);
      expect(seen).toBeGreaterThan(8);
      expect(found).toEqual([]);
    };
    await wake('atoms-page', SCREENS.wide, right, right);
  }, 30_000);

  test('a table is the same as one the browser drew alone: plain, with heads that stay, and a grid (issue 434)', async () => {
    /** Each table with all in it, but for the ids and marks that only number a drawing, and how many Tab stops it has. */
    const tables = (page: Page): Promise<{ caption: string; stops: number; shape: string }[]> =>
      page.evaluate(() => {
        const shape = (node: Node, ids: Map<string, string>): string => {
          if (!(node instanceof Element)) return node.textContent ?? '';
          const named = (value: string): string => value.split(' ').map(one => ids.get(one) ?? one).join(' ');
          const said = [...node.attributes].filter(({ name }) => name !== 'data-ir-made').map(({ name, value }) => `${name}="${name === 'class' ? value.split(/\s+/).sort().join(' ') : named(value)}"`).sort();
          return `<${[node.localName, ...said].join(' ')}>${[...node.childNodes].map(one => shape(one, ids)).join('')}</>`;
        };
        return [...document.querySelectorAll<HTMLElement>('ir-table')].map(table => {
          const ids = new Map([...table.querySelectorAll('[id]')].map((one, index) => [one.id, `id-${index}`]));
          return { caption: table.querySelector('caption')?.textContent ?? '', stops: [...table.querySelectorAll<HTMLElement>('*')].filter(one => one.tabIndex >= 0).length, shape: shape(table, ids) };
        });
      });
    for (const viewport of [SCREENS.phone, SCREENS.wide]) {
      let alone: Awaited<ReturnType<typeof tables>> = [];
      let woken: typeof alone = [];
      await wake('wake-tables', viewport, async page => void (alone = await tables(page)), undefined, { alone: true });
      const { elements, kept } = await wake('wake-tables', viewport, async page => {
        woken = await tables(page);
        expect(await page.locator('ir-table[data-ir-missing]').count()).toBe(0);
        // Wider than its room, a table with heads that stay scrolls in a box of its own.
        expect(await page.getByRole('region', { name: 'Wide' }).evaluate(box => [getComputedStyle(box).overflowY, box.scrollWidth > box.clientWidth])).toEqual(['auto', true]);
        expect(await page.getByRole('grid').evaluate(grid => grid.parentElement?.getAttribute('tabindex'))).toBe(null);
      });
      expect(kept).toBe(elements);
      expect(alone.map(({ caption }) => caption)).toEqual(['Plain', 'Fits', 'Wide', 'Grid']);
      expect(woken).toEqual(alone);
    }
  }, 60_000);

  test('a control shows what the page knows as it wakes, and keeps only what the reader changed', async () => {
    const html = pages['wake-controls']?.html ?? '';
    expect(html).toContain('old &lt;b&gt;</textarea>');
    // A password and a one-time code are in no part of the HTML, not even on the atom that was given them.
    expect(html).not.toContain('hush-hush');
    const held = (page: Page): Promise<Record<string, string | boolean>> =>
      page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLInputElement>('input, select, textarea')].map(one => [one.type === 'radio' ? `${one.name} ${one.value}` : one.name, one.type === 'checkbox' || one.type === 'radio' ? one.checked : one.value])));
    const first = { word: 'old', typed: 'old', note: '\nold <b>', size: 'm', on: true, ticked: true, 'pick a': true, 'pick b': false, share: '20', bare: '50' };
    // Nothing picked is something HTML cannot say, so a browser shows the first choice until the page wakes.
    const before = async (page: Page): Promise<void> => expect(await held(page)).toEqual({ ...first, pass: '', code: '', none: 's' });
    await wake('wake-controls', SCREENS.wide, async page => expect(await held(page)).toEqual({ ...first, pass: 'hush-hush', code: 'hush-hush', none: '' }), before);
    const later = { word: 'new', note: 'new', size: 'l', on: false, share: '80', bare: '50', pass: 'hush-hush', code: 'hush-hush', none: '' };
    await wake(
      'wake-controls',
      SCREENS.wide,
      async page => {
        // Emptied, ticked off and on again elsewhere: the reader's own are kept over what came later, and the rest is the page's.
        expect(await held(page)).toEqual({ ...later, typed: '', ticked: false, 'pick a': false, 'pick b': true });
        // Being in a field changes nothing in it, and is kept all the same.
        expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).name)).toBe('word');
      },
      async page => {
        await page.locator('input[name=typed]').fill('');
        await page.locator('input[name=ticked]').click();
        await page.locator('input[name=pick][value=b]').click();
        await page.locator('input[name=word]').focus();
      },
      { content: LATER },
    );
  }, 30_000);
});
