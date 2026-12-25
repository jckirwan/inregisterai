import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A fill, a corner and an edge for one part each (issue 375), drawn in Chromium in the three sample brands, unset and set. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET = {
  '--tab-selected-surface': '#101418',
  '--tab-selected-text': '#ffffff',
  '--radius-button': '9999px',
  '--table-head-surface': '#eef0f4',
  '--card-line': 'transparent',
  '--card-hover-surface': '#f2f4f8',
};
const BRANDS = ['a', 'b', 'c'] as const;

setDefaultTimeout(30_000);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'brand-roles-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  for (const brand of BRANDS) Object.assign(site.brands[brand] ?? {}, SET);
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/plain.css': brandStylesheet(definition), '/set.css': brandStylesheet(site) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const brands = url.searchParams.get('brands') === 'set' ? 'set' : 'plain';
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Looks</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${brands}.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const words = (text: string) => ({ use: 'text', text: { text } });
const tabs = (look: string) => ({ use: 'row', props: { look }, slots: { items: ['One', 'Two'].map(label => ({ use: 'button', props: { emphasis: 'text' }, text: { label: `${look} ${label}` } })) } });
const card = {
  name: 't',
  level: 'page',
  kind: 'composition',
  purpose: 't',
  route: '/t',
  composition: [
    tabs('tabs'),
    tabs('pills'),
    tabs('track'),
    { use: 'button', text: { label: 'Save' } },
    { use: 'toggle-button', text: { label: 'On' } },
    { use: 'card', props: { react: 'lift' }, slots: { body: [words('A card')] } },
    { use: 'table', text: { caption: 'People' }, slots: { headers: [words('Name')], cells: [words('Ada')] } },
  ],
};

async function open(brands: 'plain' | 'set', brand: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 800, height: 700 }, reducedMotion: 'reduce' });
  await page.goto(`http://localhost:${server.port}/?brands=${brands}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), card);
  await page.waitForSelector('th');
  await page.evaluate(id => {
    document.querySelector<HTMLElement>('[data-brand]')!.dataset['brand'] = id;
    // The behaviour that says which tab is chosen is not under test: the row is told here.
    for (const row of document.querySelectorAll('ir-row')) {
      row.id = row.getAttribute('look')!;
      row.querySelectorAll('button').forEach((button, at) => {
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-selected', String(at === 0));
      });
    }
  }, brand);
  return page;
}

const style = (page: Page, selector: string, property: string) => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);
const chosen = (look: string) => `#${look} [aria-selected=true]`;
const NONE = 'rgba(0, 0, 0, 0)';

describe.each(BRANDS)('brand %s', brand => {
  test('unset, each part is drawn as before', async () => {
    const page = await open('plain', brand);
    const root = await page.$eval('[data-brand]', element => {
      const probe = element.appendChild(document.createElement('i'));
      const colour = (name: string) => {
        probe.style.color = `var(${name})`;
        return getComputedStyle(probe).color;
      };
      const found = { line: colour('--color-line'), highlight: colour('--highlight-surface'), surface: colour('--color-surface'), radius: getComputedStyle(element).getPropertyValue('--radius-control').trim() };
      probe.remove();
      return found;
    });
    expect(await style(page, chosen('tabs'), 'background-color')).toBe(NONE);
    expect(await style(page, chosen('pills'), 'background-color')).toBe(root.highlight);
    expect(await style(page, chosen('track'), 'background-color')).toBe(root.surface);
    expect(await style(page, 'ir-button button:has-text("Save")', 'border-top-left-radius')).toBe(root.radius);
    expect(await style(page, 'ir-toggle-button button', 'border-top-left-radius')).toBe(root.radius);
    expect(await style(page, 'th', 'background-image')).toBe('none');
    expect(await style(page, 'ir-card', 'border-left-color')).toBe(root.line);
    await page.hover('ir-card');
    expect(await style(page, 'ir-card', 'background-image')).toBe('none');
    await page.close();
  });

  test('set, each part has its own', async () => {
    const page = await open('set', brand);
    for (const look of ['tabs', 'pills', 'track']) {
      expect(await style(page, chosen(look), 'background-color')).toBe('rgb(16, 20, 24)');
      await page.hover(chosen(look));
      expect(await style(page, chosen(look), 'color')).toBe('rgb(255, 255, 255)');
    }
    await page.locator(chosen('pills')).focus();
    await page.keyboard.press('Shift');
    expect(await style(page, chosen('pills'), 'outline-color')).toBe('color(srgb 1 1 1)');
    expect(await style(page, 'ir-button button:has-text("Save")', 'border-top-left-radius')).toBe('9999px');
    expect(await style(page, 'ir-toggle-button button', 'border-top-left-radius')).toBe('9999px');
    expect(await style(page, 'th', 'background-image')).toContain('rgb(238, 240, 244)');
    expect(await style(page, 'ir-card', 'border-left-color')).toBe(NONE);
    await page.hover('ir-card');
    expect(await style(page, 'ir-card', 'background-image')).toContain('rgb(242, 244, 248)');
    await page.close();
  });
});
