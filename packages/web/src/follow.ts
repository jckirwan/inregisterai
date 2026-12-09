/**
 * Following a registry service from a page: the live half of "a snapshot first, then changes as they land".
 *
 * A site draws its first view from the files written at build time. It then follows its registry, and is handed each
 * piece of state it asked for, at once and again whenever a change to the registry alters it.
 */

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
export function followRegistry(url: string, options: FollowOptions): () => void {
  const address = `${url.replace(/^http/, 'ws').replace(/\/+$/, '')}/live`;
  const seen = new Map<string, string>();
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
      opened.send(JSON.stringify({ v: PROTOCOL, type: 'subscribe', keys: options.keys }));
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
      if (seen.get(message.key) === message.value) return;
      seen.set(message.key, message.value);
      options.onState({ key: message.key, version: message.version, value: message.value });
    });
    opened.addEventListener('close', () => {
      if (stopped) return;
      options.onConnection?.(false);
      timer = setTimeout(connect, wait + Math.random() * wait);
      wait = Math.min(wait * 2, LONGEST_WAIT);
    });
  };
  connect();

  return () => {
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
    socket?.close(1000, 'the page stopped following');
  };
}
