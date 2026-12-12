/**
 * `bun run frameworks`: React owns the children of the blocks, in a real browser (Chromium).
 *
 * It bundles the same scenario `bun test` runs in a fake DOM (`apps/react-demo/test/scenario.ts`), loads it in a headless browser,
 * and holds the page to the same list of promises (`expected.ts`). Row and stack sizing, which also needs a real browser, is
 * checked by the layout section of `bun run a11y`. Exits 1 on any failure.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { EXPECTED } from '../../apps/react-demo/test/expected.ts';
import type { Report } from '../../apps/react-demo/test/scenario.ts';

const root = resolve(import.meta.dir, '..', '..');
const out = mkdtempSync(join(tmpdir(), 'ir-frameworks-'));

const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'entry.ts')], outdir: out, target: 'browser', naming: 'app.js', define: { 'process.env.NODE_ENV': '"development"' } });
if (!built.success) {
  for (const log of built.logs) console.error(String(log));
  process.exit(1);
}

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
    return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Blocks in React</title></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
  },
});

const failures: string[] = [];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('console', message => message.type() === 'error' && console.error(message.text()));
  page.on('pageerror', error => failures.push(`page error: ${error.message}`));
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.has(window, 'report'), undefined, { timeout: 30_000 });
  const report = (await page.evaluate(() => Reflect.get(window, 'report'))) as Report;
  for (const error of report.errors) failures.push(error);
  for (const [name, expected] of Object.entries(EXPECTED)) {
    const got = report.checks[name];
    if (JSON.stringify(got) !== JSON.stringify(expected)) failures.push(`${name}: expected ${JSON.stringify(expected)}, saw ${JSON.stringify(got)}`);
  }
  if (report.warnings.length !== 1) failures.push(`expected one warning from a stable block, saw ${report.warnings.length}`);
  console.log(`${Object.keys(EXPECTED).length} checks in a real browser, ${report.errors.length} errors`);
} finally {
  await browser.close();
  await server.stop(true);
  rmSync(out, { recursive: true, force: true });
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exit(1);
}
console.log('Blocks survive React in a real browser: 0 failures.');
