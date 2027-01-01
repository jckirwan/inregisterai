/**
 * `bun run wake-cost`: what waking a page a server drew costs a slow phone, in a real browser (Chromium), issue 422.
 *
 * It draws a page of about 2,800 elements on the server (`page.ts`), serves it with its first styles, wakes it as a site does
 * (`entry.ts`) with the processor slowed four times and a slow connection, and splits the work into its parts. It says too
 * when the largest paint came, and what it was.
 *
 * It wakes the page both ways a site can: as an `ir-page`, and with `drawPage`, as a site with a framework of its own does. Then
 * it loads two pages of the built demo site (`site.ts`), a real site, and times their tasks: the landing page, and the atoms page,
 * which has every atom (issue 445). Each has its budgets (issue 441).
 *
 * A load in which the wake was not seen, or any other thing a figure is read from, is not a measure: it is made again, and the run
 * fails when that does not help (`measure.ts`, issue 547).
 *
 * Options: `--only <ir-page|drawPage|site|atoms|atoms-more>` measures one of them; `--built` takes the demo site as it was last built; `--runs <n>`; `--tasks` lists the last run's tasks over 20 ms; `--profile` prints the functions the wake spends its time in; `--no-entrance`, `--no-fonts` and
 * `--no-wake` each take one thing away, to see what the largest paint waits for, and with no wake only the paints are said and no budget is held; `--late` wakes the page after the stylesheets
 * have been applied; `--whole` links the whole stylesheets.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { BrowserContext } from 'playwright';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, pixel } from '../browser/playwright.ts';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { brandStylesheet } from '../../packages/generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../packages/release/src/css.ts';
import { firstStyles } from '../../packages/web/src/server/first-styles.ts';
import { PAGE } from './page.ts';
import { measured, traced, written } from './measure.ts';
import type { Load, Spent, TraceEvent } from './measure.ts';
import { siteRuns } from './site.ts';
import { apart, MOVED, slowedLike, workTakes } from '../browser/speed.ts';

const args = process.argv.slice(2);
const has = (name: string): boolean => args.includes(`--${name}`);
const RUNS = has('runs') ? Number(args[args.indexOf('--runs') + 1]) : 5;
const WAYS = ['ir-page', 'drawPage', 'site', 'atoms', 'atoms-more'] as const;
/** The demo site's pages, by the way that measures each. */
const ROUTES = { site: '/', atoms: '/atoms', 'atoms-more': '/atoms-more' } as const;
const only = has('only') ? args[args.indexOf('--only') + 1] : undefined;
if (only !== undefined && !(WAYS as readonly string[]).includes(only)) throw new Error(`--only takes ${WAYS.join(', ')}, not "${only}".`);
const wanted = WAYS.filter(way => only === undefined || way === only);
const TITLES = { 'ir-page': 'A page woken by `ir-page`', drawPage: 'The same page, woken with `drawPage`', site: "The built demo site's landing page", atoms: "The built demo site's atoms page", 'atoms-more': "The built demo site's page of more atom settings" } as const;
const ROOT = resolve(import.meta.dir, '..', '..');
const out = mkdtempSync(join(tmpdir(), 'ir-wake-cost-'));

const drawn = Bun.spawnSync(['bun', join(import.meta.dir, 'server-draw.ts'), join(out, 'page.html'), join(out, 'definition.json')], { stdout: 'inherit', stderr: 'inherit' });
if (drawn.exitCode !== 0) process.exit(1);
let html = readFileSync(join(out, 'page.html'), 'utf8');
if (has('no-entrance')) html = html.replaceAll(/ data-ir-enter="\w+"/g, '');

const definition = loadDefinition(join(ROOT, 'definition'));
const sheets = [
  { href: '/atoms.css', css: await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder))) },
  { href: '/brands.css', css: brandStylesheet(definition) },
];
const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'entry.ts')], outdir: out, target: 'browser', naming: 'app.js', minify: !has('profile'), define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) } });
if (!built.success) {
  for (const log of built.logs) console.error(String(log));
  process.exit(1);
}
const head = has('whole') ? sheets.map(one => `<link rel="stylesheet" href="${one.href}">`).join('') : firstStyles({ html, sheets, brand: 'a' }).tags;
/** The page as each way finds it: in an `ir-page`, or in the element the server drew. */
const documentFor = (body: string): string => `<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Wake cost</title>${head}</head><body style="margin:0">${body}${has('no-wake') ? '' : '<script type="module" src="/app.js"></script>'}</body></html>`;
const files: Record<string, readonly [string, string]> = {
  '/ir-page': [documentFor(html.replace(/^<div /, `<ir-page page="${PAGE}" `).replace(/<\/div>$/, '</ir-page>')), 'text/html'],
  '/drawPage': [documentFor(html), 'text/html'],
  '/atoms.css': [sheets[0]?.css ?? '', 'text/css'],
  '/brands.css': [sheets[1]?.css ?? '', 'text/css'],
  '/app.js': [readFileSync(join(out, 'app.js'), 'utf8'), 'text/javascript'],
  '/definition.json': [readFileSync(join(out, 'definition.json'), 'utf8'), 'application/json'],
};
const server = Bun.serve({
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname;
    const file = files[path];
    if (file !== undefined) return new Response(gzipSync(file[0]), { headers: { 'content-type': file[1], 'content-encoding': 'gzip' } });
    if (path.startsWith('/assets/files/') && !has('no-fonts')) return new Response(Bun.file(join(ROOT, 'generated', 'web', path)));
    return new Response('', { status: 404 });
  },
});

interface Run { readonly [name: string]: number }

const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1] ?? NaN;
// Four times slower on the machine the budgets were set on, and as slow as that here.
const took = await workTakes();
const slower = slowedLike(4, took);
const browser = await chromium.launch();
const seenRuns = new Map<string, Run[]>();
let largest = '';
let shown = 0;
const inside = new Map<string, number>();
try {
  const load = async (way: string, last: boolean): Promise<Load<Run>> => {
    const context = await browser.newContext({ ...pixel });
    try {
      return await loadIn(context, way, last);
    } finally {
      await context.close();
    }
  };
  const loadIn = async (context: BrowserContext, way: string, last: boolean): Promise<Load<Run>> => {
    const page = await context.newPage();
    page.on('pageerror', error => console.error(`page error: ${error.message}`));
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: slower });
    await session.send('Network.enable');
    await session.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await page.addInitScript(() => {
      const seen: unknown[] = [];
      Reflect.set(window, 'paints', seen);
      new PerformanceObserver(list => {
        for (const entry of list.getEntries() as (PerformanceEntry & { element?: Element; size: number })[]) seen.push({ at: entry.startTime, what: entry.element?.localName, words: entry.element?.textContent?.slice(0, 40), size: entry.size });
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    const events: TraceEvent[] = [];
    session.on('Tracing.dataCollected', ({ value }) => events.push(...(value as unknown as TraceEvent[])));
    await session.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'blink.user_timing', 'toplevel', 'disabled-by-default-devtools.timeline'] } });
    if (has('profile')) {
      await session.send('Profiler.enable');
      await session.send('Profiler.setSamplingInterval', { interval: 200 });
      await session.send('Profiler.start');
    }
    await page.goto(`http://localhost:${server.port}/${way}${has('late') ? '?late' : ''}`);
    await page.waitForTimeout(4500);
    const profile = has('profile') ? (await session.send('Profiler.stop')).profile : undefined;
    const ended = new Promise<{ dataLossOccurred: boolean }>(done => session.once('Tracing.tracingComplete', done));
    await session.send('Tracing.end');
    const { dataLossOccurred } = await ended;
    const seen = await page.evaluate(() => ({
      spent: Reflect.get(window, 'spent') as Spent | undefined,
      paints: Reflect.get(window, 'paints') as { at: number; what?: string; words?: string; size: number }[],
      first: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      count: document.querySelectorAll('[data-ir-page] *').length,
    }));
    shown = seen.count;
    largest = seen.paints.map(one => `${Math.round(one.at)} ms ${one.what} "${one.words}" (${one.size})`).join(', then ');
    const paint = seen.paints.at(-1)?.at;
    if (seen.first === undefined || paint === undefined) return { missing: 'the page said no paint' };
    const paints = { 'first paint': seen.first, 'largest paint': paint };
    // Nothing woke it, so there is no more to say.
    if (has('no-wake')) return { seen: paints };
    const trace = traced(events, dataLossOccurred);
    if ('missing' in trace) return trace;
    const said = written(seen.spent, way === 'ir-page');
    if ('missing' in said) return said;
    const { wake, main, tasks, total, before } = trace.seen;
    if (profile !== undefined) {
      const nodes = new Map(profile.nodes.map(node => [node.id, node]));
      const parent = new Map(profile.nodes.flatMap(node => (node.children ?? []).map(child => [child, node.id] as const)));
      (profile.samples ?? []).forEach((id, index) => {
        const names = new Set<string>();
        for (let at: number | undefined = id; at !== undefined; at = parent.get(at)) names.add(nodes.get(at)?.callFrame.functionName || '(anonymous)');
        for (const name of names) inside.set(name, (inside.get(name) ?? 0) + (profile.timeDeltas?.[index] ?? 0) / 1000 / RUNS);
      });
    }
    if (has('tasks') && last) {
      const named = (names: readonly string[], from: number, to: number): string => main.filter(event => names.includes(event.name) && event.ts >= from && event.ts < to).reduce((sum, event) => sum + (event.dur ?? 0) / 1000, 0).toFixed(0);
      for (const { from, ms } of tasks.filter(task => task.ms > 20)) console.log(`task at ${((from - wake) / 1000).toFixed(0)} ms from the wake: ${ms.toFixed(0)} ms, of it script ${named(['FunctionCall', 'EvaluateScript', 'RunMicrotasks'], from, from + ms * 1000)}, style ${named(['UpdateLayoutTree'], from, from + ms * 1000)}, layout ${named(['Layout'], from, from + ms * 1000)}, before paint ${named(['PrePaint', 'Paint', 'Layerize', 'Commit'], from, from + ms * 1000)}`);
    }
    const { define, layer, draw, live, records, asked } = said.seen;
    return { seen: {
      ...paints,
      'the contract layer and its answers': layer,
      'the atoms defined and woken': define,
      // Only `ir-page` draws inside the layer's `whileDrawing`, which is what says how long it took.
      ...(way === 'ir-page' ? { 'the first draw over what is there': draw } : {}),
      // Its answers were primed, then marked old once: one request each. Only `ir-page` follows its calls here.
      ...(way === 'ir-page' ? { 'the most times one call was asked': asked } : {}),
      'live, after the wake began': live,
      'style and layout before the wake': before(['UpdateLayoutTree', 'Layout']),
      'style, from the wake on': total(['UpdateLayoutTree']),
      'layout, from the wake on': total(['Layout']),
      'longest task from the wake on': Math.max(...tasks.map(task => task.ms)),
      'blocking from the wake on': tasks.reduce((sum, task) => sum + Math.max(0, task.ms - 50), 0),
      'tasks over 50 ms from the wake on': tasks.filter(task => task.ms > 50).length,
      'changes to the page after the same answers came again': records,
    } };
  };
  for (const way of wanted.filter(one => !(one in ROUTES))) {
    const runs: Run[] = [];
    for (let run = 0; run < RUNS; run += 1) runs.push(await measured(`the page at /${way}`, () => load(way, run === RUNS - 1)));
    seenRuns.set(way, runs);
  }
} finally {
  await browser.close();
  await server.stop(true);
  rmSync(out, { recursive: true, force: true });
}

// The site is built once, for the first of its pages.
let siteBuilt = has('built');
for (const [way, route] of Object.entries(ROUTES)) {
  if (!(wanted as readonly string[]).includes(way)) continue;
  seenRuns.set(way, await siteRuns(route, RUNS, siteBuilt, slower));
  siteBuilt = true;
}

// Read again once the pages are measured: if the machine's speed moved meanwhile, the figures were not all taken alike.
const tookAfter = await workTakes();
// The middle of the runs is held to a budget, so the cost that issues 422 and 441 took out cannot come back unseen.
const budgets = JSON.parse(readFileSync(join(import.meta.dir, 'budgets.json'), 'utf8')) as Record<(typeof WAYS)[number], Record<string, [number, string]>>;
let over = 0;
console.log(`Processor slowed ${slower} times: a fixed piece of work takes ${took.toFixed(1)} ms here, and this is as slow as 4 times on the machine the budgets were set on. 1.6 Mbps and 150 ms. The middle of ${RUNS} runs, with the least and the most${shown === 0 ? '' : `. The page has ${shown} elements`}.`);
for (const way of wanted) {
  const runs = seenRuns.get(way) ?? [];
  console.log(`\n${TITLES[way]}:`);
  for (const name of Object.keys(runs[0] ?? {})) {
    const values = runs.flatMap(run => run[name] ?? []);
    console.log(`${name.padEnd(54)} ${middle(values).toFixed(0).padStart(5)}  (${Math.min(...values).toFixed(0)} to ${Math.max(...values).toFixed(0)})`);
  }
  for (const [name, [most, why]] of Object.entries(has('no-wake') && !(way in ROUTES) ? {} : budgets[way])) {
    const values = runs.map(run => run[name]);
    if (values.length === 0 || values.some(value => value === undefined)) throw new Error(`budgets.json names "${name}" for ${way}, which this tool does not measure.`);
    const seen = middle(values as number[]);
    // Written so that no number at all is over budget too.
    if (seen <= most) continue;
    over += 1;
    console.log(`FAIL ${way}, ${name}: ${seen.toFixed(0)} is over its budget of ${most}. ${why}`);
  }
}
if (largest !== '') console.log(`\nlargest paint, last run: ${largest}`);
if (apart(took, tookAfter) > MOVED) console.log(`\nThe machine's speed moved while this ran: the fixed work took ${took.toFixed(1)} ms before and ${tookAfter.toFixed(1)} ms after. Something else was using it. Run this again on a machine left alone before believing a figure near its budget.`);
console.log(has('no-wake') ? 'The page was not woken, so its wake is held to no budget.' : over === 0 ? 'Waking a page a server drew is within budget.' : `${over} over budget.`);
if (has('profile')) for (const [name, ms] of [...inside].sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log(`${ms.toFixed(1).padStart(8)} ms  ${name}`);
if (over > 0) process.exit(1);
