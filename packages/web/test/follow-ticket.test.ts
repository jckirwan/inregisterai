import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { followRegistry } from '../src/follow.ts';
import type { FollowOptions } from '../src/follow.ts';

/** A hosted project opens its socket only with a one-time code (0025, 0123, #380). This stands in for one, and for a site's gateway. */

interface Stand {
  readonly url: string;
  /** Every socket address asked for, path and query. */
  readonly opened: string[];
  readonly asked: () => number;
  /** How the route that gives codes answers from now on. */
  answer: 'code' | 'refuse' | 'silence';
  drop(): void;
  close(): void;
}

function stand(codes: boolean): Stand {
  const unused = new Set<string>();
  const sockets = new Set<{ close(): void }>();
  const opened: string[] = [];
  let asked = 0;
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(request, self) {
      const url = new URL(request.url);
      if (url.pathname === '/ir-gateway/live-ticket') {
        asked += 1;
        if (request.method !== 'POST') return new Response(null, { status: 405 });
        if (made.answer === 'refuse') return new Response('{}', { status: 502 });
        if (made.answer === 'silence') await new Promise(() => undefined);
        const code = `code-${asked}`;
        unused.add(code);
        return Response.json({ ticket: code });
      }
      opened.push(`${url.pathname}${url.search}`);
      if (codes && !unused.delete(url.searchParams.get('ticket') ?? '')) return new Response(null, { status: 401 });
      return self.upgrade(request, { data: undefined }) ? undefined : new Response(null, { status: 400 });
    },
    websocket: {
      open: socket => void sockets.add(socket),
      close: socket => void sockets.delete(socket),
      message: socket => void socket.send(JSON.stringify({ v: 1, type: 'state', key: 'brands', version: 1, value: 'one' })),
    },
  });
  const made: Stand = {
    url: `http://127.0.0.1:${server.port}`,
    opened,
    asked: () => asked,
    answer: 'code',
    drop: () => {
      for (const socket of sockets) socket.close();
    },
    close: () => void server.stop(true),
  };
  return made;
}

const stops: (() => void)[] = [];
let warned: string[] = [];
const realWarn = console.warn;
beforeEach(() => {
  warned = [];
  console.warn = (...said: unknown[]) => void warned.push(said.join(' '));
});
afterEach(() => {
  console.warn = realWarn;
  for (const stop of stops.splice(0)) stop();
});

function follow(at: Stand, options: Partial<FollowOptions> = {}) {
  const values: string[] = [];
  const connection: boolean[] = [];
  const stop = followRegistry(at.url, { keys: ['brands'], onState: state => values.push(state.value), onConnection: connected => connection.push(connected), ...options });
  stops.push(stop, at.close);
  return { values, connection, stop };
}

async function until(check: () => boolean, what: string): Promise<void> {
  const end = Date.now() + 8_000;
  while (!check()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await Bun.sleep(10);
  }
}

describe('following with a one-time code', () => {
  test('a code is asked for before the first connect, and a new one each time it connects again', async () => {
    const at = stand(true);
    const followed = follow(at, { ticket: `${at.url}/ir-gateway/live-ticket` });
    await until(() => followed.values.length === 1, 'the first value');
    expect(at.opened).toEqual(['/live?ticket=code-1']);
    at.drop();
    await until(() => followed.connection.filter(Boolean).length === 2, 'the reconnection');
    expect(at.opened).toEqual(['/live?ticket=code-1', '/live?ticket=code-2']);
    expect(followed.connection).toEqual([true, false, true]);
  });

  test('a function may give the code', async () => {
    const at = stand(true);
    const followed = follow(at, { ticket: async () => ((await (await fetch(`${at.url}/ir-gateway/live-ticket`, { method: 'POST' })).json()) as { ticket: string }).ticket });
    await until(() => followed.values.length === 1, 'the value');
  });

  test('with no code asked for, a registry that asks for none is followed as before', async () => {
    const at = stand(false);
    const followed = follow(at);
    await until(() => followed.values.length === 1, 'the value');
    expect(at.opened).toEqual(['/live']);
    expect(at.asked()).toBe(0);
  });

  test('a code that is not given opens no socket, is said once, and is asked for again', async () => {
    const at = stand(true);
    at.answer = 'refuse';
    const followed = follow(at, { ticket: `${at.url}/ir-gateway/live-ticket` });
    await until(() => at.asked() >= 2, 'a second ask');
    expect(at.opened).toEqual([]);
    expect(followed.connection[0]).toBe(false);
    expect(warned.filter(line => line.includes('502'))).toHaveLength(1);
    at.answer = 'code';
    await until(() => followed.values.length === 1, 'the value once a code is given');
  }, 20_000);

  test('an ask that is never answered is given up after its wait', async () => {
    const at = stand(true);
    at.answer = 'silence';
    follow(at, { ticket: `${at.url}/ir-gateway/live-ticket`, ticketWait: 100 });
    await until(() => at.asked() >= 2, 'a second ask');
    expect(warned.some(line => line.includes('100 ms'))).toBe(true);
  });

  test('stopping while the code is asked for opens nothing', async () => {
    const at = stand(true);
    let give: (code: string) => void = () => undefined;
    const followed = follow(at, { ticket: () => new Promise<string>(resolve => (give = resolve)) });
    followed.stop();
    give('late');
    await Bun.sleep(100);
    expect(at.opened).toEqual([]);
    expect(followed.connection).toEqual([]);
    expect(warned).toEqual([]);
  });
});
