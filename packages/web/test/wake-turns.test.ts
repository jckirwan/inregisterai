import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { FIRST, LATER } from './dom/turns-page.ts';

/**
 * A schedule, a plot and a data tree a server drew are held while the page is taken over, and draw in a turn of their own just
 * after (issue 445). The test holds that turn back, to act on the page in between. In Chromium.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const BLOCKS = 'ir-schedule, ir-plot, ir-data-tree';

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-turns-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'turns-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const made = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'turns-server.ts'), join(out, 'page.html')], { stdout: 'pipe', stderr: 'pipe' });
  if (made.exitCode !== 0) throw new Error(made.stderr.toString());
  const drawn = readFileSync(join(out, 'page.html'), 'utf8').replace(/^<div /, '<div id="page" ');
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets = [
    await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder))),
    brandStylesheet(definition),
  ];
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (pathname !== '/') return new Response('', { status: 404 });
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>x</title><style>${sheets.join('\n')}</style></head><body>${drawn}<script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

interface Turns {
  /** Held from the first time the page lets the browser in after it has taken the page over. */
  hold: boolean;
  held: (() => void)[];
  /** Nodes put in or taken out of each block that draws in a turn, and each change of its own classes. */
  changed: string[];
  updates: string[];
}
const turns = <T>(page: Page, read: (turns: Turns) => T): Promise<T> => page.evaluate(`(${read})(window.turns)`) as Promise<T>;
const marked = (page: Page): Promise<boolean> => page.locator('#page').evaluate(element => element.hasAttribute('data-ir-drawing'));
const called = (block: string, label: string): string => `${block}[label="${label}"]`;
const release = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const held = Reflect.get(window, 'turns') as Turns;
    held.hold = false;
    for (const go of held.held.splice(0)) go();
  });
const drawn = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => !document.querySelector('#page')?.hasAttribute('data-ir-drawing'));
  // A plot draws at its own size a frame later.
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
};

/** Opens the server's page and takes it over, holding back the turns the slow blocks draw in. */
async function takeOver(failed: string[]): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 800, height: 900 } });
  page.on('pageerror', error => void failed.push(error.message));
  await page.addInitScript(() => {
    const held: Turns = { hold: true, held: [], changed: [], updates: [] };
    Reflect.set(window, 'turns', held);
    const { scheduler } = globalThis as unknown as { scheduler: { yield(): Promise<void> } };
    const letIn = scheduler.yield.bind(scheduler);
    // A schedule raises events, so it is woken only by the drawing that takes the page over.
    scheduler.yield = () => (held.hold && customElements.get('ir-schedule') !== undefined ? new Promise<void>(go => held.held.push(go)) : letIn());
  });
  await page.goto(`http://localhost:${server.port}/`);
  await page.evaluate(
    ({ content, blocks }) => {
      const held = Reflect.get(window, 'turns') as Turns;
      // A server's HTML may hold a part in a shadow root of its own (0051), and the atoms in it draw in turns too.
      for (const part of document.querySelectorAll('div[data-ir-part][data-ir-made]')) part.attachShadow({ mode: 'open' }).append(...part.childNodes);
      const roots = [document as ParentNode, ...[...document.querySelectorAll('[data-ir-part]')].flatMap(part => (part.shadowRoot === null ? [] : [part.shadowRoot]))];
      const found = roots.flatMap(root => [...root.querySelectorAll(blocks)]);
      Reflect.set(window, 'server', found.map(block => [...block.querySelectorAll('*')]));
      Reflect.set(window, 'blocks', found);
      for (const block of found) {
        new MutationObserver(records => {
          for (const record of records) {
            if (record.type === 'attributes') {
              if (record.target === block && (record.oldValue ?? '').split(' ').some(name => !block.classList.contains(name))) held.changed.push(`${block.getAttribute('label')} class`);
            } else {
              const named = [...record.addedNodes, ...record.removedNodes].filter(node => node instanceof Element);
              if (named.length > 0) held.changed.push(`${block.getAttribute('label')} ${named.map(node => (node as Element).localName).join()}`);
            }
          }
        }).observe(block, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
      }
      (window as unknown as { draw: (page: string, content: unknown) => void }).draw('wake-turns', content);
    },
    { content: FIRST, blocks: BLOCKS },
  );
  // The server's page is taken over, and the first of the turns after it is held.
  await page.waitForFunction(() => (Reflect.get(window, 'turns') as Turns).held.length > 0);
  await page.evaluate(() => {
    const held = Reflect.get(window, 'turns') as Turns;
    for (const name of ['ir-schedule', 'ir-plot', 'ir-data-tree']) {
      const proto = (customElements.get(name) as CustomElementConstructor).prototype as unknown as { update(this: HTMLElement): void };
      const update = proto.update;
      proto.update = function (this: HTMLElement) {
        held.updates.push(this.getAttribute('label') ?? '');
        update.call(this);
      };
    }
  });
  return page;
}

const count = (names: readonly string[]): Record<string, number> => names.reduce<Record<string, number>>((all, name) => ({ ...all, [name]: (all[name] ?? 0) + 1 }), {});

describe('the atoms that draw in a turn of their own', () => {
  test('are held with what the server drew, draw once each with no node put in or taken out, and answer keys', async () => {
    const failed: string[] = [];
    const page = await takeOver(failed);
    expect(await marked(page)).toBe(true);
    expect(await turns(page, held => held.changed)).toEqual([]);
    await release(page);
    await drawn(page);
    const { changed, updates } = await turns(page, held => held);
    // The radar waits for its look, so it is asked once it is there, and no sooner.
    expect(count(updates)).toEqual({ Plan: 1, Apart: 1, Sales: 1, Round: 1, Folders: 1 });
    // Both plots are measured, and drawn at their own size where a server drew at another: their drawings and nothing else.
    expect(changed.filter(one => !/^(Sales|Round) (svg,?)+$/.test(one))).toEqual([]);
    expect(await page.evaluate(() => (Reflect.get(window, 'server') as Element[][]).map(all => all.filter(one => one.closest('svg') === null && !one.isConnected).length))).toEqual([0, 0, 0, 0, 0, 0]);

    await page.locator(`${called('ir-data-tree', 'Folders')} [role="treeitem"]`).first().focus();
    await page.keyboard.press('ArrowDown');
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Bananas');
    for (const label of ['Plan', 'Apart']) {
      await page.locator(`${called('ir-schedule', label)} [data-ir-event="a"]`).focus();
      await page.keyboard.press('ArrowDown');
      expect(await page.locator(`${called('ir-schedule', label)} [data-ir-event="b"]`).evaluate(event => event.matches(':focus'))).toBe(true);
    }
    for (const label of ['Sales', 'Round']) {
      await page.locator(`${called('ir-plot', label)} [role="application"]`).focus();
      await page.keyboard.press('ArrowRight');
      expect(await page.locator(`${called('ir-plot', label)} [role="status"]`).textContent()).toContain('Jan');
    }
    expect(failed).toEqual([]);
    await page.close();
  }, 30_000);

  test('draw once with what they were told while they waited', async () => {
    const failed: string[] = [];
    const page = await takeOver(failed);
    await page.evaluate(content => (window as unknown as { draw: (page: string, content: unknown) => void }).draw('wake-turns', content), LATER);
    // The field has no turn to wait for, and the others are told what is new and wait.
    expect(new Set(await turns(page, held => held.updates))).toEqual(new Set(['Folder']));
    const before = (await turns(page, held => held.updates)).length;
    await release(page);
    await drawn(page);
    expect(count((await turns(page, held => held.updates)).slice(before))).toEqual({ Plan: 1, Apart: 1, Sales: 1, Round: 1, Folders: 1 });
    expect(await page.locator(`${called('ir-schedule', 'Apart')} [data-ir-event="b"]`).textContent()).toContain('Retro');
    expect(await page.locator('input[name="folder"]').inputValue()).toBe('c');
    expect(failed).toEqual([]);
    await page.close();
  }, 30_000);

  test('draw at once for a key or a press, and for focus that comes in, before their turn', async () => {
    const failed: string[] = [];
    const page = await takeOver(failed);
    const row = page.locator(`${called('ir-data-tree', 'Folders')} [role="treeitem"]`).first();
    await row.focus();
    await page.keyboard.press('ArrowDown');
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Bananas');
    await page.locator(`${called('ir-schedule', 'Apart')} [data-ir-event="a"]`).click();
    await page.keyboard.press('ArrowDown');
    expect(await page.locator(`${called('ir-schedule', 'Apart')} [data-ir-event="b"]`).evaluate(event => event.matches(':focus'))).toBe(true);
    const pressed = await turns(page, held => held.updates);
    expect(pressed).toEqual(['Folders', 'Apart']);
    await release(page);
    await drawn(page);
    // Their turns come and find these drawn, and draw the rest.
    const { updates } = await turns(page, held => held);
    expect(count(updates.slice(pressed.length))).toEqual({ Plan: 1, Sales: 1, Round: 1 });
    expect(failed).toEqual([]);
    await page.close();
  }, 30_000);

  test('a tree that is a field in a form is not held: it holds what was picked as soon as the page is taken over', async () => {
    const page = await takeOver([]);
    const sent = (): Promise<unknown> => page.evaluate(() => [...new FormData(document.querySelector('form#choose') as HTMLFormElement)]);
    expect(await sent()).toEqual([['folder', 'b']]);
    await release(page);
    await drawn(page);
    expect(await sent()).toEqual([['folder', 'b']]);
    await page.close();
  }, 30_000);

  test('one that fails to draw keeps what the server drew, and the rest draw', async () => {
    const failed: string[] = [];
    const page = await takeOver(failed);
    await page.evaluate(() => {
      const proto = (customElements.get('ir-schedule') as CustomElementConstructor).prototype as unknown as { update(this: HTMLElement): void };
      const update = proto.update;
      proto.update = function (this: HTMLElement) {
        if (this.getAttribute('label') === 'Plan') throw new Error('no plan');
        update.call(this);
      };
    });
    await release(page);
    await drawn(page);
    expect(failed).toEqual(['no plan']);
    expect(await page.locator(`${called('ir-schedule', 'Plan')} [data-ir-event]`).count()).toBe(2);
    expect(await turns(page, held => held.updates)).toContain('Folders');
    await page.close();
  }, 30_000);

  test('are left when another page is drawn before their turn', async () => {
    const failed: string[] = [];
    const page = await takeOver(failed);
    await page.evaluate(() => (window as unknown as { draw: (page: string) => void }).draw('wake-other'));
    await release(page);
    await drawn(page);
    expect(await page.locator('#page').textContent()).toBe('Another page');
    expect(await turns(page, held => held.updates)).toEqual([]);
    expect(failed).toEqual([]);
    await page.close();
  }, 30_000);
});
