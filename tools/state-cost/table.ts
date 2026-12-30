/**
 * The long table half of the state-cost gate (issue 362): 300 rows and 20 columns of mixed cells. Each change is made to the
 * page the product drew and to a plain DOM copy of it, in turns, and the ratio of the two middle times is held to
 * `budgets.json`. A ratio holds on a slow or busy machine, where milliseconds do not.
 *
 * Both of those pages load the atoms' stylesheet, so a sheet that is slow to match slows both and the ratio hides it (issue
 * 364). So `sort-style` sorts the plain copy with the whole sheet and with the brand settings alone, and holds the ratio of
 * the time the browser spent on styles.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { metric } from '../browser/metrics.ts';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { blocksStylesheet } from '../../packages/release/src/css.ts';
import { productBlocks } from '../../packages/release/src/library.ts';

export interface TableBudget {
  /** The most times plain DOM's middle time the product's may take. For `sort-style`, the most times the brand settings' alone. */
  readonly times: number;
  readonly why: string;
}

type Change = readonly ['early' | 'sorted'] | readonly ['words', string];

interface Step {
  readonly name: string;
  readonly from?: Change;
  readonly change: Change;
  readonly back: Change;
  readonly rows: number;
  /** How many times each page makes the change, where that is not `RUNS`. A quick change needs more: one pause of a few milliseconds is a large part of it. */
  readonly runs?: number;
}

const STEPS: readonly Step[] = [
  { name: 'filter-to-60', change: ['early'], back: ['early'], rows: 60, runs: 31 },
  { name: 'filter-back-to-300', from: ['early'], change: ['early'], back: ['early'], rows: 300 },
  { name: 'sort', change: ['sorted'], back: ['sorted'], rows: 300 },
  { name: 'typed-letter', change: ['words', 'q'], back: ['words', ''], rows: 150, runs: 31 },
];

const RUNS = 15;
const STYLE_STEP = 'sort-style';
const ROOT = resolve(import.meta.dir, '..', '..');
const middle = (times: number[]): number => [...times].sort((a, b) => a - b)[times.length >> 1] ?? 0;

const call = <T>(page: Page, name: string, ...given: unknown[]): Promise<T> =>
  page.evaluate(([method, rest]) => (Reflect.get(Reflect.get(window, 'table'), method as string) as (...more: unknown[]) => unknown)(...(rest as unknown[])), [name, given] as const) as Promise<T>;

/** Gives a function that sorts the page, and says how long the browser spent on styles for it, in milliseconds. */
async function styleWork(page: Page): Promise<() => Promise<number>> {
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const spent = async (): Promise<number> => metric((await session.send('Performance.getMetrics')).metrics, 'RecalcStyleDuration') * 1000;
  return async () => {
    await page.bringToFront();
    const before = await spent();
    await call(page, 'run', 'sorted');
    return (await spent()) - before;
  };
}

/** Runs the long table's steps, and gives what failed and a line for each step. `given` is a stylesheet to measure instead of the one built here. */
export async function tableCost(browser: Browser, budgets: Readonly<Record<string, TableBudget>>, only?: string, given?: string): Promise<{ failures: string[]; lines: string[] }> {
  const steps = STEPS.filter(one => only === undefined || `table-${one.name}`.includes(only));
  const styles = only === undefined || `table-${STYLE_STEP}`.includes(only);
  if (steps.length === 0 && !styles) return { failures: [], lines: [] };
  const out = mkdtempSync(join(tmpdir(), 'ir-table-cost-'));
  const failures: string[] = [];
  const lines: string[] = [];
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'table-entry.ts')], outdir: out, target: 'browser', naming: 'table.js', define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) } });
  if (!built.success) return { failures: built.logs.map(String), lines };
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheet = given ?? await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), [...productBlocks(definition).map(card => `ir-${card.name}`), 'ir-page']);
  // A generate run against a local registry writes its address into the font links, so they are pointed back at these pages.
  const brands = readFileSync(join(ROOT, 'generated', 'web', 'brands.css'), 'utf8').replace(/url\("https?:\/\/[^/"]+\/assets\//g, 'url("/assets/');
  const css = `${brands}\n${sheet}`;
  const server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname: path, search } = new URL(request.url);
      if (path === '/table.js') return new Response(Bun.file(join(out, 'table.js')), { headers: { 'content-type': 'text/javascript' } });
      if (path === '/table.css') return new Response(css, { headers: { 'content-type': 'text/css' } });
      if (path === '/brands.css') return new Response(brands, { headers: { 'content-type': 'text/css' } });
      // The brand's fonts, so both pages lay out with them and nothing is asked for that is not there.
      if (path.startsWith('/assets/')) return new Response(Bun.file(join(ROOT, 'generated', 'web', path)));
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Table cost</title><link rel="stylesheet" href="${search === '?brands' ? '/brands.css' : '/table.css'}"></head><body></body><script type="module" src="/table.js"></script></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  const open = async (search = ''): Promise<Page> => {
    const page = await browser.newPage();
    page.on('pageerror', error => failures.push(`table page error: ${error.message}`));
    page.on('console', message => message.type() === 'error' && failures.push(`table console error: ${message.text()} ${message.location().url}`));
    await page.goto(`http://localhost:${server.port}/${search}`);
    await page.waitForFunction(() => Reflect.get(window, 'ready') === true, undefined, { timeout: 30_000 });
    return page;
  };
  const pages: Page[] = [];
  try {
    const drawn = await open();
    pages.push(drawn);
    const first = await call<number>(drawn, 'drawn');
    const copy = await call<unknown>(drawn, 'snapshot');
    const plain = await open();
    pages.push(plain);
    const made = await call<number>(plain, 'plain', copy);
    for (const page of pages) await page.evaluate(() => document.fonts.ready);
    lines.push(`table: first draw of 300 rows and 20 columns ${Math.round(first)}ms, plain DOM ${Math.round(made)}ms`);

    for (const step of steps) {
      const times: number[][] = [[], []];
      const runs = step.runs ?? RUNS;
      for (let run = 0; run < runs; run += 1) {
        for (const [side, page] of pages.entries()) {
          await page.bringToFront();
          if (step.from !== undefined) await call(page, 'run', ...step.from);
          times[side]?.push(await call<number>(page, 'run', ...step.change));
          const rows = await call<number>(page, 'count');
          if (rows !== step.rows) failures.push(`table ${step.name}: ${side === 0 ? 'drawn' : 'plain'} has ${rows} rows, not ${step.rows}`);
          if (step.from === undefined) await call(page, 'run', ...step.back);
        }
      }
      const [ours, theirs] = times.map(middle) as [number, number];
      const ratio = ours / theirs;
      const budget = budgets[step.name];
      if (budget === undefined) failures.push(`table ${step.name}: no budget in budgets.json`);
      else if (!(ratio <= budget.times)) failures.push(`table ${step.name}: ${ratio.toFixed(2)} times plain DOM, over its ${budget.times}`);
      lines.push(`table ${step.name.padEnd(28)} ${ours.toFixed(1).padStart(6)}ms, plain DOM ${theirs.toFixed(1).padStart(6)}ms, ${ratio.toFixed(2)} times (of ${runs}: ${Math.min(...(times[0] as number[])).toFixed(1)} to ${Math.max(...(times[0] as number[])).toFixed(1)})`);
    }

    if (styles) {
      const bare = await open('?brands');
      pages.push(bare);
      await call<number>(bare, 'plain', copy);
      await bare.evaluate(() => document.fonts.ready);
      const times = [await styleWork(plain), await styleWork(bare)].map(work => ({ work, spent: [] as number[] }));
      // The first turn of each page is not counted: it fills what the browser keeps between sorts.
      for (let run = 0; run <= RUNS; run += 1) {
        for (const side of times) {
          const spent = await side.work();
          if (run > 0) side.spent.push(spent);
        }
      }
      const [withSheet, without] = times.map(side => middle(side.spent)) as [number, number];
      const ratio = withSheet / without;
      const budget = budgets[STYLE_STEP];
      if (budget === undefined) failures.push(`table ${STYLE_STEP}: no budget in budgets.json`);
      else if (!(ratio <= budget.times)) failures.push(`table ${STYLE_STEP}: the atoms' stylesheet makes the style work of a sort ${ratio.toFixed(2)} times what the brand settings alone take, over its ${budget.times}. See scopedSelector in packages/release/src/css.ts, record 0076`);
      lines.push(`table ${STYLE_STEP.padEnd(28)} ${withSheet.toFixed(1).padStart(6)}ms of style work, brand settings alone ${without.toFixed(1).padStart(6)}ms, ${ratio.toFixed(2)} times`);
    }
  } finally {
    for (const page of pages) await page.close();
    await server.stop(true);
    rmSync(out, { recursive: true, force: true });
  }
  return { failures: [...new Set(failures)], lines };
}
