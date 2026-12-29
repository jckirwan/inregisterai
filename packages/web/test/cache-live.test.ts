/** Calls that stay live (0098): a stream is open while someone listens, and what it says is the call's newest answer. */
import { describe, expect, spyOn, test } from 'bun:test';
import type { Api, Call } from '@inregister/definition';
import { createCache } from '../src/contract/cache.ts';
import type { CacheOptions } from '../src/contract/cache.ts';
import { gatewayStreams } from '../src/contract/gateway-live.ts';
import { createContractLayer } from '../src/contract/layer.ts';
import type { LiveSink } from '../src/contract/live.ts';

const CALLS = {
  list: { purpose: '.', backend: { method: 'GET', path: '/list' }, returns: { type: 'array', items: { type: 'string' } } },
  add: { purpose: '.', backend: { method: 'POST', path: '/list' }, returns: { type: 'object' } },
  about: { purpose: '.', backend: { method: 'GET', path: '/me' }, visitor: true, returns: { type: 'object' } },
  other: { purpose: '.', backend: { api: 'unknown', reads: true }, returns: { type: 'object' } },
  mine: { purpose: '.', backend: { api: 'shop', reads: true }, returns: { type: 'object' } },
} as unknown as Record<string, Call>;
const after = (ms = 5): Promise<void> => new Promise(done => setTimeout(done, ms));

/** A cache whose backend answers when the test says, and a stream the test speaks for. */
function start(more: Partial<CacheOptions> = {}) {
  const waiting: ((value: unknown) => void)[] = [];
  const sinks: LiveSink[] = [];
  const log: string[] = [];
  const warned: string[] = [];
  const cache = createCache({
    calls: () => CALLS,
    client: { call: () => new Promise(resolve => waiting.push(resolve)) },
    warn: message => warned.push(message),
    // Ended in the next task, so a test that waits sees it. one-request.test.ts holds the real moment and what it is for.
    linger: 0,
    live: {
      list: (input, sink) => {
        sinks.push(sink);
        log.push(`open ${JSON.stringify(input)}`);
        return () => log.push('end');
      },
    },
    ...more,
  });
  const answer = async (value: unknown): Promise<void> => {
    waiting.shift()?.(value);
    await after();
  };
  return { cache, answer, sinks, log, warned, waiting };
}

describe('when a stream is open', () => {
  test('one stream for every listener of one question, from the first to the last', async () => {
    const { cache, log } = start();
    const query = cache.query('list', { of: 'a' });
    expect(log).toEqual([]);
    const stops = [query.subscribe(() => {}), cache.query('list', { of: 'a' }).subscribe(() => {})];
    expect(log).toEqual(['open {"of":"a"}']);
    stops[0]?.();
    expect(log).toHaveLength(1);
    stops[1]?.();
    await after();
    expect(log.at(-1)).toBe('end');
    cache.close();
  });

  test('a visitor\'s stream opens once they are signed in, and not before', async () => {
    let signedIn = false;
    const { cache, log, waiting } = start({ mayHold: () => signedIn });
    const stop = cache.query('list').subscribe(() => {});
    expect([log, waiting.length]).toEqual([[], 0]);
    signedIn = true;
    cache.invalidate(['list']);
    await after();
    expect([log, waiting.length]).toEqual([['open {}'], 1]);
    // Signed out: the stream ends with the answer, and stays ended.
    signedIn = false;
    cache.forget(['list'], true);
    await after();
    expect(log).toEqual(['open {}', 'end']);
    stop();
    cache.close();
  });

  test('a read with no listener opens none', async () => {
    const { cache, answer, log } = start();
    const read = cache.read('list');
    await answer(['a']);
    expect(await read).toEqual(['a']);
    expect(log).toEqual([]);
    cache.close();
  });

  test('shown again after it was ended, the call is asked again', async () => {
    const { cache, answer, log } = start();
    const query = cache.query('list');
    const stop = query.subscribe(() => {});
    await answer(['a']);
    stop();
    await after();
    query.subscribe(() => {});
    expect(cache.fetches()).toBe(2);
    expect(query.get().value).toEqual(['a']);
    expect(log).toEqual(['open {}', 'end', 'open {}']);
    cache.close();
  });

  test('closing the cache and forgetting the answer end it, and what it says later changes nothing', async () => {
    const { cache, answer, sinks, log } = start();
    const query = cache.query('list', { who: 'x' });
    query.subscribe(() => {});
    await answer(['a']);
    cache.forget([], true);
    expect(log.at(-1)).toBe('end');
    sinks[0]?.next(['theirs']);
    expect(query.get().value).toBeUndefined();
    await after();
    expect(log.at(-1)).toBe('open {"who":"x"}');
    cache.close();
    expect(log.at(-1)).toBe('end');
    sinks[1]?.next(['late']);
    sinks[1]?.changed();
    expect(query.get().value).toBeUndefined();
  });

  test('one that is ended while it opens is ended once there is a way to', () => {
    let ended = 0;
    const { cache } = start({
      live: {
        list: (_input, sink) => {
          sink.next(['at once']);
          return () => (ended += 1);
        },
      },
    });
    const query = cache.query('list');
    let left = false;
    query.subscribe(() => {
      if (!left) {
        left = true;
        cache.forget(['list']);
      }
    });
    expect(ended).toBe(1);
    cache.close();
  });

  test('one that cannot open is said, and the call still works', async () => {
    const { cache, answer, warned } = start({ live: { list: () => { throw new Error('no socket'); } } });
    const query = cache.query('list');
    query.subscribe(() => {});
    await answer(['a']);
    expect(query.get().value).toEqual(['a']);
    expect(warned).toEqual(['The stream of "list" failed: no socket']);
    cache.close();
  });
});

describe('what a stream says', () => {
  test('a whole answer is shown to every listener with no fetch', async () => {
    const { cache, answer, sinks } = start();
    const query = cache.query('list');
    let heard = 0;
    query.subscribe(() => (heard += 1));
    await answer(['a']);
    heard = 0;
    sinks[0]?.next(['a', 'b']);
    expect(query.get()).toMatchObject({ status: 'ready', value: ['a', 'b'], stale: false, fetching: false });
    expect(heard).toBe(1);
    expect(cache.fetches()).toBe(1);
    cache.close();
  });

  test('it is newer than a fetch on its way, whose answer is thrown away', async () => {
    const { cache, answer, sinks } = start();
    const query = cache.query('list');
    query.subscribe(() => {});
    sinks[0]?.next(['new']);
    await answer(['old']);
    expect(query.get()).toMatchObject({ status: 'ready', value: ['new'], fetching: false });
    cache.close();
  });

  test('a change is made to the last answer', async () => {
    const { cache, answer, sinks } = start();
    const query = cache.query('list');
    query.subscribe(() => {});
    await answer(['a']);
    sinks[0]?.next((last: unknown) => [...(last as string[]), 'b']);
    expect(query.get().value).toEqual(['a', 'b']);
    cache.close();
  });

  test('a change with no answer to change yet is not lost: the call is asked once more', async () => {
    const { cache, answer, sinks } = start();
    const query = cache.query('list');
    query.subscribe(() => {});
    sinks[0]?.next(() => { throw new Error('must not run'); });
    await answer(['a']);
    await answer(['a', 'b']);
    expect(query.get().value).toEqual(['a', 'b']);
    expect(cache.fetches()).toBe(2);
    cache.close();
  });

  test('"changed" asks the call again, and what is shown stays until then', async () => {
    const { cache, answer, sinks } = start();
    const query = cache.query('list');
    query.subscribe(() => {});
    await answer(['a']);
    sinks[0]?.changed();
    expect(query.get()).toMatchObject({ value: ['a'], fetching: true });
    await answer(['b']);
    expect(query.get().value).toEqual(['b']);
    cache.close();
  });

  test('an answer that does not fit the call is left out and said', async () => {
    const { cache, answer, sinks, warned } = start();
    const query = cache.query('list');
    query.subscribe(() => {});
    await answer(['a']);
    sinks[0]?.next({ wrong: true });
    expect(query.get().value).toEqual(['a']);
    expect(warned[0]).toContain('An answer its stream sent for "list" does not fit');
    cache.close();
  });

  test('it ends the wait after a failure', async () => {
    const { cache, sinks } = start({ client: { call: () => Promise.reject(new Error('down')) } });
    const query = cache.query('list');
    query.subscribe(() => {});
    await after();
    expect(query.get().status).toBe('failed');
    sinks[0]?.next(['back']);
    expect(query.get()).toEqual({ status: 'ready', value: ['back'], at: expect.any(Number), stale: false, fetching: false });
    cache.close();
  });
});

describe('order', () => {
  test('a message from before a change does not end the fetch for it', async () => {
    const { cache, answer, sinks } = start();
    const query = cache.query('list');
    query.subscribe(() => {});
    await answer(['a']);
    cache.invalidate(['list']);
    sinks[0]?.next(['older']);
    expect(query.get()).toMatchObject({ value: ['older'], stale: true, fetching: true });
    await answer(['a', 'added']);
    expect(query.get()).toMatchObject({ value: ['a', 'added'], stale: false, fetching: false });
    sinks[0]?.next(['newest']);
    expect(query.get()).toMatchObject({ value: ['newest'], stale: false });
    cache.close();
  });

  test('left while the fetch was on its way, the answer is asked for again when next shown', async () => {
    const { cache, answer } = start();
    const query = cache.query('list');
    query.subscribe(() => {})();
    await answer(['a']);
    expect(query.get()).toMatchObject({ value: ['a'], stale: true });
    query.subscribe(() => {});
    expect(cache.fetches()).toBe(2);
    cache.close();
  });

  test('when a visitor leaves, a listener that listens again at once opens no stream until the state has settled', async () => {
    const opened: string[] = [];
    const { cache, waiting } = start({ live: { list: (_input, sink) => { opened.push('open'); sink.next(['last known']); return () => {}; } } });
    const query = cache.query('list', { who: 'A' });
    let left = false;
    let stop: () => void = () => {};
    const listen = (): void => {
      if (left || query.get().value !== undefined) return;
      left = true;
      stop();
      stop = query.subscribe(() => {});
    };
    stop = query.subscribe(listen);
    expect(query.get().value).toEqual(['last known']);
    cache.forget([], true);
    const before = waiting.length;
    expect([left, opened.length, query.get().value]).toEqual([true, 1, undefined]);
    stop();
    await after();
    expect([opened.length, waiting.length, query.get().value]).toEqual([1, before, undefined]);
    cache.close();
  });

  test('it opens again after that also when something else had filled the answer', async () => {
    const { cache, answer, log } = start();
    const query = cache.query('list', { who: 'x' });
    query.subscribe(() => {});
    await answer(['a']);
    cache.forget([], true);
    cache.prime('list', { who: 'x' }, ['b']);
    await after();
    expect(log.filter(line => line.startsWith('open'))).toHaveLength(2);
    cache.close();
  });

  test('an answer given from elsewhere settles what was owed', async () => {
    const { cache, answer, sinks } = start();
    const query = cache.query('list');
    query.subscribe(() => {})();
    await answer(['a']);
    cache.invalidate(['list']);
    cache.prime('list', undefined, ['b']);
    query.subscribe(() => {});
    sinks.at(-1)?.next(['c']);
    expect(query.get()).toMatchObject({ value: ['c'], stale: false, fetching: false });
    cache.close();
  });

  test('a change that throws is said, and what was shown stays', async () => {
    const { cache, answer, sinks, warned } = start();
    const query = cache.query('list');
    query.subscribe(() => {});
    await answer(['a']);
    sinks[0]?.next(() => { throw new Error('no field'); });
    expect([query.get().value, warned]).toEqual([['a'], ['The stream of "list" failed: no field']]);
    cache.close();
  });
});

describe('the layer', () => {
  const apis = { shop: { purpose: '.', base: 'https://shop.example', session: { source: 'visitor-session' } } } as unknown as Record<string, Api>;
  const make = (name: string, known: typeof apis | undefined = apis) => () => createContractLayer({ client: { call: async () => [] } as never, state: {}, actions: {}, calls: CALLS, ...(known === undefined ? {} : { apis: known }), keepAs: 'live', live: { [name]: () => () => {} } });

  test('takes a stream only for a call that reads, that it has, and whose token is not held by the gateway', () => {
    const quiet = spyOn(console, 'warn').mockImplementation(() => {});
    expect(make('none')).toThrow('which the contract does not have');
    expect(make('constructor')).toThrow('which the contract does not have');
    expect(make('add')).toThrow('which does not read');
    expect(make('mine')).toThrow('whose token only the gateway holds');
    expect(make('about')).toThrow('which is about the visitor');
    expect(make('other')).toThrow('the layer was not given');
    expect(make('about', {})).toThrow('which is about the visitor');
    make('list')().close();
    // The gateway may hold the stream of a call it adds the token to, and of no other.
    const held = (name: string) => () => createContractLayer({ client: { call: async () => [] } as never, state: {}, actions: {}, calls: CALLS, apis, keepAs: 'live', live: gatewayStreams('/ir-gateway', [name]) });
    held('mine')().close();
    expect(held('list')).toThrow('does not go through the gateway');
    expect(held('about')).toThrow('does not go through the gateway');
    quiet.mockRestore();
  });
});
