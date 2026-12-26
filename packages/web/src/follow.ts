/**
 * Following a registry service from a page: the live half of "a snapshot first, then changes as they land".
 *
 * A site draws its first view from the files written at build time. It then follows its registry, and is handed each
 * piece of state it asked for, at once and again whenever a change to the registry alters it.
 */

import { currentDefinition } from './defaults.ts';
import { brandChanged } from './blocks/brand-watch.ts';

/** One piece of state as the registry sends it. */
export interface RegistryState {
  readonly key: string;
  /** Goes up by one each time the value changes, for as long as the service runs. */
  readonly version: number;
  readonly value: string;
}

export interface FollowOptions {
  /** The keys to follow, such as `definition` and `brands`. */
  readonly keys: readonly string[];
  /** Called with each key's value when it first arrives and every time it changes. */
  readonly onState: (state: RegistryState) => void;
  /**
   * Called when the registry says a followed key is not there: it names nothing, or it was taken out. The registry lets the
   * key go, so follow it again to ask again. A `changed:` key is never told here, since its errors are limits too.
   */
  readonly onMissing?: (key: string) => void;
  /**
   * `false` hands over every value the registry sends, even one it sent before. For a follower that may fail to take a value
   * and wants it again, and so keeps what it has seen itself.
   */
  readonly remember?: boolean;
  /** Called when the connection opens or is lost, for a site that wants to show it. */
  readonly onConnection?: (connected: boolean) => void;
  /**
   * For a project on a hosted registry, which opens its socket only with a one-time code (0025, 0123). Either the address
   * of your gateway's route, such as `/ir-gateway/live-ticket`, or a function that gets a code. Asked before every
   * connect. A page never holds the project's key: your server does. Left out, the socket is opened with no code.
   */
  readonly ticket?: string | ((signal: AbortSignal) => Promise<string>);
  /** How long an ask for a code may take, in milliseconds. Default `TICKET_WAIT`. */
  readonly ticketWait?: number;
}

/** The longest an ask for a one-time code may take. */
const TICKET_WAIT = 10_000;

/** Asks the site's gateway for a code. It answers `{ "ticket": "..." }` and nothing else is read. */
async function askGateway(address: string, signal: AbortSignal): Promise<string> {
  const answered = await fetch(address, { method: 'POST', signal });
  if (!answered.ok) throw new Error(`"${address}" answered ${answered.status}`);
  const { ticket } = (await answered.json()) as { ticket?: unknown };
  if (typeof ticket !== 'string' || ticket === '') throw new Error(`"${address}" answered with no ticket`);
  return ticket;
}

/** The version of the messages on the registry's web socket. */
const PROTOCOL = 1;
const FIRST_WAIT = 500;
const LONGEST_WAIT = 15_000;

/**
 * Follows a registry at `url`, such as `https://example.onrender.com`. Returns the way to stop.
 *
 * It reconnects by itself, waiting longer each time, with some chance in the wait so many pages do not return at once.
 * A value that has not changed since it was last handed over is not handed over again after a reconnect.
 */
export interface Following {
  /** Stops following and closes the connection. */
  (): void;
  /** Follows more keys now, or when the connection opens. */
  subscribe(keys: readonly string[]): void;
  /** Stops following keys. */
  unsubscribe(keys: readonly string[]): void;
  /** Drops the connection and opens a new one, for a follower that waited too long on this one. */
  reconnect(): void;
}

export function followRegistry(url: string, options: FollowOptions): Following {
  // A site fixed at build time left out what its pages did not reach, so a change from a registry may not draw (0089).
  if (currentDefinition()?.fixed === true) {
    console.error('InRegisterAi: this site is fixed at build time ("fixedAtBuild" in inregister.json, which is experimental), so it does not follow a registry live, and no change there reaches it, of a word or a brand either. Following one is the normal way: take "fixedAtBuild" out and build again.');
    return Object.assign(() => undefined, { subscribe: () => undefined, unsubscribe: () => undefined, reconnect: () => undefined });
  }
  const address = `${url.replace(/^http/, 'ws').replace(/\/+$/, '')}/live`;
  const seen = new Map<string, string>();
  const wanted = new Set(options.keys);
  let socket: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let wait = FIRST_WAIT;
  let stopped = false;

  const again = (): void => {
    timer = setTimeout(connect, wait + Math.random() * wait);
    wait = Math.min(wait * 2, LONGEST_WAIT);
  };

  const open = (to: string): void => {
    const opened = new WebSocket(to);
    socket = opened;
    opened.addEventListener('open', () => {
      if (socket !== opened) return;
      wait = FIRST_WAIT;
      opened.send(JSON.stringify({ v: PROTOCOL, type: 'subscribe', keys: [...wanted] }));
      options.onConnection?.(true);
    });
    opened.addEventListener('message', event => {
      let message: { v?: unknown; type?: unknown; key?: unknown; version?: unknown; value?: unknown };
      try {
        message = JSON.parse(String(event.data)) as typeof message;
      } catch {
        return;
      }
      if (socket !== opened || message.v !== PROTOCOL) return;
      if (message.type === 'error' && options.onMissing !== undefined && typeof message.key === 'string' && !message.key.startsWith('changed:') && wanted.has(message.key)) {
        // It is not held any more, so the same value is news if the key comes back.
        seen.delete(message.key);
        options.onMissing(message.key);
        return;
      }
      if (message.type !== 'state') return;
      if (typeof message.key !== 'string' || typeof message.value !== 'string' || typeof message.version !== 'number') return;
      if (options.remember !== false) {
        if (seen.get(message.key) === message.value) return;
        seen.set(message.key, message.value);
      }
      options.onState({ key: message.key, version: message.version, value: message.value });
      // Atoms that read the brand in script draw again, once it is applied.
      if (message.key === 'brands') brandChanged();
    });
    opened.addEventListener('close', () => {
      // A connection that was given up for a new one says nothing more.
      if (stopped || socket !== opened) return;
      options.onConnection?.(false);
      again();
    });
  };

  /** The ask for a code now on its way, so stopping gives it up. */
  let asking: AbortController | undefined;
  /** A code that cannot be had is said once, until one is had again. */
  let complained = false;
  const code = async (ticket: NonNullable<FollowOptions['ticket']>): Promise<string> => {
    const over = new AbortController();
    asking = over;
    const most = options.ticketWait ?? TICKET_WAIT;
    const late = setTimeout(() => over.abort(new Error(`no code within ${most} ms`)), most);
    // Given up here too, so a function that does not hear the signal cannot leave the page waiting for ever.
    const gaveUp = new Promise<never>((_resolve, reject) => over.signal.addEventListener('abort', () => reject(over.signal.reason), { once: true }));
    try {
      return await Promise.race([typeof ticket === 'string' ? askGateway(ticket, over.signal) : ticket(over.signal), gaveUp]);
    } finally {
      clearTimeout(late);
    }
  };

  const connect = (): void => {
    if (stopped) return;
    const { ticket } = options;
    if (ticket === undefined) return open(address);
    void code(ticket)
      .then(given => {
        if (stopped) return;
        complained = false;
        open(`${address}?ticket=${encodeURIComponent(given)}`);
      })
      .catch((problem: unknown) => {
        if (stopped) return;
        if (!complained) console.warn(`InRegisterAi: there is no code to follow ${url} with, so it is asked for again: ${problem instanceof Error ? problem.message : String(problem)}.`);
        complained = true;
        options.onConnection?.(false);
        again();
      });
  };
  connect();

  const tell = (type: 'subscribe' | 'unsubscribe', keys: readonly string[]): void => {
    if (keys.length > 0 && socket?.readyState === 1) socket.send(JSON.stringify({ v: PROTOCOL, type, keys }));
  };
  const stop = (): void => {
    stopped = true;
    asking?.abort();
    if (timer !== undefined) clearTimeout(timer);
    socket?.close(1000, 'the page stopped following');
  };
  return Object.assign(stop, {
    subscribe(keys: readonly string[]) {
      const added = keys.filter(key => !wanted.has(key));
      for (const key of added) wanted.add(key);
      tell('subscribe', added);
    },
    unsubscribe(keys: readonly string[]) {
      const dropped = keys.filter(key => wanted.delete(key));
      for (const key of dropped) seen.delete(key);
      tell('unsubscribe', dropped);
    },
    reconnect() {
      const given = socket;
      // While none is open or opening, one is already on its way.
      if (stopped || given === undefined || given.readyState > 1) return;
      socket = undefined;
      given.close(1000, 'the page connects again');
      options.onConnection?.(false);
      again();
    },
  });
}
