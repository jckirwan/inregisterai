/**
 * A read is stopped when nobody can use its answer (#237): past its `wait`, when the visitor changes, and when the cache
 * lets its entry go. One listener leaving stops nothing, since the answer is shared.
 */
import { describe, expect, test } from 'bun:test';
import type { Call } from '@inregister/definition';
import { createCache } from '../src/contract/cache.ts';

const call = (wait: number): Call => ({ purpose: '.', backend: { method: 'GET', path: '/x' }, returns: { type: 'string' }, wait }) as unknown as Call;
const calls = { slow: call(20), mine: call(1000), open: call(1000) };
const after = (ms = 5): Promise<void> => new Promise(done => setTimeout(done, ms));

/** A client whose requests answer only when told to, or reject when their signal aborts, as `fetch` does. */
function held() {
  const asked: { readonly name: string; readonly signal: AbortSignal; answer(value: string): void }[] = [];
  return {
    asked,
    client: {
      call(name: string, _input?: unknown, init?: { signal?: AbortSignal }): Promise<unknown> {
        return new Promise((resolve, reject) => {
          const signal = init?.signal as AbortSignal;
          asked.push({ name, signal, answer: resolve });
          signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
        });
      },
    },
  };
}

describe('the signal of a read', () => {
  test('aborts when the wait passes, and the failure is the one it always was, with a fresh signal for the retry', async () => {
    const { asked, client } = held();
    const cache = createCache({ calls: () => calls, client, backoff: { first: 10, most: 10 } });
    const handle = cache.query('slow');
    const stop = handle.subscribe(() => {});
    await after(25);
    expect(asked[0]?.signal.aborted).toBe(true);
    expect(handle.get()).toMatchObject({ status: 'failed', error: 'The call "slow" took longer than 20 milliseconds.', fetching: false });
    await after(12);
    expect(asked).toHaveLength(2);
    expect(asked[1]?.signal.aborted).toBe(false);
    stop();
    cache.close();
  });

  test('is left alone when a listener leaves, the last one included', async () => {
    const { asked, client } = held();
    const cache = createCache({ calls: () => calls, client });
    const handle = cache.query('mine');
    const first = handle.subscribe(() => {});
    const second = handle.subscribe(() => {});
    first();
    second();
    expect(asked[0]?.signal.aborted).toBe(false);
    asked[0]?.answer('kept');
    await after();
    expect(handle.get().value).toBe('kept');
    cache.close();
  });

  test.each([
    ['a sign-out forgets the call', 'mine', undefined, false],
    ['the visitor changes, and the input may have held their value', 'open', { q: 'a' }, true],
  ])('aborts when %s', async (_why, name, input, changed) => {
    const { asked, client } = held();
    const cache = createCache({ calls: () => calls, client });
    const handle = cache.query(name, input);
    handle.subscribe(() => {});
    cache.forget(['mine'], changed);
    expect(asked[0]?.signal.aborted).toBe(true);
    await after();
    // Nothing is told it failed: a forgotten answer is not a failure.
    expect(handle.get().status).toBe('pending');
    expect(handle.get().failures).toBeUndefined();
    cache.close();
  });

  test('a public answer asked with no input is not stopped by a visitor change', () => {
    const { asked, client } = held();
    const cache = createCache({ calls: () => calls, client });
    cache.query('open').subscribe(() => {});
    cache.forget(['mine'], true);
    expect(asked[0]?.signal.aborted).toBe(false);
    cache.close();
  });

  test('aborts when the cache closes and drops every entry, and no listener hears a failure', async () => {
    const { asked, client } = held();
    const cache = createCache({ calls: () => calls, client });
    const handle = cache.query('mine');
    handle.subscribe(() => {});
    cache.close();
    expect(asked[0]?.signal.aborted).toBe(true);
    await after();
    expect(handle.get().status).toBe('pending');
    expect(handle.get().fetching).toBe(false);
  });
});
