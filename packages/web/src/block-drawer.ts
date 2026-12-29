/**
 * Draws blocks to HTML in a browser, for an editor that saves the HTML with a post (0170). The HTML is, byte for byte, what
 * `renderBlockToHtml` gives in Node: the same code runs on the same document, in a worker of its own. So nothing of the editor's page
 * reaches it, not its width, its styles, its address or its language, and no element is defined on that page.
 */
import type { WebDefinition } from './definition.ts';
import type { BlockOnPage } from './render/draw-block.ts';

export interface BlockDrawerOptions {
  /** The definition to draw from, such as `web/definition.json` or the one the site follows. It has its words, pictures and icons in it. */
  readonly definition: WebDefinition;
  /** Where `web/draw-block-worker.js` of the release is served from. A browser starts it only from the page's own origin. */
  readonly worker: string | URL;
  /** The longest one block may take, in milliseconds. Past it the drawing is ended and the rest are drawn. 10 seconds when left out. */
  readonly wait?: number;
}

/** One block, and the page it is drawn for. */
export type BlockToDraw = BlockOnPage & {
  /** The language the page is written in. The definition's first one when left out. */
  readonly language?: string;
  /** The region the page writes for, such as `NZ`. Give the browser of a reader the same. */
  readonly region?: string;
  /** The address the page will have, such as `/blog/a-post`. The editor's own address is another one, and is never used. */
  readonly pageAddress?: string;
};

export interface DrawnBlock {
  readonly html: string;
  /** `valuesHash` of what it was drawn from. */
  readonly hash: string;
  /** What it was drawn from, by piece of the registry's `index`, each with its hash (0124). A hash is empty where the definition has no index. */
  readonly pieces: Readonly<Record<string, string>>;
  /** The release that drew it. */
  readonly release: string;
}

export interface BlockDrawer {
  /** The HTML of one block. It fails for one that does not fit its card, as while its form is half filled in, and says where. */
  draw(block: BlockToDraw): Promise<DrawnBlock>;
  /** Draws from this definition from now on, such as one that has just been followed. */
  use(definition: WebDefinition): void;
  /** Ends the worker. What was still to be drawn fails. */
  close(): void;
}

/** What the worker is sent: a definition to hold, or a block to draw. */
export type DrawAsk = { readonly definition: WebDefinition } | { readonly id: number; readonly values: BlockToDraw };
export type DrawAnswer = { readonly id: number; readonly drawn: DrawnBlock } | { readonly id: number; readonly error: string };

export function createBlockDrawer({ definition, worker: at, wait = 10_000 }: BlockDrawerOptions): BlockDrawer {
  interface Waiting {
    readonly id: number;
    readonly values: BlockToDraw;
    done(drawn: DrawnBlock): void;
    failed(problem: Error): void;
  }
  let held = definition;
  let worker: Worker | undefined;
  let closed = false;
  let asked = 0;
  /** One is drawn at a time, so each has the whole of its time. The first is the one being drawn. */
  const waiting: Waiting[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = (): void => {
    worker?.terminate();
    worker = undefined;
  };
  /** The first in the line has its answer. */
  const settle = (say: (first: Waiting) => void): void => {
    clearTimeout(timer);
    const first = waiting.shift();
    if (first !== undefined) say(first);
    next();
  };
  /** The drawing is ended with its worker. The next one starts another. */
  const fail = (why: string): void => {
    stop();
    settle(first => first.failed(new Error(why)));
  };
  const start = (): Worker => {
    const made = new Worker(at, { type: 'module', name: 'inregister-draw' });
    made.onmessage = ({ data }: MessageEvent<DrawAnswer>) => {
      if (data.id !== waiting[0]?.id) return;
      settle(first => ('error' in data ? first.failed(new Error(data.error)) : first.done(data.drawn)));
    };
    made.onerror = event => fail(`The block drawer stopped: ${event.message || `its worker could not be read from ${String(at)}`}.`);
    made.postMessage({ definition: held } satisfies DrawAsk);
    return made;
  };
  const next = (): void => {
    const [first] = waiting;
    if (first === undefined) return;
    timer = setTimeout(() => fail(`The block took longer than ${wait} milliseconds to draw.`), wait);
    try {
      (worker ??= start()).postMessage({ id: first.id, values: first.values } satisfies DrawAsk);
    } catch (problem) {
      // A value no message can carry, such as a function, or a worker the page may not start.
      fail(`The block could not be sent to be drawn: ${String(problem)}`);
    }
  };
  return {
    draw: values =>
      new Promise((done, failed) => {
        if (closed) return failed(new Error('The block drawer is closed.'));
        waiting.push({ id: (asked += 1), values, done, failed });
        if (waiting.length === 1) next();
      }),
    use(newer) {
      held = newer;
      worker?.postMessage({ definition: newer } satisfies DrawAsk);
    },
    close() {
      closed = true;
      clearTimeout(timer);
      stop();
      for (const one of waiting.splice(0)) one.failed(new Error('The block drawer is closed.'));
    },
  };
}
