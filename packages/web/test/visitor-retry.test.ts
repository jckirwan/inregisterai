import { describe, expect, test } from 'bun:test';
import { createStore } from '../src/contract/store.ts';
import type { ContractState } from '../src/contract/store.ts';
import { createVisitor } from '../src/contract/visitor.ts';

/** A gateway that cannot tell (0075): 503, or 409 while another copy's renewal reaches the browser. */
function visitorWith(answers: Array<number | boolean>) {
  const forgotten: string[][] = [];
  const store = createStore<ContractState>({} as ContractState);
  const visitor = createVisitor({
    apis: { account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
    calls: { 'account.me': { purpose: 'Who I am.', backend: { method: 'GET', path: '/me', api: 'account' } } as never },
    slices: {},
    store,
    cache: () => ({ forget: (names: string[]) => forgotten.push(names), invalidate: () => undefined }) as never,
    keepAs: 'retry-test',
    retry: 5,
    client: {
      session: async () => {
        const next = answers.length > 1 ? answers.shift() : answers[0];
        if (typeof next === 'number') throw Object.assign(new Error('cannot tell'), { status: next });
        return { signedIn: next === true, ...(next === true ? { subject: 'ana' } : {}) };
      },
    },
  });
  return { visitor, forgotten };
}

describe('a gateway that cannot tell is asked again, and is not "signed out"', () => {
  for (const status of [503, 409]) {
    test(`a signed-in visitor stays signed in through a ${status}`, async () => {
      const { visitor, forgotten } = visitorWith([true, status, true]);
      await visitor.check();
      const before = forgotten.length;
      expect(await visitor.check()).toBe('signed-in');
      expect(forgotten).toHaveLength(before);
      visitor.close();
    });
  }

  test('at the start, the status stays unknown and the ask is made again until the gateway answers', async () => {
    const { visitor, forgotten } = visitorWith([503, 503, true]);
    expect(await visitor.check()).toBe('unknown');
    expect(forgotten).toHaveLength(0);
    for (let tries = 0; tries < 100 && visitor.status() !== 'signed-in'; tries += 1) await Bun.sleep(5);
    expect(visitor.status()).toBe('signed-in');
    visitor.close();
  });
});
