/**
 * The page the state-cost gate loads in a real browser (issue 277). It draws the cost page from a contract layer, follows a
 * registry over `/live` as the site does (the site's own `apps/react-demo/src/live.ts`), and gives the runner the means to
 * change one kind of state at a time and to watch what that does to the page (`observe.ts`).
 *
 * The runner calls `window.cost`. The page's calls answer when the runner says so, not after a time.
 */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { createContractLayer } from '../../packages/web/src/contract/layer.ts';
import type { ContractLayer } from '../../packages/web/src/contract/layer.ts';
import { definePage } from '../../packages/web/src/render/page-element.ts';
import { drawPage } from '../../packages/web/src/render/render-page.ts';
import { followKey, liveDefinition, onLiveDefinition } from '../../apps/react-demo/src/live.ts';
import { costDefinition, PAGE } from './page.ts';
import { boxes, watch } from './observe.ts';
import type { Watch } from './observe.ts';
import type { Seen } from './report.ts';

defineBlocks();
definePage();

/** A call that waits for the runner to answer it. */
const waiting = new Map<string, ((value: unknown) => void)[]>();
const client = {
  call: (name: string): Promise<unknown> =>
    new Promise(resolve => {
      waiting.set(name, [...(waiting.get(name) ?? []), resolve]);
    }),
};

interface Mounted {
  readonly host: HTMLElement & { definition: unknown; contract: unknown; data: unknown };
  readonly layer: ContractLayer;
}
let mounted: Mounted | undefined;
let watching: Watch | undefined;
let first: Record<string, string> = {};
/** How long the last action took to run and reach the page, in milliseconds. */
let changeMs: number | undefined;
let onDefinition: (() => void) | undefined;

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 80));
const held = (): Mounted => {
  if (mounted === undefined) throw new Error('No page is shown.');
  return mounted;
};

onLiveDefinition(() => onDefinition?.());

Reflect.set(window, 'cost', {
  /** Makes the page and its layer, not yet on the document. The page's calls stay pending until `answer`. */
  create(title = 'Title 0', driven = false): void {
    mounted?.layer.close();
    waiting.clear();
    const next = costDefinition(title) as { contract: { state: never; actions: never; calls: never } };
    const layer = createContractLayer({ client: client as never, state: next.contract.state, actions: next.contract.actions, calls: next.contract.calls, keepAs: 'state-cost', follow: followKey });
    const host = document.createElement('ir-page') as Mounted['host'];
    host.definition = next;
    host.contract = layer;
    host.setAttribute('page', PAGE.name);
    mounted = { host, layer };
    // Driven, the page is given its data as an adapter gives it: from the queries it listens to, which the backend's signals refetch.
    if (driven) {
      const price = layer.query('price.get');
      const rows = layer.query('rows.list');
      host.data = { price: { label: 'Price 10' }, rows: [{ id: 'r1' }] };
      const give = (): void => {
        const [now, list] = [price.get(), rows.get()];
        if (now.status === 'ready' && list.status === 'ready') host.data = { price: now.value, rows: list.value };
      };
      price.subscribe(give);
      rows.subscribe(give);
    }
    onDefinition = () => {
      host.definition = liveDefinition();
    };
  },
  /** Puts the page on the document, and lets it draw. */
  async attach(): Promise<void> {
    document.body.replaceChildren(held().host);
    await settle();
  },
  /** Starts watching what changes in the page. `readers` are the parts that may change; `hostMarks` the page's own attributes that may. */
  arm(readers: string[], hostMarks: string[], firstPaint = false): void {
    // What an action before this took is not what the change takes.
    changeMs = undefined;
    watching = watch(held().host, readers, hostMarks, firstPaint);
  },
  /** Stops watching, and says what was seen. */
  async report(): Promise<Seen> {
    const seen = await (watching?.end() ?? Promise.reject(new Error('Nothing was armed.')));
    watching = undefined;
    const taken = changeMs;
    return taken === undefined ? seen : { ...seen, changeMs: taken };
  },
  /** The box of every part now. */
  boxes: (): Record<string, string> => boxes(held().host),
  /** Remembers the box of every part, as first shown. */
  rememberFirst(): void {
    first = boxes(held().host);
  },
  /** Parts that are somewhere else, or another size, than when first shown. Parts still waiting for a call may grow, not move. */
  moved(growing: string[]): string[] {
    const now = boxes(held().host);
    return Object.keys(first).filter(name => {
      const [left, top, width, height] = (first[name] ?? '').split(',');
      const [nowLeft, nowTop, nowWidth, nowHeight] = (now[name] ?? '').split(',');
      // A part waiting for a call may grow, and so move what is below it; it may not move sideways or change its width.
      const same = left === nowLeft && width === nowWidth && (growing.includes(name) || (top === nowTop && height === nowHeight));
      return !same;
    });
  },
  /** Answers the oldest waiting ask of a call. */
  async answer(name: string, value: unknown): Promise<void> {
    waiting.get(name)?.shift()?.(value);
    await settle();
  },
  waiting: (name: string): number => waiting.get(name)?.length ?? 0,
  /** Runs an action by its name, through the contract layer: the one doorway. */
  async run(action: string, args: Record<string, unknown>): Promise<string> {
    const started = performance.now();
    const outcome = await held().layer.run({ action, args });
    changeMs = performance.now() - started;
    await settle();
    return outcome.status;
  },
  /** Presses the nth tab of the composed tabs, as a person's click does. */
  async pressTab(index: number): Promise<void> {
    held().host.querySelectorAll<HTMLElement>('[role=tablist] button')[index]?.click();
    await settle();
  },
  /** What the page says now, as the text of its parts. */
  text: (): string[] => [...(held().host.firstElementChild?.children ?? [])].map(part => (part.textContent ?? '').replace(/\s+/g, ' ').trim()),
  /** The wide update the gate must catch: whenever shared state changes, the page is torn down and drawn again from the top. */
  makeWide(): void {
    const now = held();
    now.layer.state.subscribe(() => {
      now.host.replaceChildren();
      drawPage(now.host, { page: PAGE.name, definition: now.host.definition as never, state: now.layer.state.get() });
    });
  },
  settle,
});
Reflect.set(window, 'ready', true);
