import { describe, expect, test } from 'bun:test';
import type { AnswerMap, Call, StateSlice } from '@inregister/definition';
import type { WebPageCard } from '../src/definition.ts';
import { changedKey, entryHash } from '@inregister/definition/plan';
import { createCache } from '../src/contract/cache.ts';
import { createContractLayer } from '../src/contract/layer.ts';

const CALLS = {
  'posts.list': { purpose: 'x', backend: { method: 'GET', path: '/posts' }, returns: { type: 'object', properties: { items: { type: 'array' } }, required: ['items'] } },
} as unknown as Record<string, Call>;

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) await new Promise(resolve => setTimeout(resolve, 1));
};

/** A client that fails until told otherwise, and counts each ask. */
function flaky() {
  let failing = true;
  let asked = 0;
  return {
    asked: () => asked,
    heal: () => {
      failing = false;
    },
    client: {
      call() {
        asked += 1;
        return failing ? Promise.reject(new Error('The call "posts.list" failed with status 400.')) : Promise.resolve({ items: [] });
      },
    },
  };
}

describe('a failed call backs off (#87)', () => {
  test('many new subscribers after a failure ask once, not once each, and the state says when it retries', async () => {
    let clock = 1_000;
    const stand = flaky();
    const cache = createCache({ calls: () => CALLS, client: stand.client, now: () => clock, warn: () => {}, backoff: { first: 1000, most: 8000 } });
    const stops = [cache.query('posts.list').subscribe(() => {})];
    await settle();
    expect(stand.asked()).toBe(1);
    const failed = cache.query('posts.list').get();
    expect(failed.status).toBe('failed');
    expect(failed.failures).toBe(1);
    expect(failed.retryAt).toBe(2_000);
    // An unstable subscription: the same query subscribed and let go again and again.
    for (let turn = 0; turn < 230; turn += 1) {
      const stop = cache.query('posts.list').subscribe(() => {});
      cache.query('posts.list').refetch();
      stop();
    }
    await settle();
    expect(stand.asked()).toBe(1);
    // A read inside the back-off answers the stored failure without asking.
    await expect(cache.read('posts.list')).rejects.toThrow('status 400');
    expect(stand.asked()).toBe(1);
    // Past the back-off, the next ask tries again; a second failure doubles the wait.
    clock = 2_001;
    stops.push(cache.query('posts.list').subscribe(() => {}));
    await settle();
    expect(stand.asked()).toBe(2);
    expect(cache.query('posts.list').get().failures).toBe(2);
    expect(cache.query('posts.list').get().retryAt).toBe(2_001 + 2000);
    // Once it works, the failure count and the retry time are gone.
    stand.heal();
    clock = 5_000;
    cache.query('posts.list').refetch();
    await settle();
    const ready = cache.query('posts.list').get();
    expect(ready.status).toBe('ready');
    expect(ready.retryAt).toBeUndefined();
    expect(ready.failures).toBeUndefined();
    for (const stop of stops) stop();
    cache.close();
  });

  test('the wait grows to the most and no further', async () => {
    let clock = 0;
    const stand = flaky();
    const cache = createCache({ calls: () => CALLS, client: stand.client, now: () => clock, warn: () => {}, backoff: { first: 1000, most: 3000 } });
    const waits: number[] = [];
    for (let turn = 0; turn < 4; turn += 1) {
      await cache.read('posts.list').catch(() => undefined);
      const snapshot = cache.query('posts.list').get();
      waits.push((snapshot.retryAt ?? 0) - clock);
      clock = snapshot.retryAt ?? clock;
    }
    expect(waits).toEqual([1000, 2000, 3000, 3000]);
    cache.close();
  });

  test('while someone listens, it is tried again by itself when the back-off is over', async () => {
    const stand = flaky();
    const cache = createCache({ calls: () => CALLS, client: stand.client, warn: () => {}, backoff: { first: 400, most: 400 } });
    const stop = cache.query('posts.list').subscribe(() => {});
    await settle();
    expect(stand.asked()).toBe(1);
    stand.heal();
    // Waited for, not timed: a busy machine is late, and a short back-off was over before the first look.
    for (let turn = 0; turn < 400 && cache.query('posts.list').get().status !== 'ready'; turn += 1) await new Promise(resolve => setTimeout(resolve, 10));
    expect(cache.query('posts.list').get().status).toBe('ready');
    expect(stand.asked()).toBe(2);
    stop();
    cache.close();
  });
});

describe('entry hashes are salted per registry (#92)', () => {
  test('an entry follows its hash under the plan\'s salt, and follows again when the salt changes', async () => {
    const calls = {
      'team.list': { purpose: 'x', backend: { method: 'GET', path: '/team' }, takes: { type: 'object', properties: { teamId: { type: 'string' } } }, returns: { type: 'object' }, changes: { by: ['teamId'] } },
    } as unknown as Record<string, Call>;
    const followed = new Set<string>();
    const follow = (key: string): (() => void) => {
      followed.add(key);
      return () => followed.delete(key);
    };
    const plan = { owners: {}, names: {}, always: [], pages: {}, salt: 'first' };
    const layer = createContractLayer({ client: { call: () => Promise.resolve({}) } as never, state: {}, actions: {}, calls, plan, follow, keepAs: 'salt' });
    const stop = layer.query('team.list', { teamId: 't-1' }).subscribe(() => {});
    await settle();
    const under = async (salt: string): Promise<string> => changedKey('team.list', await entryHash('team.list', ['teamId'], { teamId: 't-1' }, salt));
    expect(followed.has(await under('first'))).toBe(true);
    layer.setPlan({ ...plan, salt: 'second' });
    await settle();
    expect(followed.has(await under('first'))).toBe(false);
    expect(followed.has(await under('second'))).toBe(true);
    stop();
    layer.close();
  });
});

describe('a registered map turns an answer into a block\'s shape (#85)', () => {
  const MAPS: Record<string, AnswerMap> = {
    'posts.cards': { purpose: 'x', from: 'posts.list', shape: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] } } },
  };
  const answer = { items: [{ fields: { title: 'One' } }, { fields: { title: 'Two' } }] };
  const client = { call: () => Promise.resolve(answer) };
  const page = { name: 'blog-page', data: { posts: { call: 'posts.list', map: 'posts.cards' } } } as unknown as WebPageCard;
  const toCards = (raw: unknown): unknown => (raw as typeof answer).items.map(item => ({ title: item.fields.title }));

  test('a page gets what the map gives, checked against its shape, and the same object while the answer is the same', async () => {
    const layer = createContractLayer({ client: client as never, state: {} as Record<string, StateSlice>, actions: {}, calls: CALLS, maps: MAPS, mappers: { 'posts.cards': toCards }, keepAs: 'maps' });
    const first = await layer.load(page);
    expect(first['posts']).toEqual([{ title: 'One' }, { title: 'Two' }]);
    const second = await layer.load(page);
    expect(second['posts']).toBe(first['posts']);
    layer.close();
  });

  test('a map that gives the wrong shape is refused by name', async () => {
    const layer = createContractLayer({ client: client as never, state: {} as Record<string, StateSlice>, actions: {}, calls: CALLS, maps: MAPS, keepAs: 'maps' });
    layer.registerMap('posts.cards', () => [{ heading: 'x' }]);
    await expect(layer.load(page)).rejects.toThrow('The map "posts.cards" gave something that does not fit its shape');
    layer.close();
  });

  test('a map is asked for by name: undeclared names are refused, unregistered code is said, and registering again keeps the first', async () => {
    const layer = createContractLayer({ client: client as never, state: {} as Record<string, StateSlice>, actions: {}, calls: CALLS, maps: MAPS, keepAs: 'maps' });
    expect(() => layer.registerMap('posts.other', toCards)).toThrow('There is no map named "posts.other"');
    await expect(layer.load(page)).rejects.toThrow('its code was not registered');
    layer.registerMap('posts.cards', toCards);
    const warned: unknown[] = [];
    const before = console.warn;
    console.warn = (...args: unknown[]) => warned.push(args[0]);
    try {
      layer.registerMap('posts.cards', toCards);
      layer.registerMap('posts.cards', () => []);
    } finally {
      console.warn = before;
    }
    expect(warned).toHaveLength(1);
    expect((await layer.load(page))['posts']).toEqual([{ title: 'One' }, { title: 'Two' }]);
    layer.close();
  });
});
