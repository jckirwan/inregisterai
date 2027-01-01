/**
 * `bun run idle-cost`: what a page goes on doing while nothing happens, in a real browser (Chromium), issue 419.
 *
 * `state-cost` measures a change and `live-site` a load. Neither sees a page that never comes to rest, such as one with an
 * animation the compositor cannot run, which works out styles and lays out on every frame for as long as it is open.
 *
 * It builds apps/react-demo, serves it on a free port, and loads every page route at a wide viewport, with motion allowed.
 * Each page is left until it has loaded and its motion that ends has ended. Then nothing touches it for `idleSeconds`, and
 * what Chromium counted in that time (style passes, layouts, script) is held to `budgets.json`.
 *
 * `moving` in `budgets.json` names the looping animations a page must be showing while it is measured. Without them the
 * gate would pass by not looking, so a missing one fails. That page is scrolled to the first of them.
 *
 * `leftBusy` names a looping animation known to keep a page busy, with the issue that will fix it. It is paused while its
 * page is measured, so the rest of that page is still held. A name that is no longer running fails, so it is taken out.
 *
 * It makes itself fail first: a quiet page given an animation of `left` must be caught, or the gate says it cannot see.
 *
 * Options: `--only <route>` measures that route alone. Every process it starts is stopped when it finishes. Exits 1 on
 * any failure.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { metric } from '../browser/metrics.ts';
import { chromium } from '../browser/playwright.ts';
import type { Browser, CDPSession, Page } from 'playwright';
import { pageRoutes } from '../live-site/pages.ts';
import { COUNTS, judge } from './report.ts';
import type { Budget, Idle } from './report.ts';

const root = resolve(import.meta.dir, '..', '..');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : undefined;
const budgets = JSON.parse(readFileSync(join(import.meta.dir, 'budgets.json'), 'utf8')) as { idleSeconds: number; idle: Budget; moving: Record<string, readonly string[]>; leftBusy: Record<string, { animations: readonly string[]; why: string }> };

/** Wide enough for the layers picture to lie on its side, with its wires showing. */
const VIEWPORT = { width: 1440, height: 900 };
/** How long a page may take to load, and its motion that ends to end. Nothing waits longer. */
const WAIT = 30_000;
/** How long nothing with an end may be running before a page is at rest: longer than the 1.5 seconds between the steps of a story told line by line. */
const QUIET = 3_000;
/** Put on a page to prove the gate can see: an animation the compositor cannot run. */
const BUSY = '@keyframes idle-cost-busy { to { left: 100px; } } #idle-cost-busy { position: fixed; top: 0; left: 0; width: 8px; height: 8px; animation: idle-cost-busy 1s linear infinite; }';

/**
 * Waits until no animation or transition that has an end has run for `QUIET`, so motion that plays once, in steps, is
 * over. One that loops, or follows the scroll, is not waited for.
 */
async function atRest(page: Page): Promise<void> {
  await page.waitForFunction(
    quiet => {
      const busy = document.getAnimations().some(one => one.playState === 'running' && one.timeline === document.timeline && one.effect?.getComputedTiming().iterations !== Infinity);
      const since = busy ? undefined : ((Reflect.get(window, 'idleCostSince') as number | undefined) ?? performance.now());
      Reflect.set(window, 'idleCostSince', since);
      return since !== undefined && performance.now() - since >= quiet;
    },
    QUIET,
    { timeout: WAIT, polling: 100 },
  );
}

async function counted(session: CDPSession): Promise<Idle> {
  const { metrics } = await session.send('Performance.getMetrics');
  const of = (name: string): number => metric(metrics, name);
  return { styleRecalcs: of('RecalcStyleCount'), layouts: of('LayoutCount'), scriptMs: of('ScriptDuration') * 1_000 };
}

/**
 * Waits for a stretch as long as the one measured in which no slow loop starts over. The browser works out styles each time a loop
 * does, so a page with many slow loops was over its budget or not by the moment it was looked at. Only loops longer than the
 * stretch are waited for: they start over rarely on purpose (issue 423). A shorter one starts over in any stretch, and is counted.
 */
async function betweenSlowLoops(page: Page, stretch: number): Promise<void> {
  const next = (): Promise<number> =>
    page.evaluate(stretch => {
      const starts = document.getAnimations().flatMap(one => {
        const { duration, delay = 0, iterations } = one.effect?.getTiming() ?? {};
        if (one.playState !== 'running' || iterations !== Infinity || typeof duration !== 'number' || duration <= stretch || typeof one.currentTime !== 'number') return [];
        const into = one.currentTime - delay;
        return [into < 0 ? -into : duration - (into % duration)];
      });
      return Math.max(0, ...starts.filter(left => left < stretch));
    }, stretch);
  const until = performance.now() + WAIT;
  for (let left = await next(); left > 0; left = await next()) {
    if (performance.now() > until) throw new Error('The slow loops of this page leave no stretch to measure in: some start over at any moment.');
    await page.waitForTimeout(left + 100);
  }
}

/** Loads a route, waits for it to come to rest, then counts what it does untouched. */
async function measure(browser: Browser, address: string, moving: readonly string[], paused: readonly string[], busy: boolean): Promise<{ idle: Idle; failures: string[] }> {
  const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'no-preference' });
  try {
    const page = await context.newPage();
    const failures: string[] = [];
    page.on('pageerror', error => failures.push(`page error: ${error.message}`));
    await page.goto(address, { waitUntil: 'load', timeout: WAIT });
    await page.waitForFunction(() => (document.getElementById('root')?.textContent ?? '').trim() !== '', undefined, { timeout: WAIT });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    if (busy) {
      await page.addStyleTag({ content: BUSY });
      await page.evaluate(() => document.body.append(Object.assign(document.createElement('div'), { id: 'idle-cost-busy' })));
    }
    if (moving.length > 0) {
      // A missing one is reported below, by name, so the wait that runs out here is not the failure.
      await page.waitForFunction(names => names.every(name => document.getAnimations().some(one => (one as CSSAnimation).animationName === name)), moving, { timeout: WAIT }).catch(() => undefined);
      const missing = await page.evaluate(names => {
        const showing = document.getAnimations().flatMap(one => {
          const target = (one.effect as KeyframeEffect | null)?.target;
          // A dot fades in and out, so it counts as shown when its box is laid out, however see-through it is now.
          return target != null && target.getClientRects().length > 0 ? [{ name: (one as CSSAnimation).animationName, target }] : [];
        });
        showing.find(one => one.name === names[0])?.target.scrollIntoView({ block: 'center' });
        return names.filter(name => !showing.some(one => one.name === name));
      }, moving);
      if (missing.length > 0) failures.push(`no ${missing.join(', ')} is showing, so what this page is here to hold was not measured`);
    }
    await atRest(page);
    const gone = await page.evaluate(names => {
      const running = document.getAnimations().filter(one => names.includes((one as CSSAnimation).animationName));
      for (const one of running) one.pause();
      return names.filter(name => !running.some(one => (one as CSSAnimation).animationName === name));
    }, paused);
    if (gone.length > 0) failures.push(`leftBusy names ${gone.join(', ')}, which is not running here: take it out of budgets.json`);
    const session = await context.newCDPSession(page);
    await session.send('Performance.enable');
    // With room for the time it takes to ask.
    await betweenSlowLoops(page, budgets.idleSeconds * 1_000 + 300);
    const before = await counted(session);
    await page.waitForTimeout(budgets.idleSeconds * 1_000);
    const after = await counted(session);
    const idle: Idle = { styleRecalcs: after.styleRecalcs - before.styleRecalcs, layouts: after.layouts - before.layouts, scriptMs: after.scriptMs - before.scriptMs };
    return { idle, failures: [...failures, ...judge(idle, budgets.idle)] };
  } finally {
    await context.close();
  }
}

const said = (idle: Idle): string => COUNTS.map(name => `${name} ${String(Math.round(idle[name])).padStart(3)}`).join('  ');

const env: Record<string, string | undefined> = { ...process.env };
// The page at rest is the site with no registry to follow. `live-site` watches the one that has one.
delete env['INREGISTER_URL'];
const build = Bun.spawn(['bun', 'run', '--cwd', 'apps/react-demo', 'build'], { cwd: root, env, stdout: 'ignore', stderr: 'inherit' });
if ((await build.exited) !== 0) {
  console.error('FAIL the site did not build.');
  process.exit(1);
}

const probe = Bun.serve({ port: 0, fetch: () => new Response('') });
const port = probe.port;
await probe.stop(true);
const server = Bun.spawn(['bun', 'packages/web/mock/serve.ts', 'apps/react-demo/dist', String(port)], { cwd: root, env, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' });
process.on('exit', () => server.kill('SIGTERM'));
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => process.exit(130));

const failures: string[] = [];
try {
  // The preview server says its address once it listens.
  const reader = server.stdout.getReader();
  const up = await Promise.race([reader.read().then(read => !read.done), Bun.sleep(WAIT).then(() => false)]);
  if (!up) throw new Error('The preview server did not start.');
  reader.releaseLock();

  const base = `http://localhost:${port}`;
  const routes = pageRoutes(resolve(root, 'definition'));
  for (const route of Object.keys({ ...budgets.moving, ...budgets.leftBusy })) if (!routes.includes(route)) failures.push(`budgets.json names ${route}, and no page has that route`);
  const wanted = only === undefined ? routes : routes.filter(route => route === only);
  if (wanted.length === 0) failures.push(`no page has the route ${only}`);

  const browser = await chromium.launch();
  try {
    const atRestCounts = new Map<string, number>();
    for (const route of wanted) {
      const seen = await measure(browser, new URL(route, base).href, budgets.moving[route] ?? [], budgets.leftBusy[route]?.animations ?? [], false);
      console.log(`${route.padEnd(24)} ${said(seen.idle)}`);
      atRestCounts.set(route, seen.idle.styleRecalcs);
      failures.push(...seen.failures.map(line => `${route}: ${line}`));
    }
    // The quietest page with no motion named for it, so what is caught is what was put there.
    const quiet = [...atRestCounts].filter(([route]) => budgets.moving[route] === undefined && budgets.leftBusy[route] === undefined).sort((a, b) => a[1] - b[1])[0]?.[0];
    const caught = await measure(browser, new URL(quiet ?? '/', base).href, [], [], true);
    console.log(`Self-check, ${quiet} with an animation of left: ${said(caught.idle)}`);
    if (judge(caught.idle, budgets.idle).length === 0) failures.push('self-check: an animation of left was not caught, so this gate cannot see a busy page');
  } finally {
    await browser.close();
  }
} catch (problem) {
  failures.push(problem instanceof Error ? (problem.message.split('\n')[0] ?? problem.message) : String(problem));
} finally {
  server.kill('SIGTERM');
}

for (const failure of failures) console.error(`FAIL ${failure}`);
if (failures.length === 0) console.log(`Every page comes to rest, within budget, over ${budgets.idleSeconds} idle seconds: 0 failures.`);
process.exit(failures.length > 0 ? 1 : 0);
