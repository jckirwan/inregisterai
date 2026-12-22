/**
 * `bun run keys`: the keyboard and ARIA promises of the atoms and compositions, in a real browser (Chromium).
 * Each case draws one small page and presses keys as a person does. Focus and the top layer are only real here.
 * Exits 1 on any failure.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { blockElementNames, blocksStylesheet } from '../../packages/release/src/css.ts';
import type { Page } from 'playwright';
import { chromium } from '../browser/playwright.ts';
import { CASES, type Case } from './cases.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-keys-'));
const built = await Bun.build({
  entrypoints: [join(import.meta.dir, 'entry.ts')],
  outdir: out,
  target: 'browser',
  naming: 'app.js',
  define: { 'process.env.NODE_ENV': '"development"' },
});
if (!built.success) {
  for (const log of built.logs) console.error(String(log));
  process.exit(1);
}
// The release's stylesheets, as a site gets them: a placed box is only placed once its looks are there (#276).
const root = resolve(import.meta.dir, '..', '..');
const definition = loadDefinition(join(root, 'definition'));
const blocksCss = await blocksStylesheet(join(root, 'packages', 'web', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
const brandsCss = await Bun.file(join(root, 'generated', 'web', 'brands.css')).text();
const server = Bun.serve({
  port: 0,
  fetch(request) {
    if (new URL(request.url).pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
    const path = new URL(request.url).pathname;
    if (path === '/blocks.css') return new Response(blocksCss, { headers: { 'content-type': 'text/css' } });
    if (path === '/brands.css') return new Response(brandsCss, { headers: { 'content-type': 'text/css' } });
    return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Keys</title><link rel="stylesheet" href="/blocks.css"><link rel="stylesheet" href="/brands.css"></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
  },
});

/** What has focus, as a short line: the tag, its role and its name. */
export async function focusLine(page: Page): Promise<string> {
  return page.evaluate(() => {
    const at = document.activeElement;
    if (at === null || at === document.body) return '(nothing)';
    const name = at.getAttribute('aria-label') ?? at.textContent?.trim().slice(0, 30) ?? '';
    return `${at.localName}${at.getAttribute('role') !== null ? `[${at.getAttribute('role')}]` : ''} "${name}"`;
  });
}

const only = process.argv[2];
const failures: string[] = [];
const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
try {
  for (const one of CASES.filter((item: Case) => only === undefined || item.name.includes(only))) {
    const page = await browser.newPage();
    page.on('pageerror', error => failures.push(`${one.name}: page error ${error.message}`));
    await page.goto(`http://localhost:${server.port}/`);
    await page.waitForFunction(() => Reflect.get(window, 'ready') === true, undefined, { timeout: 30_000 });
    await page.evaluate(([card, cards]) => (Reflect.get(window, 'mountPage') as (card: unknown, cards: unknown) => void)(card, cards), [one.page, one.cards ?? []] as const);
    await page.waitForTimeout(200);
    try {
      const said = await one.run(page);
      for (const line of said) failures.push(`${one.name}: ${line}`);
      console.log(`${one.name}: ${said.length === 0 ? 'ok' : `${said.length} failed`}`);
    } catch (thrown) {
      failures.push(`${one.name}: ${String(thrown)}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  await server.stop(true);
  rmSync(out, { recursive: true, force: true });
}
if (failures.length > 0) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exit(1);
}
console.log('Keyboard and ARIA in a real browser: 0 failures.');
