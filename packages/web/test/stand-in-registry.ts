/**
 * A registry's `/live` socket as record 0124 and the registry service describe it, for tests of following: a key answers
 * its value on subscribe and again on each change, and a key that names nothing answers an error with that key.
 */
import { piecesOf } from '../../definition/src/index.ts';

export interface StandIn {
  readonly url: string;
  /** Every key asked for, in the order asked. */
  readonly asked: string[];
  /** The most `def:` keys any one connection has held at once, and the most keys of any kind. */
  readonly most: { pieces: number; keys: number };
  /** How many connections have opened. */
  readonly opened: () => number;
  /** The addresses connected to, with their query. */
  readonly addresses: string[];
  /** Keys that are subscribed to but not answered, as a registry that is stuck would leave them. */
  readonly silent: Set<string>;
  /** Sets a key, and sends it to those who follow it. `undefined` takes it away. */
  set(key: string, value: string | undefined): void;
  /** Serves a definition: `definition`, `plan`, `index` and every `def:` key. `index: false` is a registry from before them. */
  serve(definition: Record<string, unknown>, options?: { salt?: string; index?: boolean }): void;
  /** Holds back what `serve` and `set` would send until `release`, so one key can be sent apart from another. */
  hold(): void;
  release(keys?: readonly string[]): void;
  /** Drops every connection. */
  drop(): void;
  stop(): void;
}

interface Socket {
  send(text: string): void;
  close(): void;
  readonly data: { keys: Set<string> };
}

export function standInRegistry(): StandIn {
  const values = new Map<string, string>();
  const sockets = new Set<Socket>();
  const asked: string[] = [];
  const addresses: string[] = [];
  const silent = new Set<string>();
  const most = { pieces: 0, keys: 0 };
  let opened = 0;
  let held: Set<string> | undefined;
  let version = 0;

  const state = (key: string, value: string): string => JSON.stringify({ v: 1, type: 'state', key, version: ++version, value });
  const missing = (key: string): string => JSON.stringify({ v: 1, type: 'error', key, message: `There is no state with the key "${key}".` });
  const tell = (socket: Socket, key: string): void => {
    const value = values.get(key);
    socket.send(value === undefined ? missing(key) : state(key, value));
    if (value === undefined) socket.data.keys.delete(key);
  };

  const server = Bun.serve<{ keys: Set<string> }>({
    port: 0,
    fetch(request, running) {
      addresses.push(request.url);
      return running.upgrade(request, { data: { keys: new Set<string>() } }) ? undefined : new Response('no', { status: 400 });
    },
    websocket: {
      open(socket) {
        opened += 1;
        sockets.add(socket as unknown as Socket);
      },
      close(socket) {
        sockets.delete(socket as unknown as Socket);
      },
      message(socket, raw) {
        const message = JSON.parse(String(raw)) as { type: string; keys: string[] };
        const own = socket.data.keys;
        for (const key of message.keys) {
          if (message.type === 'unsubscribe') {
            own.delete(key);
            continue;
          }
          asked.push(key);
          own.add(key);
          most.keys = Math.max(most.keys, own.size);
          most.pieces = Math.max(most.pieces, [...own].filter(one => one.startsWith('def:')).length);
          if (!silent.has(key)) tell(socket as unknown as Socket, key);
        }
      },
    },
  });

  const send = (key: string): void => {
    for (const socket of sockets) if (socket.data.keys.has(key) && !silent.has(key)) tell(socket, key);
  };
  const set = (key: string, value: string | undefined): void => {
    if (value === values.get(key)) return;
    if (value === undefined) values.delete(key);
    else values.set(key, value);
    if (held === undefined) send(key);
    else held.add(key);
  };

  return {
    url: `http://localhost:${server.port}`,
    asked,
    most,
    opened: () => opened,
    addresses,
    silent,
    set,
    serve(definition, options = {}) {
      const salt = options.salt ?? 'salt-1';
      const pieces = piecesOf(definition);
      if (options.index !== false) {
        for (const key of [...values.keys()]) if (key.startsWith('def:') && !Object.hasOwn(pieces, key.slice(4))) set(key, undefined);
        for (const [name, piece] of Object.entries(pieces)) set(`def:${name}`, JSON.stringify(piece));
        set('index', JSON.stringify({ salt, pieces: Object.fromEntries(Object.entries(pieces).map(([name, piece]) => [name, piece.hash])) }));
      }
      set('definition', JSON.stringify(definition));
      set('plan', JSON.stringify({ ...(definition['plan'] as object), salt }));
    },
    hold() {
      held = new Set();
    },
    release(keys) {
      const due = keys ?? [...(held ?? [])];
      for (const key of due) {
        held?.delete(key);
        send(key);
      }
      if (keys === undefined) held = undefined;
    },
    drop() {
      for (const socket of sockets) socket.close();
    },
    stop() {
      void server.stop(true);
    },
  };
}
