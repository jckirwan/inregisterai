/**
 * Live calls whose stream the site's gateway holds (0159). The page never has the token: it asks its own gateway for the
 * stream by the call's name, with its cookie, and is sent what the backend says. The gateway ends a stream when its session
 * ends, and the layer ends it when the visitor leaves, whichever comes first.
 */
import type { LiveCall, LiveSink } from './live.ts';

export interface GatewayStreamOptions {
  /** As the client's `gatewayCredentials`. `include` for a gateway on another origin. Default `same-origin`. */
  readonly credentials?: RequestCredentials;
  readonly fetch?: (url: string, init: RequestInit) => Promise<Response>;
  /**
   * The most streams this page holds at once. Over HTTP/1.1 a browser opens six connections to one address in all its tabs,
   * so more would leave none for calls. The rest wait for one to end. Default 3.
   */
  readonly most?: number;
  /** The first wait before one that ended is opened again, in milliseconds. It doubles for each that ends soon. Default 1000. */
  readonly pause?: number;
}

const MOST = 3;
const PAUSE = 1000;
const LONGEST_PAUSE = 30_000;
/** One that ended sooner than this was no use: too many in a row, and the page stops trying. */
const SHORT = 30_000;
const TRIES = 6;
/** The gateway sends an empty line every 15 seconds. After three missed, the stream is lost. */
const SILENCE = 45_000;
/** A tab that no one looks at lets go of its connection after this long, and opens it again when it is looked at. */
const UNSEEN = 30_000;

/** `renew`: the session may need renewing, which an ordinary call does. `never`: asking again would get the same answer. */
type Ended = 'renew' | 'later' | 'failed' | 'never';

const held = new WeakSet<LiveCall>();
/** Is this stream one the gateway holds? Only those may carry a visitor's data (0159). */
export const isGatewayStream = (live: LiveCall): boolean => held.has(live);

const hidden = (): boolean => typeof document !== 'undefined' && document.visibilityState === 'hidden';
const onSeen = (run: () => void): (() => void) => {
  if (typeof document === 'undefined') return () => undefined;
  document.addEventListener('visibilitychange', run);
  return () => document.removeEventListener('visibilitychange', run);
};

/** Reads one stream to its end, and says why it ended. */
async function hear(send: () => Promise<Response>, stop: AbortController, sink: LiveSink, opened: () => void): Promise<Ended> {
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const heard = (): void => {
    if (quiet !== undefined) clearTimeout(quiet);
    quiet = setTimeout(() => stop.abort(), SILENCE);
  };
  heard();
  try {
    const answer = await send();
    if (!answer.ok || answer.body === null) {
      void answer.body?.cancel().catch(() => undefined);
      if (answer.status === 401 || answer.status === 409) return 'renew';
      return answer.status === 408 || answer.status === 429 || answer.status >= 500 ? 'failed' : 'never';
    }
    opened();
    const reader = answer.body.getReader();
    const decoder = new TextDecoder();
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return 'failed';
      heard();
      rest += decoder.decode(value, { stream: true });
      const lines = rest.split('\n');
      rest = lines.pop() ?? '';
      for (const line of lines) {
        if (line === '') continue;
        const said = JSON.parse(line) as { next?: unknown; changed?: unknown; end?: unknown };
        if (said.end !== undefined) return said.end === 'renew' || said.end === 'later' ? said.end : 'failed';
        if (stop.signal.aborted) return 'failed';
        if ('next' in said) sink.next(said.next);
        else if (said.changed === true) sink.changed();
      }
    }
  } catch {
    // The network, a line cut in two, or an end asked for here.
    return 'failed';
  } finally {
    if (quiet !== undefined) clearTimeout(quiet);
  }
}

/**
 * The streams of these calls, for the layer's `live`: `live: gatewayStreams('/ir-gateway', ['orders.mine'])`. The gateway
 * names the same calls in its `streams`. One that keeps ending soon, as on a server that cannot hold a stream, is left
 * alone until its answer is next shown: the call then goes by `changes` and `fresh`, as it does with no stream.
 */
export function gatewayStreams<Name extends string>(gateway: string, names: readonly Name[], options: GatewayStreamOptions = {}): Record<Name, LiveCall> {
  const send = options.fetch ?? ((url: string, init: RequestInit) => fetch(url, init));
  let free = options.most ?? MOST;
  const queue: (() => void)[] = [];
  const place = async (): Promise<void> => {
    if (free > 0) free -= 1;
    else await new Promise<void>(go => queue.push(go));
  };
  const leave = (): void => {
    const next = queue.shift();
    if (next === undefined) free += 1;
    else next();
  };

  const of = (name: string): LiveCall => (input, sink) => {
    let over = false;
    let stop: AbortController | undefined;
    let unseen: ReturnType<typeof setTimeout> | undefined;
    let letGo = false;
    /** Ends whatever is waited for: the pause, or a tab no one looks at. */
    let wake: (() => void) | undefined;
    const sleep = (ms?: number): Promise<void> =>
      new Promise(done => {
        const timer = ms === undefined ? undefined : setTimeout(done, ms);
        wake = () => {
          if (timer !== undefined) clearTimeout(timer);
          done();
        };
      });
    const unwatch = onSeen(() => {
      if (unseen !== undefined) clearTimeout(unseen);
      unseen = undefined;
      if (!hidden()) return wake?.();
      unseen = setTimeout(() => {
        letGo = true;
        stop?.abort();
      }, UNSEEN);
    });

    const run = async (): Promise<void> => {
      let short = 0;
      for (let first = true; !over; first = false) {
        while (hidden() && !first && !over) await sleep();
        await place();
        let why: Ended = 'failed';
        const began = Date.now();
        try {
          if (over) return;
          letGo = false;
          const mine = (stop = new AbortController());
          why = await hear(
            () => send(`${gateway.replace(/\/+$/, '')}/stream/${encodeURIComponent(name)}`, { method: 'POST', credentials: options.credentials ?? 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input }), signal: mine.signal }),
            mine,
            sink,
            // What changed while none was open was not heard.
            () => void (first || sink.changed()),
          );
          mine.abort();
        } finally {
          leave();
        }
        if (over) return;
        if (why === 'never') return console.warn(`The gateway holds no stream for "${name}", so its answer is not live.`);
        if (letGo) continue;
        short = Date.now() - began < SHORT ? short + 1 : 0;
        // An ordinary call renews the session, or finds that the visitor is signed out.
        if (why === 'renew' || short >= TRIES) sink.changed();
        if (short >= TRIES) return;
        await sleep(Math.min(LONGEST_PAUSE, (options.pause ?? PAUSE) * 2 ** Math.max(0, short - 1)) * (0.75 + Math.random() * 0.5));
      }
    };
    void run().finally(unwatch);
    return () => {
      over = true;
      if (unseen !== undefined) clearTimeout(unseen);
      stop?.abort();
      wake?.();
    };
  };

  return Object.fromEntries(
    names.map(name => {
      const live = of(name);
      held.add(live);
      return [name, live];
    }),
  ) as Record<Name, LiveCall>;
}
