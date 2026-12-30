import { describe, expect, test } from 'bun:test';
import type { Action, Call, StateSlice } from '@inregister/definition';
import type { WebPageCard } from '../src/definition.ts';
import { changedKey, entryHash } from '@inregister/definition/plan';
import { createCache, DEFAULT_FRESH, FOLLOW_SHARE, stableText } from '../src/contract/cache.ts';
import { createContractLayer } from '../src/contract/layer.ts';

const CALLS = {
  'plans.list': { purpose: 'x', backend: { method: 'GET', path: '/plans' }, returns: { type: 'object', properties: { items: { type: 'array' }, total: { type: 'number' } }, required: ['items', 'total'] }, fresh: 60 },
  'team.list': { purpose: 'x', backend: { method: 'GET', path: '/team' }, takes: { type: 'object', properties: { teamId: { type: 'string' } } }, returns: { type: 'object', properties: { people: { type: 'array' } }, required: ['people'] }, wait: 100 },
  'team.invite': { purpose: 'x', backend: { method: 'POST', path: '/team/invite' }, returns: { type: 'object', properties: { ok: { type: 'boolean' } } } },
} as unknown as Record<string, Call>;

/** A client that counts what it is asked, and answers as the test says. */
function stand(answer: (name: string, input: unknown) => unknown = name => (name === 'plans.list' ? { items: [], total: 0 } : name === 'team.list' ? { people: [] } : { ok: true })) {
  const asked: string[] = [];
  return {
    asked,
    client: {
      call(name: string, input?: unknown) {
        asked.push(`${name}${input === undefined ? '' : ` ${stableText(input)}`}`);
        return Promise.resolve(answer(name, input));
      },
    },
  };
}

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) await new Promise(resolve => setTimeout(resolve, 1));
};

describe('one shared cache', () => {
  test('two pages that want plans.list share one fetch', async () => {
    const { asked, client } = stand();
    const layer = createContractLayer({ client: client as never, state: {} as Record<string, StateSlice>, actions: {}, calls: CALLS, keepAs: 'cache' });
    const page = (name: string): WebPageCard => ({ name, data: { plans: { call: 'plans.list' } } }) as unknown as WebPageCard;
    const [first, second] = await Promise.all([layer.load(page('landing-page')), layer.load(page('pricing-page'))]);
    expect(first).toEqual(second);
    await layer.load(page('pricing-page'));
    expect(asked).toEqual(['plans.list']);
    layer.close();
  });

  test('the same input in another order is the same entry', () => {
    expect(stableText({ b: 1, a: { d: 1, c: 2 } })).toBe(stableText({ a: { c: 2, d: 1 }, b: 1 }));
  });

  test('inviting someone fetches team.list again, for a page that is showing it', async () => {
    const { asked, client } = stand();
    const actions: Record<string, Action> = { 'team.invite': { purpose: 'x', call: 'team.invite', invalidates: ['team.list'] } };
    const layer = createContractLayer({ client: client as never, state: {} as Record<string, StateSlice>, actions, calls: CALLS, keepAs: 'cache' });
    const watching = layer.query('team.list', { teamId: 't-1' });
    const unwatch = watching.subscribe(() => undefined);
    await settle();
    expect(asked).toEqual(['team.list {"teamId":"t-1"}']);
    // A page that is not showing a query fetches nothing for it.
    layer.query('team.list', { teamId: 't-2' });
    await layer.run({ action: 'team.invite', args: {} });
    await settle();
    expect(asked).toEqual(['team.list {"teamId":"t-1"}', 'team.invite {}', 'team.list {"teamId":"t-1"}']);
    unwatch();
    layer.close();
  });
});

describe('the same answer again (issue 422)', () => {
  const again = async (first: unknown, second: unknown): Promise<{ same: boolean; at: boolean; value: unknown }> => {
    const answers = [first, second];
    let time = 1;
    const cache = createCache({ calls: () => CALLS, client: { call: () => Promise.resolve(answers.shift()) }, now: () => (time += 1) });
    const handle = cache.query('plans.list');
    handle.subscribe(() => undefined);
    await settle();
    const before = handle.get();
    cache.invalidate(['plans.list']);
    await settle();
    const after = handle.get();
    cache.close();
    return { same: before.value === after.value, at: (after.at ?? 0) > (before.at ?? 0) && !after.stale, value: after.value };
  };

  test('the same words in new objects keep the answer there was, now as new, whatever order the fields come in', async () => {
    expect(await again({ items: [{ id: 'a', n: 1 }], total: 1 }, { total: 1, items: [{ n: 1, id: 'a' }] })).toMatchObject({ same: true, at: true });
  });

  test('any difference is a new answer', async () => {
    const one = { items: [{ id: 'a' }], total: 1 };
    for (const other of [{ items: [{ id: 'b' }], total: 1 }, { items: [{ id: 'a', more: undefined }], total: 1 }, { items: [], total: 1 }, { items: [{ id: 'a' }, { id: 'a' }], total: 1 }, { items: [{ id: null }], total: 1 }]) {
      const seen = await again(one, other);
      expect(seen).toMatchObject({ same: false, at: true });
      expect(seen.value).toBe(other);
    }
    // Two dates look alike when only their fields are asked for.
    expect(await again({ items: [new Date(0)], total: 1 }, { items: [new Date(1)], total: 1 })).toMatchObject({ same: false });
  });
});

describe('what is kept', () => {
  test('an answer that dropped a field is refused with a warning, not kept', async () => {
    const said: string[] = [];
    const { client } = stand(() => ({ items: [] }));
    const cache = createCache({ calls: () => CALLS, client, warn: message => said.push(message) });
    await expect(cache.read('plans.list')).rejects.toThrow('does not fit');
    const handle = cache.query('plans.list');
    expect(handle.get().status).toBe('failed');
    expect(handle.get().value).toBeUndefined();
    expect(said.length).toBe(1);
    cache.close();
  });

  test('an old answer is still shown, and fetched again for the next ask', async () => {
    let clock = 0;
    const { asked, client } = stand();
    const cache = createCache({ calls: () => CALLS, client, now: () => clock });
    await cache.read('plans.list');
    clock = 30_000;
    await cache.read('plans.list');
    expect(asked.length).toBe(1);
    clock = 61_000;
    const old = await cache.read('plans.list');
    expect(old).toEqual({ items: [], total: 0 });
    await settle();
    expect(asked.length).toBe(2);
    cache.close();
  });

  test('a call that takes longer than its wait is failed with a timeout', async () => {
    const cache = createCache({ calls: () => CALLS, client: { call: () => new Promise(() => undefined) } });
    await expect(cache.read('team.list')).rejects.toThrow('longer than 100 milliseconds');
    cache.close();
  });

  test('two invalidations while a fetch is on its way give one more fetch, never more', async () => {
    let release: (value: unknown) => void = () => undefined;
    const asked: string[] = [];
    const client = {
      call: (name: string) => {
        asked.push(name);
        return new Promise(resolve => (release = resolve));
      },
    };
    const cache = createCache({ calls: () => CALLS, client });
    const handle = cache.query('team.list');
    handle.subscribe(() => undefined);
    cache.invalidate(['team.list']);
    cache.invalidate(['team.list']);
    release({ people: [] });
    await settle();
    release({ people: [] });
    await settle();
    expect(asked).toEqual(['team.list', 'team.list']);
    cache.close();
  });

  test('an entry no one listens to is dropped after a while', async () => {
    const { asked, client } = stand();
    const cache = createCache({ calls: () => CALLS, client, keepIdle: 5 });
    await cache.read('plans.list');
    await new Promise(resolve => setTimeout(resolve, 20));
    await cache.read('plans.list');
    expect(asked.length).toBe(2);
    cache.close();
  });
});

describe('the backend says data changed', () => {
  const WATCHED = {
    ...CALLS,
    'team.list': { ...CALLS['team.list'], changes: { by: ['teamId'] } },
  } as unknown as Record<string, Call>;

  /** A stand-in for the live socket: remembers who follows what, and lets a test send a signal. */
  function socket() {
    const followed = new Map<string, Set<() => void>>();
    return {
      followed,
      follow(key: string, onSignal: () => void) {
        const set = followed.get(key) ?? new Set();
        set.add(onSignal);
        followed.set(key, set);
        return () => {
          set.delete(onSignal);
          if (set.size === 0) followed.delete(key);
        };
      },
      send(key: string) {
        for (const listener of [...(followed.get(key) ?? [])]) listener();
      },
    };
  }

  test('an entry follows its own hash key and the call key, and a signal on its hash fetches it again', async () => {
    const live = socket();
    const { asked, client } = stand();
    const cache = createCache({ calls: () => WATCHED, client, follow: live.follow });
    const first = cache.query('team.list', { teamId: 't-1' });
    const second = cache.query('team.list', { teamId: 't-2' });
    first.subscribe(() => undefined);
    second.subscribe(() => undefined);
    await settle();
    const hash = await entryHash('team.list', ['teamId'], { teamId: 't-1' });
    expect(live.followed.has(changedKey('team.list'))).toBe(true);
    expect(live.followed.has(changedKey('team.list', hash))).toBe(true);
    expect(asked.length).toBe(2);
    live.send(changedKey('team.list', hash));
    await settle();
    // Only the entry whose hash was signalled is fetched again.
    expect(asked.filter(text => text.includes('t-1')).length).toBe(2);
    expect(asked.filter(text => text.includes('t-2')).length).toBe(1);
    // A signal for the whole call marks every entry.
    live.send(changedKey('team.list'));
    await settle();
    expect(asked.length).toBe(5);
    cache.close();
  });

  test('a call with no changes follows nothing', async () => {
    const live = socket();
    const { client } = stand();
    const cache = createCache({ calls: () => WATCHED, client, follow: live.follow });
    cache.query('plans.list').subscribe(() => undefined);
    await settle();
    expect(live.followed.size).toBe(0);
    cache.close();
  });

  test('when the service cannot follow a key, nothing breaks: the answer stays, goes old at its fresh time, and is fetched again', async () => {
    let clock = 0;
    // A socket whose follows are refused: it never sends a signal.
    const deaf = { follow: () => () => undefined };
    const { asked, client } = stand();
    const cache = createCache({ calls: () => WATCHED, client, follow: deaf.follow, now: () => clock });
    const seen: string[] = [];
    const query = cache.query('team.list', { teamId: 't-1' });
    query.subscribe(() => seen.push(query.get().status));
    await settle();
    expect(query.get().status).toBe('ready');
    expect(query.get().stale).toBe(false);
    clock = (DEFAULT_FRESH + 1) * 1000;
    // The next ask fetches again; the old answer is shown meanwhile.
    query.subscribe(() => undefined);
    await settle();
    expect(asked.length).toBe(2);
    expect(query.get().status).toBe('ready');
    expect(seen).not.toContain('failed');
    cache.close();
  });

  test('past its share of entries, a call is followed by its any key, for those with no key of their own', async () => {
    const live = socket();
    const { asked, client } = stand();
    const cache = createCache({ calls: () => WATCHED, client, follow: live.follow });
    for (let turn = 0; turn < FOLLOW_SHARE + 2; turn += 1) cache.query('team.list', { teamId: `t-${turn}` }).subscribe(() => undefined);
    await settle();
    expect(live.followed.has(changedKey('team.list', 'any'))).toBe(true);
    const before = asked.length;
    live.send(changedKey('team.list', 'any'));
    await settle();
    expect(asked.length).toBe(before + 2);
    cache.close();
  });

  test('after the connection came back, the entries of a call the backend can signal are marked old', async () => {
    const live = socket();
    const { asked, client } = stand();
    const cache = createCache({ calls: () => WATCHED, client, follow: live.follow });
    cache.query('team.list', { teamId: 't-1' }).subscribe(() => undefined);
    cache.query('plans.list').subscribe(() => undefined);
    await settle();
    cache.catchUp();
    await settle();
    // Only the call that can be signalled is fetched again.
    expect(asked.filter(text => text.startsWith('team.list')).length).toBe(2);
    expect(asked.filter(text => text.startsWith('plans.list')).length).toBe(1);
    cache.close();
  });

  test('closing the cache stops following', async () => {
    const live = socket();
    const { client } = stand();
    const cache = createCache({ calls: () => WATCHED, client, follow: live.follow });
    cache.query('team.list', { teamId: 't-1' }).subscribe(() => undefined);
    await settle();
    cache.close();
    expect(live.followed.size).toBe(0);
  });
});
