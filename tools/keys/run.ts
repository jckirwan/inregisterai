/**
 * `bun run keys`: the keyboard and ARIA promises of the atoms and compositions, in a real browser (Chromium).
 * Each case draws one small page and presses keys as a person does. Focus and the top layer are only real here.
 * Exits 1 on any failure.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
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
const server = Bun.serve({
  port: 0,
  fetch(request) {
    if (new URL(request.url).pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
    return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Keys</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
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
const browser = await chromium.launch();
try {
  for (const one of CASES.filter((item: Case) => only === undefined || item.name.includes(only))) {
    const page = await browser.newPage();
    page.on('pageerror', error => failures.push(`${one.name}: page error ${error.message}`));
    await page.goto(`http://localhost:${server.port}/`);
    await page.waitForFunction(() => Reflect.get(window, 'ready') === true, undefined, { timeout: 30_000 });
    await page.evaluate(card => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(card), one.page);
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
