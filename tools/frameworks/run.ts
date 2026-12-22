/**
 * `bun run frameworks`: the blocks in a real browser (Chromium), beside the frameworks and style sheets a site brings.
 *
 * 1. React owns the children of the blocks. It bundles the same scenario `bun test` runs in a fake DOM
 *    (`apps/react-demo/test/scenario.ts`), loads it in a headless browser, and holds the page to the same list of promises
 *    (`expected.ts`). Row and stack sizing, which also needs a real browser, is checked by the layout section of `bun run a11y`.
 * 2. Vue owns the children of a list atom (`vue-scenario.ts`), held to its own list of promises.
 * 3. A plain page drawn by `ir-page` (`page-scenario.ts`): drawn at once while a slow call waits, a failed call ends its busy
 *    part (#147), and a button in a list opens a dialog through an action that sets "@args.id" (#137).
 * 4. The release's `ir-atoms.css` on four host pages (`stylesheet.ts`): no CSS, Tailwind 3, Tailwind 4 with its own theme, and
 *    modern-normalize. The blocks look the same on all four, and the host's own elements are left alone.
 * 5. The live runtime's focus steps (`packages/web/test/live-scenario.ts`, #184), under ir-page in plain HTML, React and Vue:
 *    a person keeps focus and what they typed while values change, a keyed list reorders and loses an item, and the language
 *    changes. `bun test` runs the same steps in a fake DOM; here focus and moving a node behave as a browser's do.
 * 6. Every page of the definition drawn once (`packages/web/test/draw-scenario.ts`, #184): drawn into an empty element it
 *    takes no node out, and HTML a server drew wakes and is adopted by the runtime with no node added or taken out.
 * 7. Two separately built parts on one page (`parts.ts`, #153, record 0051). Each part mounts with `mountPart`, which installs
 *    the one shared atoms stylesheet: every case (a second, smaller copy; a copy of an older release; a part unloading; a
 *    brand stylesheet from an older definition; a part in a shadow root) must change 0 block boxes, and development must
 *    refuse a second copy. The same cases as the page was before 0051 are printed beside them.
 *
 * CI runs it on every pull request (the `frameworks` job in `.github/workflows/checks.yml`). Exits 1 on any failure.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '../browser/playwright.ts';
import { EXPECTED } from '../../apps/react-demo/test/expected.ts';
import type { Report } from '../../apps/react-demo/test/scenario.ts';
import { checkParts, partsScript } from './parts.ts';
import { checkStylesheet, stylesheetScript } from './stylesheet.ts';
import { VUE_EXPECTED } from './vue-scenario.ts';
import { PAGE_EXPECTED } from './page-expected.ts';
import { LIVE_EXPECTED, LIVE_HOSTS } from '../../packages/web/test/live-expected.ts';
import { DRAW_EXPECTED, judgeDraw } from '../../packages/web/test/draw-expected.ts';
import type { DrawReport } from '../../packages/web/test/draw-expected.ts';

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
  const liveReport = (await page.evaluate(() => Reflect.get(window, 'liveReport'))) as Record<string, Record<string, unknown>> & { errors: string[] };
  const drawReport = (await page.evaluate(() => Reflect.get(window, 'drawReport'))) as DrawReport;
  failures.push(...compare('React', report, EXPECTED));
  if (report.warnings.length !== 1) failures.push(`React: expected one warning from a stable block, saw ${report.warnings.length}`);
  failures.push(...compare('Vue', vueReport, VUE_EXPECTED));
  if (vueReport.warnings.length !== 0) failures.push(`Vue: expected no warnings, saw ${vueReport.warnings.join(' | ')}`);
  failures.push(...compare('Page', pageReport, PAGE_EXPECTED));
  if (pageReport.warnings.length !== 0) failures.push(`Page: expected no warnings, saw ${pageReport.warnings.join(' | ')}`);
  for (const host of LIVE_HOSTS) failures.push(...compare(`Live runtime under ${host}`, { checks: liveReport[host] ?? {}, errors: liveReport.errors, warnings: [] }, LIVE_EXPECTED));
  const drawn = Object.keys(drawReport.firstDraw);
  const removed = (kind: keyof typeof DRAW_EXPECTED): number => Object.values(drawReport[kind]).reduce((sum, seen) => sum + seen.removed, 0);
  console.log(`Drawing ${drawn.length} pages once: ${removed('firstDraw')} nodes taken out on first draw, ${removed('upgrade')} as a server's HTML wakes, ${removed('takeover')} as the runtime adopts it; ${drawReport.errors.length} errors`);
  failures.push(...drawReport.errors.map(error => `Draw: ${error}`));
  if (drawn.length === 0) failures.push('Draw: no page was drawn');
  for (const kind of Object.keys(DRAW_EXPECTED) as (keyof typeof DRAW_EXPECTED)[]) failures.push(...judgeDraw(drawReport, kind).map(line => `Draw: ${line}`));
  const script = await stylesheetScript(out);
  failures.push(...(await checkStylesheet(browser, script)).map(failure => `stylesheet: ${failure}`));
  const parts = await checkParts(browser, script, await partsScript(out));
  console.log(`Two parts on one page, one shared atoms stylesheet (#153, record 0051):\n  ${parts.lines.join('\n  ')}`);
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
