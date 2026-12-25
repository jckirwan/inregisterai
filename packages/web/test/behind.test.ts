import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import postcss from 'postcss';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { generate } from '../../generate/src/index.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The document behind a framed page takes the page's surface (issue 146), with no rule that asks the root what it holds (issue 375). */
const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const FRAMED = 'pricing-page';

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
const sheets: Record<string, string> = {};

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'behind-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'behind-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  writeFileSync(join(out, 'definition.json'), generate(definition).find(file => file.path === 'web/definition.json')?.content as string);
  sheets['/atoms.css'] = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  sheets['/brand.css'] = brandStylesheet(definition);
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      if (pathname === '/app.js' || pathname === '/definition.json') return new Response(Bun.file(join(out, pathname)));
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Behind</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

/** Runs one step on the page, then reads the document's colour and the surface of the brand the page is in. */
const after = async (page: Page, step: string): Promise<{ behind: string; surface: string }> => {
  await page.evaluate(step);
  await page.waitForTimeout(50);
  return page.evaluate(() => {
    const swatch = document.createElement('i');
    swatch.style.backgroundColor = 'var(--color-surface)';
    ((window as unknown as { host: HTMLElement }).host.isConnected ? (window as unknown as { host: HTMLElement }).host : document.body).append(swatch);
    const surface = getComputedStyle(swatch).backgroundColor;
    swatch.remove();
    return { behind: getComputedStyle(document.documentElement).backgroundColor, surface };
  });
};

test('the document takes the surface of the brand the page is in, follows it, and lets go when the page leaves', async () => {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('body[data-ready]', { state: 'attached' });
  const none = await after(page, '0');
  expect(none.behind).toBe('rgba(0, 0, 0, 0)');
  const seen = new Set<string>();
  // The document's own brand, that brand changed, a brand on a section round the page, that one changed, then taken off.
  for (const step of [`draw(${JSON.stringify(FRAMED)})`, `document.documentElement.dataset.brand = 'b'`, `section.dataset.brand = 'c'`, `section.dataset.brand = 'a'`, 'delete section.dataset.brand']) {
    const { behind, surface } = await after(page, step);
    expect(behind).toBe(surface);
    seen.add(behind);
  }
  expect(seen.size).toBeGreaterThan(1);
  expect((await after(page, 'forget()')).behind).toBe('rgba(0, 0, 0, 0)');
  // Drawn off the page and put on it in the same step, as a framework may.
  const late = await after(page, `host.remove(); draw(${JSON.stringify(FRAMED)}); section.append(host)`);
  expect(late.behind).toBe(late.surface);
  expect(errors).toEqual([]);
  await page.close();
}, 60_000);

/** Counts the elements Chromium styles in each pass while `step` runs. */
const styled = async (page: Page, step: string): Promise<number[]> => {
  const session = await browser.newBrowserCDPSession();
  const passes: number[] = [];
  session.on('Tracing.dataCollected', ({ value }) => {
    for (const one of value as unknown as { name: string; args: { elementCount?: number } }[]) if (one.name === 'UpdateLayoutTree') passes.push(one.args.elementCount ?? 0);
  });
  await session.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline'] }, transferMode: 'ReportEvents' });
  await page.evaluate(step);
  await page.waitForTimeout(300);
  const done = new Promise<void>(resolve => session.once('Tracing.tracingComplete', () => resolve()));
  await session.send('Tracing.end');
  await done;
  await session.detach();
  return passes;
};

test('a long page is styled a few times as it is drawn, first or after another, and a small change styles only a small part', async () => {
  for (const before of ['', `draw('how-it-works-page')`]) {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${server.port}/`);
    await page.waitForSelector('body[data-ready]', { state: 'attached' });
    if (before !== '') await page.evaluate(before);
    const whole = (passes: readonly number[], all: number): number => passes.filter(count => count > all / 2).length;
    const drawn = await styled(page, `draw('atoms-page')`);
    const all = await page.evaluate(() => document.querySelectorAll('*').length);
    expect(all).toBeGreaterThan(1500);
    // It was about 20 times: once for each menu, tab and panel on the page.
    expect(whole(drawn, all)).toBeLessThanOrEqual(6);
    const pressed = await styled(page, `[...document.querySelectorAll('button[aria-expanded="false"]')].find(one => one.offsetParent !== null).click()`);
    expect(whole(pressed, all)).toBe(0);
    await page.close();
  }
}, 60_000);

test('no rule asks the document what it holds, or each small change would style the whole page again', () => {
  const asking: string[] = [];
  for (const [name, css] of Object.entries(sheets)) {
    postcss.parse(css).walkRules(rule => {
      for (let at: postcss.Node | undefined = rule.parent; at !== undefined; at = at.parent) if (at.type === 'atrule' && (at as postcss.AtRule).params.includes('scripting: none')) return;
      if (rule.selectors.some(one => /^\s*(?::root|html|body)(?:\[[^\]]*\]|:not\([^)]*\))*:has\(/.test(one))) asking.push(`${name}: ${rule.selector}`);
    });
  }
  expect(asking).toEqual([]);
});
