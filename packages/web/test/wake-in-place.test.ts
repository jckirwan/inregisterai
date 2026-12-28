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
let pages: Record<string, { route: string; html: string; data: Record<string, unknown> }> = {};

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
      const { pathname } = new URL(request.url);
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets.find(one => one.href === pathname);
      if (sheet !== undefined) return new Response(sheet.css, { headers: { 'content-type': 'text/css' } });
      if (pathname.startsWith('/assets/')) return new Response(Bun.file(join(ROOT, 'generated', 'web', pathname)));
      const [name, page] = Object.entries(pages).find(([, one]) => one.route === pathname) ?? [];
      const drawn = page?.html;
      if (drawn === undefined) return new Response('', { status: 404 });
      // The page's own element is the live one from the start, as a site writes it to wake the page where it is.
      const html = drawn.replace(/^<div /, `<ir-page page="${name}" `).replace(/<\/div>$/, '</ir-page>');
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>x</title>${firstStyles({ html, sheets, brand: 'a' }).tags}</head><body style="margin:0">${html}</body></html>`, { headers: { 'content-type': 'text/html' } });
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
async function wake(name: string, viewport: { width: number; height: number }, look?: (page: Page) => Promise<void>, before?: (page: Page) => Promise<void>): Promise<{ elements: number; kept: number; moved: string[]; shifts: string[] }> {
  const context = await browser.newContext({ viewport });
  try {
    const page = await context.newPage();
    const failed: Error[] = [];
    page.on('pageerror', error => failed.push(error));
    await page.goto(`http://localhost:${server.port}${pages[name]?.route}`);
    // The whole sheets have taken over, and every font is in, before the first look: only waking is watched.
    await page.waitForFunction(() => document.querySelector('style[data-ir-first]') === null);
    await before?.(page);
    await page.addScriptTag({ url: '/app.js', type: 'module' });
    await page.waitForFunction(() => 'wake' in window);
    const seen = await page.evaluate(async data => {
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
      (window as unknown as { wake: (data: unknown) => void }).wake(data);
      await frames(10);
      await new Promise(done => setTimeout(done, 100));
      const moved = before.filter(([element, was]) => apart(box(element), was));
      // An atom that holds another that moved most often moved because of it, so only the innermost are named.
      const innermost = moved.filter(([element]) => !moved.some(([other]) => other !== element && element.contains(other)));
      return { elements: before.length, kept: before.filter(([element]) => element.isConnected).length, shifts, moved: innermost.map(([element, was]) => `${called(element)} ${was.join()} -> ${box(element).join()}`) };
    }, pages[name]?.data);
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
        expect(elements).toBeGreaterThan(20);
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
});
