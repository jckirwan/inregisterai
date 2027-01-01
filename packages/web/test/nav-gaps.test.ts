import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Steps, tabs, page links, trees and buttons (0258 to 0260), drawn in Chromium as a site draws them. */

const ROOT = join(import.meta.dir, '..', '..', '..');

setDefaultTimeout(30_000);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'nav-gaps-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', '--splitting', `--outdir=${out}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const brands = brandStylesheet(definition);
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const path = new URL(request.url).pathname;
      if (path.endsWith('.js')) return new Response(Bun.file(join(out, path)), { headers: { 'content-type': 'text/javascript' } });
      if (path === '/atoms.css') return new Response(atoms, { headers: { 'content-type': 'text/css' } });
      if (path === '/brands.css') return new Response(brands, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Navigation</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/entry.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(composition: readonly unknown[]): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 700, height: 1200 }, reducedMotion: 'reduce' });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(card => (Reflect.get(window, 'mountPage') as (one: unknown) => void)(card), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition });
  await page.waitForTimeout(100);
  return page;
}

const button = (label: string, props: Record<string, unknown> = {}) => ({ use: 'button', props: { emphasis: 'text', ...props }, text: { label, donelabel: 'Done' } });

describe('steps and tabs', () => {
  test('steps that are buttons have a line between them', async () => {
    const page = await open([{ use: 'list', props: { kind: 'bare', look: 'steps', fullwidth: true }, slots: { items: [button('One'), button('Two'), button('Three')] } }]);
    const widths = await page.evaluate(() => [...document.querySelectorAll('ir-list > ir-button:not(:last-child)')].map(one => Number.parseFloat(getComputedStyle(one, '::after').width)));
    expect(widths).toHaveLength(2);
    for (const width of widths) expect(width).toBeGreaterThan(20);
    await page.close();
  });

  test('in an upright set with the bar at the end, each tab reaches the rail', async () => {
    const page = await open([{ use: 'row', props: { look: 'tabs', upright: true, barside: 'end', fit: true }, slots: { items: [button('General'), button('Appearance')] } }]);
    const widths = await page.evaluate(() => [...document.querySelectorAll('ir-row button')].map(one => Math.round(one.getBoundingClientRect().width)));
    expect(widths[0]).toBe(widths[1] as number);
    await page.close();
  });

  test('a card tab that is chosen keeps the page surface where the others are filled', async () => {
    const page = await open([{ use: 'tabs', props: { tabs: [{ key: 'a', label: 'One' }, { key: 'b', label: 'Two' }], look: 'cards' }, text: { label: 'Cards' } }]);
    await page.addStyleTag({ content: '[data-brand]{--tab-frame-surface:#f0f0f0}' });
    const [chosen, other] = await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].map(one => getComputedStyle(one).backgroundColor));
    expect(chosen).not.toBe(other);
    await page.close();
  });

  test('tabs drawn as steps keep a tab that is switched off from being chosen', async () => {
    const tabs = [{ key: 'a', label: 'Account' }, { key: 'b', label: 'Payment' }, { key: 'c', label: 'Confirm', disabled: true }];
    const page = await open([{ use: 'tabs', props: { tabs, look: 'steps' }, text: { label: 'Steps', reason: 'Finish the step before it first' } }]);
    await page.getByRole('tab', { name: 'Account' }).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(await page.getByRole('tab', { selected: true }).textContent()).toContain('Payment');
    await page.close();
  });

  test('a tab closes by its mark and by Delete, and its press does not choose it', async () => {
    const page = await open([{ use: 'closable-tabs', props: { tabs: [{ key: 'x', label: 'one.txt' }, { key: 'y', label: 'two.txt' }] }, text: { label: 'Files', add: 'New file' } }]);
    await page.evaluate(() => {
      const seen: string[] = [];
      Reflect.set(window, 'seen', seen);
      for (const name of ['dropitem', 'choose']) document.addEventListener(name, event => seen.push(`${name} ${(event as CustomEvent<{ key: string }>).detail.key}`), true);
    });
    const mark = (await page.locator('[role=tab] [data-ir-icon]').nth(1).boundingBox())!;
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.getByRole('tab').first().focus();
    await page.keyboard.press('Delete');
    expect(await page.evaluate(() => Reflect.get(window, 'seen'))).toEqual(['dropitem y', 'dropitem x']);
    expect(await page.getByRole('tab').first().getAttribute('aria-keyshortcuts')).toBe('Delete');
    await page.close();
  });
});

describe('a tree branch that is a link', () => {
  test('the link names the branch, Enter follows it, and the arrows and Space fold it', async () => {
    const page = await open([{ use: 'tree', text: { label: 'Docs' }, slots: { items: [{ use: 'tree-link-branch', props: { to: '/' }, text: { label: 'Guides', fold: 'Show Guides' }, slots: { items: [{ use: 'tree-leaf', props: { value: 'q' }, text: { label: 'Quick start' } }] } }] } }]);
    await page.evaluate(() => document.querySelector('[role=tree] a')!.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      Reflect.set(window, 'followed', true);
    }));
    const item = page.getByRole('treeitem', { name: 'Guides' });
    await item.focus();
    await page.keyboard.press('ArrowRight');
    expect(await item.getAttribute('aria-expanded')).toBe('true');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => Reflect.get(window, 'followed'))).toBe(true);
    await page.keyboard.press(' ');
    expect(await item.getAttribute('aria-expanded')).toBe('false');
    await page.close();
  });
});

describe('buttons and page links', () => {
  test('a use rounds, edges and fills its own page buttons, and asks how many show', async () => {
    const page = await open([{ use: 'pagination-buttons', props: { count: 20, current: 10, siblings: 2, boundaries: 2, corner: 'round', pageframe: true, chosentone: 'action' }, text: { label: 'Pages', previous: 'Previous', next: 'Next', gap: '…' } }]);
    expect(await page.locator('ir-list button').allTextContents()).toEqual(['Previous', '1', '2', '8', '9', '10', '11', '12', '19', '20', 'Next']);
    const looks = await page.evaluate(() => {
      const of = (one: Element) => getComputedStyle(one);
      const [current, other] = [document.querySelector('ir-list button[aria-current=page]')!, document.querySelectorAll('ir-list button')[1]!];
      return { corner: of(other).borderTopLeftRadius, edge: of(other).borderTopColor, fill: of(current).backgroundColor, plain: of(other).backgroundColor };
    });
    expect(looks.corner).toBe('9999px');
    expect(looks.edge).not.toBe('rgba(0, 0, 0, 0)');
    expect(looks.fill).not.toBe(looks.plain);
    await page.close();
  });

  test('a text button takes the colour of the words on a filled area', async () => {
    const page = await open([{ use: 'stack', props: { wash: 'action' }, slots: { items: [button('Log in', { inheritink: true })] } }]);
    const [own, round] = await page.evaluate(() => [getComputedStyle(document.querySelector('ir-button button')!).color, getComputedStyle(document.querySelector('ir-stack')!).color]);
    expect(own).toBe(round as string);
    await page.close();
  });

  test('a step of room above and below reaches a filled button', async () => {
    const page = await open([button('Save', { emphasis: 'primary', paddingblock: 6 }), button('Save', { emphasis: 'primary' })]);
    const [more, usual] = await page.evaluate(() => [...document.querySelectorAll('ir-button button')].map(one => Number.parseFloat(getComputedStyle(one).paddingTop)));
    expect(more).toBeGreaterThan(usual as number);
    await page.close();
  });

  test('an avatar is a whole button, named by its label', async () => {
    const page = await open([{ use: 'button', text: { label: 'Show 3 more people' }, slots: { picture: [{ use: 'avatar', text: { name: 'Three more', initials: '+3' } }] } }]);
    expect(await page.getByRole('button', { name: 'Show 3 more people' }).locator('ir-avatar').count()).toBe(1);
    await page.close();
  });

  test('a current link may be filled with the action colour', async () => {
    const page = await open([{ use: 'link', props: { to: '/', currentmark: 'solid' }, text: { label: 'Home' } }]);
    const fill = await page.evaluate(() => {
      const link = document.querySelector('a')!;
      link.setAttribute('aria-current', 'page');
      return getComputedStyle(link).backgroundColor;
    });
    expect(fill).not.toBe('rgba(0, 0, 0, 0)');
    await page.close();
  });

  test('an outside link takes a fuller spoken name that holds its words', async () => {
    const page = await open([{ use: 'outside-link', props: { href: 'https://example.org' }, text: { label: 'Read more', spokenlabel: 'Read more about pricing' } }]);
    expect(await page.getByRole('link', { name: 'Read more about pricing' }).count()).toBe(1);
    await page.close();
  });
});
