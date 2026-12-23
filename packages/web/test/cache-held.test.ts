/** A query handle that is kept after the cache let its entry go (0075, 0092). */
import { describe, expect, test } from 'bun:test';
import { createCache } from '../src/contract/cache.ts';

const calls = { mine: { purpose: '.', backend: { method: 'GET', path: '/mine' }, returns: { type: 'string' } } } as never;
const after = (ms = 5): Promise<void> => new Promise(done => setTimeout(done, ms));

describe('a held query handle', () => {
  test('forgetting reaches every handle of a question, one that listens again included', async () => {
    const cache = createCache({ calls: () => calls, client: { call: async () => 'first' } });
    const early = cache.query('mine');
    cache.forget(['mine'], true);
    const late = cache.query('mine');
    late.subscribe(() => {});
    await after();
    early.subscribe(() => {});
    await after();
    expect(early.get()).toBe(late.get());
    cache.forget(['mine'], true);
    expect([early.get().value, late.get().value]).toEqual([undefined, undefined]);
    cache.close();
  });

  test('an entry let go for being idle holds no answer', async () => {
    const cache = createCache({ calls: () => calls, client: { call: async () => 'first' }, keepIdle: 1 });
    const handle = cache.query('mine');
    const stop = handle.subscribe(() => {});
    await after();
    stop();
    await after(20);
    expect(handle.get().value).toBeUndefined();
    handle.subscribe(() => {});
    await after();
    expect(handle.get().value).toBe('first');
    cache.close();
  });
});
