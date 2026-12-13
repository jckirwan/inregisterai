/**
 * `bun run frameworks`: the blocks in a real browser (Chromium), beside the frameworks and style sheets a site brings.
 *
 * 1. React owns the children of the blocks. It bundles the same scenario `bun test` runs in a fake DOM
 *    (`apps/react-demo/test/scenario.ts`), loads it in a headless browser, and holds the page to the same list of promises
 *    (`expected.ts`). Row and stack sizing, which also needs a real browser, is checked by the layout section of `bun run a11y`.
 * 2. Vue owns the children of the sortable list (`vue-scenario.ts`), held to its own list of promises.
 * 3. A plain page drawn by `ir-page` (`page-scenario.ts`): drawn at once while a slow call waits, a failed call ends its busy
 *    part (#147), and a button in a list opens a dialog through an action that sets "@args.id" (#137).
 * 4. The release's `blocks.css` on four host pages (`stylesheet.ts`): no CSS, Tailwind 3, Tailwind 4 with its own theme, and
 *    modern-normalize. The blocks look the same on all four, and the host's own elements are left alone.
 * 5. Two separately built parts on one page (`parts.ts`, #153, record 0051). Each part mounts with `mountPart`, which installs
 *    the one shared blocks stylesheet: every case (a second, smaller copy; a copy of an older release; a part unloading; a
 *    brand stylesheet from an older definition; a part in a shadow root) must change 0 block boxes, and development must
 *    refuse a second copy. The same cases as the page was before 0051 are printed beside them.
 *
 * CI runs it on every pull request (the `frameworks` job in `.github/workflows/checks.yml`). Exits 1 on any failure.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { EXPECTED } from '../../apps/react-demo/test/expected.ts';
import type { Report } from '../../apps/react-demo/test/scenario.ts';
import { checkParts, partsScript } from './parts.ts';
import { checkStylesheet, stylesheetScript } from './stylesheet.ts';
import { VUE_EXPECTED } from './vue-scenario.ts';
import { PAGE_EXPECTED } from './page-expected.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-frameworks-'));

const built = await Bun.build({
  entrypoints: [join(import.meta.dir, 'entry.ts')],
  outdir: out,
  target: 'browser',
  naming: 'app.js',
  define: { 'process.env.NODE_ENV': '"development"', __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' },
});
if (!built.success) {
  for (const log of built.logs) console.error(String(log));
  process.exit(1);
}

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
    return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Blocks in React and Vue</title></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
  },
});

/** Holds a report to its list of promises. */
function compare(framework: string, report: Report, expected: Readonly<Record<string, unknown>>): string[] {
  const failures = report.errors.map(error => `${framework}: ${error}`);
  for (const [name, value] of Object.entries(expected)) {
    const got = report.checks[name];
    if (JSON.stringify(got) !== JSON.stringify(value)) failures.push(`${framework} ${name}: expected ${JSON.stringify(value)}, saw ${JSON.stringify(got)}`);
  }
  console.log(`${framework}: ${Object.keys(expected).length} checks in a real browser, ${report.errors.length} errors`);
  return failures;
}

const failures: string[] = [];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('console', message => message.type() === 'error' && console.error(message.text()));
  page.on('pageerror', error => failures.push(`page error: ${error.message}`));
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.has(window, 'pageReport'), undefined, { timeout: 30_000 });
  const report = (await page.evaluate(() => Reflect.get(window, 'report'))) as Report;
  const vueReport = (await page.evaluate(() => Reflect.get(window, 'vueReport'))) as Report;
  const pageReport = (await page.evaluate(() => Reflect.get(window, 'pageReport'))) as Report;
  failures.push(...compare('React', report, EXPECTED));
  if (report.warnings.length !== 1) failures.push(`React: expected one warning from a stable block, saw ${report.warnings.length}`);
  failures.push(...compare('Vue', vueReport, VUE_EXPECTED));
  if (vueReport.warnings.length !== 0) failures.push(`Vue: expected no warnings, saw ${vueReport.warnings.join(' | ')}`);
  failures.push(...compare('Page', pageReport, PAGE_EXPECTED));
  if (pageReport.warnings.length !== 0) failures.push(`Page: expected no warnings, saw ${pageReport.warnings.join(' | ')}`);
  const script = await stylesheetScript(out);
  failures.push(...(await checkStylesheet(browser, script)).map(failure => `stylesheet: ${failure}`));
  const parts = await checkParts(browser, script, await partsScript(out));
  console.log(`Two parts on one page, one shared blocks stylesheet (#153, record 0051):\n  ${parts.lines.join('\n  ')}`);
  failures.push(...parts.failures.map(failure => `parts: ${failure}`));
} finally {
  await browser.close();
  await server.stop(true);
  rmSync(out, { recursive: true, force: true });
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exit(1);
}
console.log('Blocks survive React and Vue, and their stylesheet works on every host page, in a real browser: 0 failures.');
