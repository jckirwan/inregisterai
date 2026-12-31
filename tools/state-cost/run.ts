/**
 * `bun run state-cost`: what a change to state costs the page, in a real browser (Chromium), issue 277.
 *
 * It draws one page (`page.ts`) in which each part reads one kind of state, then changes one kind of state at a time through
 * the doorway the product gives it, and watches the page while it does:
 *
 * - a UI-only key set, an API key arriving (pending to a value), a list growing by one (UI-only and API), a composition's own
 *   local value, and `/live` pushes: a definition that changes one word, a definition that changes nothing this page reads, and
 *   the backend saying a call's data changed.
 * - Only the part that reads the key may change: a record anywhere else fails the step, so does an element outside the readers
 *   being replaced, and so does a node taken out and put back (a redraw instead of an update).
 * - Layout shift and long tasks are recorded for each change, and held to `budgets.json`, where every limit has its reason.
 * - First paint, with calls pending and the registry's definition arriving as it loads: nothing visible is drawn twice, and
 *   nothing shown moves.
 * - It makes itself fail first: a page with a deliberately wide update (a listener that redraws its whole page when state
 *   changes) must be caught, or the gate says it cannot see.
 *
 * Then the list page of 0074 (`list.ts`): 350 records, thirteen filters and twenty columns, where one filter change may touch
 * only the rows it says, work out only what changed, and take no longer than its budget.
 *
 * Then the long table of issue 362 (`table.ts`): 300 rows and 20 columns of mixed cells, where filtering, sorting and a typed
 * letter are held to a number of times plain DOM making the same change, and the style work of a sort to a number of times
 * what the brand settings alone take (issue 364).
 *
 * Options: `--wide` runs every step against the wide update, to see what the failures say (it exits 1);
 * `--only <name>` runs the steps with that word in their name; `--json` prints what each step saw;
 * `--css <file>` gives the long table that stylesheet instead, such as an older release's.
 * Exits 1 on any failure.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '../browser/playwright.ts';
import type { Page } from 'playwright';
import { piecesOf } from '../../packages/definition/src/pieces-of.ts';
import { INDEX_KEY, pieceKey } from '../../packages/definition/src/pieces.ts';
import { changedKey } from '../../packages/definition/src/plan.ts';
import { listCost } from './list.ts';
import type { ListBudget, LongBudget } from './list.ts';
import { tableCost } from './table.ts';
import type { TableBudget } from './table.ts';
import { costDefinition, PARTS } from './page.ts';
import { judge } from './report.ts';
import type { Budget, Seen } from './report.ts';

const args = process.argv.slice(2);
const wide = args.includes('--wide');
const json = args.includes('--json');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : undefined;
const css = args.includes('--css') ? readFileSync(args[args.indexOf('--css') + 1] as string, 'utf8') : undefined;
const budgets = JSON.parse(readFileSync(join(import.meta.dir, 'budgets.json'), 'utf8')) as { steps: Record<string, Budget>; firstPaint: Budget; list: Record<string, ListBudget>; long: LongBudget; table: Record<string, TableBudget> };
const listLines: string[] = [];

// 1. A stand-in registry: the /live protocol of the real one, and a way for the runner to push a value.
const ROWS = changedKey('rows.list');
const values = new Map<string, string>([[ROWS, '0']]);
const sockets = new Map<Bun.ServerWebSocket<unknown>, Set<string>>();
let open = false;
let version = 0;
const send = (socket: Bun.ServerWebSocket<unknown>, key: string): void => {
  const value = values.get(key);
  if (value !== undefined && open) socket.send(JSON.stringify({ v: 1, type: 'state', key, version: (version += 1), value }));
};
const push = (key: string, value: string): void => {
  values.set(key, value);
  for (const [socket, keys] of sockets) if (keys.has(key)) send(socket, key);
};
/** Sets a definition as a registry serves it to a site (0124): every piece with its hash, and then the index. */
const pushDefinition = (definition: unknown): void => {
  const pieces = piecesOf(definition as Record<string, unknown>);
  for (const [name, piece] of Object.entries(pieces)) {
    const value = JSON.stringify(piece);
    if (values.get(pieceKey(name)) !== value) push(pieceKey(name), value);
  }
  push(INDEX_KEY, JSON.stringify({ pieces: Object.fromEntries(Object.entries(pieces).map(([name, piece]) => [name, piece.hash])) }));
};
pushDefinition(costDefinition('Title 0'));
/** Until released, the registry says nothing, so first paint can be watched with its definition still to come. */
const release = (): void => {
  open = true;
  for (const [socket, keys] of sockets) for (const key of keys) send(socket, key);
};

const out = mkdtempSync(join(tmpdir(), 'ir-state-cost-'));
const server = Bun.serve({
  port: 0,
  fetch(request, self) {
    const path = new URL(request.url).pathname;
    if (path === '/live') return self.upgrade(request) ? undefined : new Response('upgrade needed', { status: 426 });
    if (path === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
    return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>State cost</title></head><body></body><script type="module" src="/app.js"></script></html>', { headers: { 'content-type': 'text/html' } });
  },
  websocket: {
    message(socket, text) {
      const message = JSON.parse(String(text)) as { type?: string; keys?: string[] };
      const keys = sockets.get(socket) ?? new Set<string>();
      sockets.set(socket, keys);
      for (const key of message.keys ?? []) {
        if (message.type === 'subscribe') {
          keys.add(key);
          send(socket, key);
        } else keys.delete(key);
      }
    },
    close(socket) {
      sockets.delete(socket);
    },
  },
});

const built = await Bun.build({
  entrypoints: [join(import.meta.dir, 'entry.ts')],
  outdir: out,
  target: 'browser',
  naming: 'app.js',
  // The site reads its registry as process.env['INREGISTER_URL'], so the whole object is given.
  define: { 'process.env': JSON.stringify({ NODE_ENV: 'development', INREGISTER_URL: `http://localhost:${server.port}` }) },
});
if (!built.success) {
  for (const log of built.logs) console.error(String(log));
  process.exit(1);
}

/** Calls a method of `window.cost` (entry.ts) in the page. */
function call<T>(page: Page, name: string, ...given: unknown[]): Promise<T> {
  return page.evaluate(([method, rest]) => (Reflect.get(Reflect.get(window, 'cost'), method as string) as (...more: unknown[]) => unknown)(...(rest as unknown[])), [name, given] as const) as Promise<T>;
}

// 2. The steps. Each says which parts read the key, and how to change it.
interface Step {
  readonly name: string;
  /** The parts that read the key: the only ones that may change. */
  readonly readers: readonly string[];
  /** Gives the page its data from the queries it listens to, as an adapter does. */
  readonly driven?: boolean;
  /** The page's own attributes that may change (the mark of calls on their way). */
  readonly marks?: readonly string[];
  /** Puts the page in the state the change starts from. */
  readonly before?: (page: Page) => Promise<void>;
  /** The change. */
  readonly change: (page: Page) => Promise<unknown>;
}

const answered = async (page: Page): Promise<void> => {
  await call(page, 'answer', 'price.get', { label: 'Price 10' });
  await call(page, 'answer', 'rows.list', [{ id: 'r1' }]);
};
let titles = 0;
/** The title of the definition the registry holds now: a page made afterwards starts from it. */
let title = 'Title 0';
const STEPS: readonly Step[] = [
  { name: 'ui-key', readers: ['ui'], before: answered, change: page => call(page, 'run', 'cost.pick', { tab: 'two' }) },
  {
    name: 'ui-key-large-page',
    readers: ['ui'],
    before: async page => {
      await call(page, 'answer', 'price.get', { label: 'Price 10' });
      await call(page, 'answer', 'rows.list', Array.from({ length: 500 }, (_, index) => ({ id: `r${index}` })));
    },
    change: page => call(page, 'run', 'cost.pick', { tab: 'two' }),
  },
  { name: 'ui-key-same-value', readers: [], before: async page => { await answered(page); await call(page, 'run', 'cost.pick', { tab: 'two' }); }, change: page => call(page, 'run', 'cost.pick', { tab: 'two' }) },
  { name: 'ui-key-nobody-reads', readers: [], before: answered, change: page => call(page, 'run', 'cost.note', { note: 'a note' }) },
  { name: 'api-key-arrives', readers: ['price'], marks: ['data-ir-waiting'], change: page => call(page, 'answer', 'price.get', { label: 'Price 10' }) },
  { name: 'api-list-arrives', readers: ['rows'], marks: ['data-ir-waiting'], change: page => call(page, 'answer', 'rows.list', [{ id: 'r1' }, { id: 'r2' }]) },
  { name: 'ui-list-grows', readers: ['pick'], before: answered, change: page => call(page, 'run', 'cost.addPick', { picks: [{ id: 'p1' }, { id: 'p2' }] }) },
  { name: 'composition-local', readers: ['tabs'], before: answered, change: page => call(page, 'pressTab', 1) },
  {
    name: 'live-definition-word',
    readers: ['word'],
    before: answered,
    change: async page => {
      title = `Title ${(titles += 1)}`;
      pushDefinition(costDefinition(title));
      await call(page, 'settle');
    },
  },
  {
    name: 'live-definition-unrelated',
    readers: [],
    before: answered,
    change: async page => {
      pushDefinition(costDefinition(title, `Other ${(titles += 1)}`));
      await call(page, 'settle');
    },
  },
  {
    name: 'live-key-list-grows',
    readers: ['rows'],
    driven: true,
    before: answered,
    change: async page => {
      push(ROWS, String(Number(values.get(ROWS)) + 1));
      await call(page, 'settle');
      await call(page, 'answer', 'rows.list', [{ id: 'r1' }, { id: 'r2' }]);
    },
  },
];

const failures: string[] = [];
const seenBy: Record<string, Seen> = {};

async function runStep(page: Page, step: Step, wideUpdate: boolean): Promise<string[]> {
  await call(page, 'create', title, step.driven === true);
  await call(page, 'attach');
  await step.before?.(page);
  if (wideUpdate) await call(page, 'makeWide');
  await call(page, 'arm', step.readers, step.marks ?? []);
  await step.change(page);
  const seen = await call<Seen>(page, 'report');
  seenBy[wideUpdate ? `${step.name} (wide)` : step.name] = seen;
  return judge(seen, budgets.steps[step.name] ?? {}, step.readers);
}

/** First paint: calls pending, the registry's definition arriving as the page loads, then the calls answering. */
async function firstPaint(page: Page): Promise<string[]> {
  await call(page, 'create', title);
  // Everything is new on first paint, so every part may change; what is judged is what is taken out and what moves.
  await call(page, 'arm', [...PARTS], ['data-ir-waiting', 'lang', 'dir', 'data-ir-page', 'class', 'aria-busy'], true);
  await call(page, 'attach');
  await call(page, 'rememberFirst');
  release();
  await call(page, 'settle');
  await call(page, 'answer', 'price.get', { label: 'Price 10' });
  await call(page, 'answer', 'rows.list', [{ id: 'r1' }]);
  const moved = await call<string[]>(page, 'moved', ['price', 'rows']);
  const seen = await call<Seen>(page, 'report');
  const whole = { ...seen, moved };
  seenBy['first-paint'] = whole;
  return judge(whole, budgets.firstPaint, [...PARTS]);
}

const browser = await chromium.launch();
try {
  // The long table (issue 362) goes first: the page below holds calls that time out if it is left open while this runs.
  if (!wide && (only === undefined || only.startsWith('table'))) {
    const table = await tableCost(browser, budgets.table, only, css);
    failures.push(...table.failures);
    listLines.push(...table.lines);
  }

  const page = await browser.newPage();
  page.on('pageerror', error => failures.push(`page error: ${error.message}`));
  page.on('console', message => message.type() === 'error' && failures.push(`console error: ${message.text()}`));
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true, undefined, { timeout: 30_000 });

  const wanted = (name: string): boolean => only === undefined || name.includes(only);
  if (wanted('first-paint') && !wide) for (const line of await firstPaint(page)) failures.push(`first-paint: ${line}`);
  release();
  await call(page, 'settle');
  for (const step of STEPS.filter(item => wanted(item.name))) {
    for (const line of await runStep(page, step, wide)) failures.push(`${step.name}${wide ? ' (wide)' : ''}: ${line}`);
  }

  if (!wide && (only === undefined || STEPS.every(step => !step.name.includes(only)) || only.startsWith('list'))) {
    const list = await listCost(browser, budgets.list, only, budgets.long);
    failures.push(...list.failures);
    listLines.push(...list.lines);
  }

  // The gate must see a wide update: a page that redraws itself from the top when state changes is caught, or it is blind.
  if (!wide && only === undefined) {
    const caught = await runStep(page, STEPS[0] as Step, true);
    console.log(`Self-check, a listener that redraws the whole page on every state change: ${caught.length} things caught${caught.length > 0 ? `, first: ${caught[0]}` : ''}`);
    if (caught.length === 0) failures.push('self-check: a deliberately wide update was not caught, so this gate cannot see a redraw');
  }
} finally {
  await browser.close();
  await server.stop(true);
  rmSync(out, { recursive: true, force: true });
}

for (const line of listLines) console.log(line);
if (json) console.log(JSON.stringify(seenBy, null, 2));
else {
  for (const [name, seen] of Object.entries(seenBy)) {
    console.log(`${name.padEnd(30)} records ${String(seen.records).padStart(3)}  added ${String(seen.added).padStart(2)}  removed ${String(seen.removed).padStart(2)}  parts ${seen.touched.join(',') || '-'}  layout shift ${Number(seen.layoutShift.toFixed(4))}  long tasks ${seen.longTasks} (${Math.round(seen.longTaskMs)} ms)  change ${Math.round(seen.changeMs ?? 0)} ms`);
  }
}
if (failures.length > 0) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exit(1);
}
console.log('State changes cost only the parts that read them, within budget, in a real browser: 0 failures.');
