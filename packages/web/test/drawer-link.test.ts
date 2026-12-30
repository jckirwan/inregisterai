/** A link inside an overlay goes where it says, closes the overlay, and leaves Back and Forward as a person expects (0053, answer 4). */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { chromium } from '../../../tools/browser/playwright.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-drawer-link-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;
const errors: string[] = [];

beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'drawer-link-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
  const sheets: Record<string, string> = {
    '/atoms.css': await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder))),
    '/brands.css': brandStylesheet(definition),
  };
  server = Bun.serve({
    port: 0,
    fetch: request =>
      sheets[new URL(request.url).pathname] !== undefined
        ? new Response(sheets[new URL(request.url).pathname], { headers: { 'content-type': 'text/css' } })
        : new URL(request.url).pathname === '/app.js'
        ? new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } })
        : new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Links</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } }),
  });
  browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const call = <T>(page: Page, name: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(([name, args]) => (Reflect.get(window, 'test') as Record<string, (...given: unknown[]) => unknown>)[name as string]?.(...(args as unknown[])), [name, args] as const) as Promise<T>;
const path = (page: Page): string => {
  const url = new URL(page.url());
  return `${url.pathname}${url.hash}`;
};
/** Long enough for a late router, the stack's own look and any history step. */
const rest = (page: Page): Promise<void> => page.waitForTimeout(300);
const step = async (page: Page, delta: number): Promise<void> => {
  await page.evaluate(delta => history.go(delta), delta);
  await rest(page);
};

/** A person on `/start`, moved to `/start/a`. */
async function visit(router: 'push' | 'later'): Promise<Page> {
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${server.port}/start?router=${router}`);
  await page.waitForFunction(() => Reflect.get(window, 'test') !== undefined, undefined, { timeout: 30_000 });
  await call(page, 'move', '/start/a');
  return page;
}

async function follow(page: Page, id: string, selector: string): Promise<void> {
  await call(page, 'open', id);
  await page.click(selector);
  await rest(page);
  expect(await call<string[]>(page, 'opened')).toEqual([]);
}

describe('a link in an overlay, in a real browser', () => {
  for (const router of ['push', 'later'] as const) {
    test(`goes where it says, with a router that moves ${router === 'push' ? 'at once' : 'later'}; Back and Forward then step one page`, async () => {
      const page = await visit(router);
      await follow(page, 'drawer', '#to-b');
      expect(path(page)).toBe('/b');
      await step(page, -1);
      expect(path(page)).toBe('/start/a');
      await step(page, -1);
      expect(path(page)).toBe('/start');
      await step(page, 1);
      expect(path(page)).toBe('/start/a');
      await step(page, 1);
      expect(path(page)).toBe('/b');
      expect(await page.textContent('h1')).toBe('/b');
      await page.close();
    }, 30_000);
  }

  test('a dialog stacked on a drawer closes both and leaves no entry to step through', async () => {
    const page = await visit('push');
    await call(page, 'open', 'drawer');
    await follow(page, 'dialog', '#to-c');
    expect(path(page)).toBe('/c');
    await step(page, -1);
    expect(path(page)).toBe('/start/a');
    await step(page, -1);
    expect(path(page)).toBe('/start');
    await page.close();
  }, 30_000);

  test('a link to the page being shown only closes the drawer', async () => {
    const page = await visit('push');
    await follow(page, 'drawer', '#to-start-a');
    expect(path(page)).toBe('/start/a');
    await step(page, -1);
    expect(path(page)).toBe('/start');
    await page.close();
  }, 30_000);

  test('a link to a place on the page is not undone', async () => {
    const page = await visit('push');
    await follow(page, 'drawer', '#to-foot');
    expect(path(page)).toBe('/start/a#foot');
    await step(page, -1);
    expect(path(page)).toBe('/start/a');
    await step(page, -1);
    expect(path(page)).toBe('/start');
    await page.close();
  }, 30_000);

  test('the current item follows the address, whoever moves it', async () => {
    const page = await visit('push');
    const current = () => page.evaluate(() => [...document.querySelectorAll('a[aria-current=page]')].map(link => link.getAttribute('href')));
    expect(await current()).toEqual(['/start/a']);
    await call(page, 'move', '/b');
    expect(await current()).toEqual(['/b']);
    await step(page, -1);
    expect(await current()).toEqual(['/start/a']);
    await page.close();
  }, 30_000);

  test('a side bar keeps its surface, a spacer takes a size per screen, and a button covers its card', async () => {
    const page = await visit('push');
    const seen = await page.evaluate(() => {
      const stack = document.querySelector('ir-stack') as HTMLElement;
      return {
        stack: [...stack.classList],
        styled: stack.hasAttribute('style'),
        spacer: document.querySelector('ir-spacer')?.className,
        button: document.querySelector('ir-button button')?.className,
      };
    });
    for (const one of ['ir:ir-area', 'ir:ir-inverse', 'ir:bg-ir-surface', 'ir:ir-stays']) expect(seen.stack).toContain(one);
    expect(seen.styled).toBe(false);
    expect(seen.spacer).toContain('ir-box-8 ir:lg:ir-box-0');
    expect(seen.button).toContain('ir:ir-cover');
    expect(seen.button).not.toContain('ir:relative');

    // The look itself, as the browser works it out with both stylesheets.
    const look = (selector: string, names: readonly string[], part?: string): Promise<string[]> =>
      page.$eval(selector, (element, [asked, pseudo]) => asked.map(name => getComputedStyle(element, pseudo).getPropertyValue(name)), [names, part] as const);
    const colours = await page.evaluate(names => {
      const probe = document.body.appendChild(document.createElement('i'));
      const found = names.map(name => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color));
      probe.remove();
      return found;
    }, ['--inverse-panel', '--inverse-text', '--color-surface', '--color-text']);
    const [panel = '', words = '', own = '', plain = ''] = colours;
    expect(new Set([panel, words]).size).toBe(2);
    expect([panel, words]).not.toEqual([own, plain]);
    expect(await look('ir-stack', ['background-color', 'position', 'top'])).toEqual([panel, 'sticky', '0px']);
    expect(await look('ir-stack p', ['color'])).toEqual([words]);
    // An overlay on the inverse surface is drawn so too, and is the page's own again when its surface changes.
    expect([...(await look('ir-overlay[surface] dialog', ['background-color'])), ...(await look('ir-overlay[surface] p', ['color']))]).toEqual([panel, words]);
    await page.$eval('ir-overlay[surface]', overlay => overlay.setAttribute('surface', 'page'));
    await page.waitForFunction(() => document.querySelector('ir-overlay[surface] dialog')?.classList.contains('ir-surface-page') === true);
    expect(await look('ir-overlay[surface] p', ['color'])).toEqual([plain]);
    // The button takes no place of its own, and its press area is the box round it.
    expect([...(await look('ir-button[cover] button', ['position'])), ...(await look('ir-button[cover] button', ['position', 'top', 'right', 'bottom', 'left'], '::after'))]).toEqual(['static', 'absolute', '0px', '0px', '0px', '0px']);
    const height = async (width: number): Promise<number> => {
      await page.setViewportSize({ width, height: 800 });
      return page.$eval('ir-spacer', spacer => spacer.getBoundingClientRect().height);
    };
    const step = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.cssText = 'display:block;height:var(--space-8)';
      const tall = probe.getBoundingClientRect().height;
      probe.remove();
      return tall;
    });
    expect(step).toBeGreaterThan(0);
    expect([await height(1000), await height(1100)]).toEqual([step, 0]);
    await page.close();
  }, 30_000);

  test('a link in a menu closes the menu', async () => {
    const page = await visit('push');
    await call(page, 'menu');
    await page.click('#to-d');
    await rest(page);
    expect(path(page)).toBe('/d');
    expect(await page.evaluate(() => document.getElementById('menu')?.matches(':popover-open'))).toBe(false);
    expect(errors).toEqual([]);
    await page.close();
  }, 30_000);
});
