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
   * `false` hands over every value the registry sends, even one it sent before. For a follower that may fail to take a value
   * and wants it again, and so keeps what it has seen itself.
   */
  readonly remember?: boolean;
  /** Called when the connection opens or is lost, for a site that wants to show it. */
  readonly onConnection?: (connected: boolean) => void;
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
}

export function followRegistry(url: string, options: FollowOptions): Following {
  // A site fixed at build time left out what its pages did not reach, so a change from a registry may not draw (0089).
  if (currentDefinition()?.fixed === true) {
    console.error('InRegisterAi: this site is fixed at build time ("fixedAtBuild" in inregister.json, which is experimental), so it does not follow a registry live, and no change there reaches it, of a word or a brand either. Following one is the normal way: take "fixedAtBuild" out and build again.');
    return Object.assign(() => undefined, { subscribe: () => undefined, unsubscribe: () => undefined });
  }
  const address = `${url.replace(/^http/, 'ws').replace(/\/+$/, '')}/live`;
  const seen = new Map<string, string>();
  const wanted = new Set(options.keys);
  let socket: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let wait = FIRST_WAIT;
  let stopped = false;

  const connect = (): void => {
    if (stopped) return;
    const opened = new WebSocket(address);
    socket = opened;
    opened.addEventListener('open', () => {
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
      if (message.v !== PROTOCOL || message.type !== 'state') return;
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
      if (stopped) return;
      options.onConnection?.(false);
      timer = setTimeout(connect, wait + Math.random() * wait);
      wait = Math.min(wait * 2, LONGEST_WAIT);
    });
  };
  connect();

  const tell = (type: 'subscribe' | 'unsubscribe', keys: readonly string[]): void => {
    if (keys.length > 0 && socket?.readyState === 1) socket.send(JSON.stringify({ v: PROTOCOL, type, keys }));
  };
  const stop = (): void => {
    stopped = true;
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
  });
}
