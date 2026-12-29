import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { firstStyles } from '../src/server/first-styles.ts';

/** A page a server drew wakes a little at a time, and nothing on it is made, styled or counted again (issue 422), in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const TOOL = join(ROOT, 'tools', 'wake-cost');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
/** The page's script waits for this, so a test can act on the server's page first. */
let held: Promise<void> | undefined;

beforeAll(async () => {
  const out = mkdtempSync(join(tmpdir(), 'ir-wake-'));
  const drawn = Bun.spawnSync(['bun', join(TOOL, 'server-draw.ts'), join(out, 'page.html'), join(out, 'definition.json')], { stdout: 'pipe', stderr: 'pipe' });
  if (drawn.exitCode !== 0) throw new Error(drawn.stderr.toString());
  const built = Bun.spawnSync(['bun', 'build', join(TOOL, 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="production"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const [html, app, bundle] = ['page.html', 'app.js', 'definition.json'].map(name => readFileSync(join(out, name), 'utf8')) as [string, string, string];
  rmSync(out, { recursive: true, force: true });
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets = [
    { href: '/atoms.css', css: await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), blockElementNames(definition), []) },
    { href: '/brands.css', css: brandStylesheet(definition) },
  ];
  const page = html.replace(/^<div /, '<ir-page page="wake-page" ').replace(/<\/div>$/, '</ir-page>');
  const files: Record<string, readonly [string, string]> = {
    '/': [`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Wake</title>${firstStyles({ html: page, sheets, brand: 'a' }).tags}</head><body>${page}<script type="module" src="/app.js"></script></body></html>`, 'text/html'],
    '/app.js': [app, 'text/javascript'],
    '/definition.json': [bundle, 'application/json'],
    ...Object.fromEntries(sheets.map(({ href, css }) => [href, [css, 'text/css'] as const])),
  };
  server = Bun.serve({
    port: 0,
    fetch: async request => {
      const path = new URL(request.url).pathname;
      const file = files[path];
      if (path === '/app.js') await held;
      return file === undefined ? new Response('', { status: 404 }) : new Response(file[0], { headers: { 'content-type': file[1] } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
});

interface Seen {
  readonly defined: { name: string; waking: boolean; turn: number }[];
  readonly changed: string[];
  readonly answered: string[];
  readonly paints: { at: number; name: string | undefined }[];
}
const seenOn = (page: Page): Promise<Seen> => page.evaluate(() => Reflect.get(window, 'seen') as Seen);

async function open(waitUntil: 'load' | 'commit' = 'load'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  page.on('pageerror', error => {
    throw error;
  });
  await page.addInitScript(() => {
    const seen: Seen = { defined: [], changed: [], answered: [], paints: [] };
    Reflect.set(window, 'seen', seen);
    let turn = 0;
    // Each time the page lets the browser in.
    const { scheduler } = globalThis as unknown as { scheduler: { yield(): Promise<void> } };
    const letIn = scheduler.yield.bind(scheduler);
    scheduler.yield = () => ((turn += 1), letIn());
    const define = customElements.define.bind(customElements);
    customElements.define = (name, element, options) => {
      if (seen.defined.length === 0) {
        new MutationObserver(records => {
          for (const { type, target, attributeName } of records) if (type === 'childList' || target.nodeName === 'IR-PAGE') seen.changed.push(`${(target as Element).closest?.('[data-ir-made]')?.localName ?? target.nodeName} ${attributeName ?? type}`);
        }).observe(document.querySelector('ir-page') as Element, { subtree: true, childList: true, attributes: true });
      }
      seen.defined.push({ name, waking: document.querySelector('ir-page')?.hasAttribute('data-ir-drawing') === true, turn });
      define(name, element, options);
    };
    document.addEventListener('ir-data', event => seen.answered.push(`${(event as CustomEvent<{ call: string; status: string }>).detail.call} ${(event as CustomEvent<{ call: string; status: string }>).detail.status}`));
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) seen.paints.push({ at: entry.startTime, name: (entry as PerformanceEntry & { element?: Element }).element?.localName });
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto(`http://localhost:${server.port}/`, { waitUntil });
  return page;
}
const live = (page: Page): Promise<unknown> => page.waitForFunction(() => customElements.get('ir-text-field') !== undefined && !document.querySelector('ir-page')?.hasAttribute('data-ir-drawing'));

describe('a page a server drew', () => {
  test('wakes over several turns, top first and fields last, and keeps every node but a field\'s own, pictures too', async () => {
    const page = await open();
    await live(page);
    await page.waitForTimeout(400);
    const { defined, changed, answered } = await seenOn(page);
    const atoms = defined.filter(one => one.name !== 'ir-page');
    const at = (name: string): number => atoms.findIndex(one => one.name === name);
    expect(at('ir-bar')).toBe(0);
    expect(at('ir-stack')).toBeLessThan(at('ir-heading'));
    expect(at('ir-heading')).toBeLessThan(at('ir-card'));
    // An atom that can raise an event waits for the page to hear it, on this page or not.
    for (const name of ['ir-day-grid', 'ir-image', 'ir-overlay', 'ir-text-field']) expect(atoms[at(name)]?.turn).toBe(atoms.at(-1)?.turn as number);
    // Let in before the first atom wakes, and again before the page is drawn. A slower machine lets it in more.
    expect(atoms[0]?.turn).toBe(2);
    expect(atoms[at('ir-heading')]?.turn).toBeLessThan(atoms.at(-1)?.turn ?? 0);
    expect(atoms.filter(one => one.name === 'ir-heading' || one.name === 'ir-tag').every(one => one.waking)).toBe(true);
    // The mark for a page still to come is all that is written on the page itself. `data-ir-atom` would style all of it anew.
    expect([...new Set(changed)].filter(one => !/^ir-text-field /.test(one))).toEqual(['IR-PAGE data-ir-drawing']);
    // Each call answered from the server's words, and then again when it was asked again.
    expect(answered).toHaveLength(12);
    expect(new Set(answered).size).toBe(6);
    await page.close();
  }, 30_000);

  test('asks for no picture twice, and tells the page of one that came before it woke (issue 443)', async () => {
    let letIn = (): void => undefined;
    held = new Promise(resolve => (letIn = resolve));
    const asked: string[] = [];
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    page.on('request', request => void (request.resourceType() === 'image' && asked.push(new URL(request.url()).pathname)));
    await page.goto(`http://localhost:${server.port}/`, { waitUntil: 'commit' });
    // Drawn, asked for and failed, since this server has no pictures, before any script of the page has run.
    await page.waitForFunction(() => [...document.querySelectorAll('ir-image img')].some(one => (one as HTMLImageElement).complete && one.getClientRects().length > 0));
    await page.evaluate(() => {
      Reflect.set(window, 'pictures', [...document.querySelectorAll('ir-image img')]);
      Reflect.set(window, 'told', 0);
      document.querySelector('ir-image')?.addEventListener('error', event => void (event instanceof CustomEvent && Reflect.set(window, 'told', (Reflect.get(window, 'told') as number) + 1)));
    });
    letIn();
    await live(page);
    await page.waitForTimeout(400);
    held = undefined;
    expect(asked).toHaveLength(1);
    const now = await page.evaluate(() => ({
      same: [...document.querySelectorAll('ir-image img')].every((one, at) => one === (Reflect.get(window, 'pictures') as Element[])[at]),
      told: Reflect.get(window, 'told') as number,
      // The brands not in force hold their pictures back, as in a page drawn in the browser (issue 134).
      waiting: [...document.querySelectorAll('ir-image img')].filter(one => one.hasAttribute('src')).length,
    }));
    expect(now).toEqual({ same: true, told: 1, waiting: 1 });
    await page.close();
  }, 30_000);

  test('keeps what was typed before it woke, and focus', async () => {
    let letIn = (): void => undefined;
    held = new Promise(resolve => (letIn = resolve));
    const page = await open('commit');
    await page.locator('input[name=find]').click();
    await page.keyboard.type('maps');
    letIn();
    await live(page);
    expect(await page.evaluate(() => [(document.querySelector('input[name=find]') as HTMLInputElement).value, (document.activeElement as HTMLInputElement).name])).toEqual(['maps', 'find']);
    held = undefined;
    await page.close();
  }, 30_000);

  test('is drawn, and the problem said once, when an atom cannot wake', async () => {
    const page = await browser.newPage();
    const said: string[] = [];
    page.on('pageerror', error => void said.push(error.message));
    await page.addInitScript(() => {
      const define = customElements.define.bind(customElements);
      let failed = false;
      customElements.define = (name, element, options) => {
        if (name === 'ir-heading' && !failed) {
          failed = true;
          throw new Error('no heading');
        }
        define(name, element, options);
      };
    });
    await page.goto(`http://localhost:${server.port}/`);
    await live(page);
    expect(said).toEqual(['no heading']);
    expect(await page.evaluate(() => customElements.get('ir-heading') !== undefined)).toBe(true);
    await page.close();
  }, 30_000);

  test('counts words that arrive with an entrance at the first paint', async () => {
    const page = await open();
    await live(page);
    await page.waitForTimeout(400);
    const { paints } = await seenOn(page);
    const first = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime);
    expect(paints).toEqual([{ at: first as number, name: 'p' }]);
    await page.close();
  }, 30_000);
});
