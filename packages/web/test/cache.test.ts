import { describe, expect, test } from 'bun:test';
import type { Action, Call, StateSlice } from '@inregister/definition';
import type { WebPageCard } from '../src/definition.ts';
import { createCache, stableText } from '../src/contract/cache.ts';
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
