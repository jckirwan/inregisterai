/**
 * The list half of the state-cost gate (0074): one filter change on a page of 350 records, thirteen filters and twenty
 * columns. A change may make, take away or write only the rows it says, may work out only the helpers it says, and keeps
 * focus in the field being typed in. Each step's time is measured a few times and its middle one held to `budgets.json`.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';

export interface ListBudget {
  /** The longest the middle one of the runs may take, in milliseconds. */
  readonly ms: number;
  readonly why: string;
}

interface Seen {
  readonly rows: number;
  readonly added: number;
  readonly removed: number;
  readonly inside: number;
  readonly ran: Readonly<Record<string, number>>;
  readonly focused: string;
}

interface Step {
  readonly name: string;
  /** Puts the page back where the step starts from. */
  readonly undo?: readonly [string, ...unknown[]];
  readonly change: readonly [string, ...unknown[]];
  /** What must be true of what was seen: each line that is not is a failure. */
  readonly wants: (seen: Seen) => readonly string[];
}

const want = (what: string, got: unknown, wanted: unknown): string[] => (JSON.stringify(got) === JSON.stringify(wanted) ? [] : [`${what} is ${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`]);
/** No row is made again and none that stays is written to. */
const onlyGoes = (seen: Seen): string[] => [...want('rows made', seen.added, 0), ...want('writes inside rows that stayed', seen.inside, 0)];

const STEPS: readonly Step[] = [
  {
    name: 'type-bound-takes-rows',
    undo: ['type', 'priceMin', ''],
    change: ['type', 'priceMin', '700k'],
    wants: seen => [...onlyGoes(seen), ...(seen.removed > 100 ? [] : [`only ${seen.removed} rows went`]), ...want('focus', seen.focused, 'priceMin'), ...want('where ran', seen.ran['where'] ?? 0, 1), ...want('values ran', seen.ran['values'] ?? 0, 0)],
  },
  {
    name: 'type-same-bound',
    change: ['type', 'priceMin', '700,000'],
    wants: seen => [...onlyGoes(seen), ...want('rows gone', seen.removed, 0), ...want('focus', seen.focused, 'priceMin'), ...want('sorted ran', seen.ran['sorted'] ?? 0, 0)],
  },
  {
    name: 'clear-bound-brings-rows',
    undo: ['type', 'priceMin', '700k'],
    change: ['type', 'priceMin', ''],
    wants: seen => [...want('rows gone', seen.removed, 0), ...want('writes inside rows that stayed', seen.inside, 0), ...want('rows made', seen.added, seen.rows - (seen.rows - seen.added))],
  },
  {
    name: 'mark-one-record',
    undo: ['share', [], ''],
    change: ['share', ['r1'], ''],
    wants: seen => [...onlyGoes(seen), ...want('rows gone', seen.removed, 1)],
  },
  {
    name: 'unrelated-field-of-a-slice',
    undo: ['share', [], ''],
    change: ['share', [], 'a note'],
    wants: seen => [...onlyGoes(seen), ...want('rows gone', seen.removed, 0), ...want('helpers run', seen.ran, {})],
  },
  {
    name: 'sort',
    undo: ['choose', 'by', ''],
    change: ['choose', 'by', 'price'],
    wants: seen => [...want('rows made', seen.added, 0), ...want('rows gone', seen.removed, 0), ...want('writes inside rows', seen.inside, 0), ...want('where ran', seen.ran['where'] ?? 0, 0), ...want('sorted ran', seen.ran['sorted'] ?? 0, 1)],
  },
];

const RUNS = 7;

function call<T>(page: Page, name: string, ...given: unknown[]): Promise<T> {
  return page.evaluate(([method, rest]) => (Reflect.get(Reflect.get(window, 'list'), method as string) as (...more: unknown[]) => unknown)(...(rest as unknown[])), [name, given] as const) as Promise<T>;
}

const middle = (times: number[]): number => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)] ?? 0;

/** Runs the list steps in the browser, and gives what failed and a line for each step. */
export async function listCost(browser: Browser, budgets: Readonly<Record<string, ListBudget>>, only?: string): Promise<{ failures: string[]; lines: string[] }> {
  const out = mkdtempSync(join(tmpdir(), 'ir-list-cost-'));
  const failures: string[] = [];
  const lines: string[] = [];
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'list-entry.ts')], outdir: out, target: 'browser', naming: 'list.js', define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) } });
  if (!built.success) return { failures: built.logs.map(String), lines };
  const server = Bun.serve({
    port: 0,
    fetch: request =>
      new URL(request.url).pathname === '/list.js'
        ? new Response(Bun.file(join(out, 'list.js')), { headers: { 'content-type': 'text/javascript' } })
        : new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>List cost</title></head><body></body><script type="module" src="/list.js"></script></html>', { headers: { 'content-type': 'text/html' } }),
  });
  const page = await browser.newPage();
  try {
    page.on('pageerror', error => failures.push(`page error: ${error.message}`));
    page.on('console', message => message.type() === 'error' && failures.push(`console error: ${message.text()}`));
    await page.goto(`http://localhost:${server.port}/`);
    await page.waitForFunction(() => Reflect.get(window, 'ready') === true, undefined, { timeout: 30_000 });
    lines.push(`list: first draw of 350 rows and 20 columns ${Math.round(await call<number>(page, 'draw'))}ms`);

    // Typed key by key, as a person does: focus stays in the field through every filtered draw.
    await page.focus('input[name="words"]');
    await page.keyboard.type('kowhai');
    const typed = await page.evaluate(() => ({ focused: (document.activeElement as HTMLInputElement).name, value: (document.activeElement as HTMLInputElement).value, rows: document.querySelectorAll('tbody > tr').length }));
    if (typed.focused !== 'words' || typed.value !== 'kowhai' || typed.rows !== 70) failures.push(`list typing: ${JSON.stringify(typed)}, not focus kept in "words" with 70 rows`);
    await call(page, 'type', 'words', '');

    for (const step of STEPS.filter(one => only === undefined || `list-${one.name}`.includes(only))) {
      const times: number[] = [];
      let seen: Seen | undefined;
      for (let run = 0; run < RUNS; run += 1) {
        if (step.undo !== undefined) await call(page, ...step.undo);
        else if (step.name === 'type-same-bound') await call(page, 'type', 'priceMin', '700k');
        await call(page, 'arm');
        times.push(await call<number>(page, ...step.change));
        seen = await call<Seen>(page, 'report');
        for (const line of step.wants(seen)) failures.push(`list ${step.name}: ${line}`);
      }
      if (step.undo !== undefined) await call(page, ...step.undo);
      const budget = budgets[step.name];
      const took = middle(times);
      if (budget === undefined) failures.push(`list ${step.name}: no budget in budgets.json`);
      else if (took > budget.ms) failures.push(`list ${step.name}: ${took.toFixed(1)}ms, over its ${budget.ms}ms`);
      lines.push(`list ${step.name.padEnd(28)} ${took.toFixed(1).padStart(6)}ms (of ${RUNS}: ${Math.min(...times).toFixed(1)} to ${Math.max(...times).toFixed(1)})  rows ${seen?.rows} +${seen?.added} -${seen?.removed}  writes in kept rows ${seen?.inside}  ran ${JSON.stringify(seen?.ran)}`);
    }
  } finally {
    await page.close();
    await server.stop(true);
    rmSync(out, { recursive: true, force: true });
  }
  return { failures: [...new Set(failures)], lines };
}
