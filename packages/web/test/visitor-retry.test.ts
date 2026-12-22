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
      expect(await visitor.check({ routine: true })).toBe('signed-in');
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

type Answer = { signedIn: boolean; subject?: string };
const ANA: Answer = { signedIn: true, subject: 'ana' };
const never = (): Promise<Answer> => new Promise(() => undefined);
const fails = (status?: number) => (): Promise<Answer> => Promise.reject(Object.assign(new Error('no answer'), status === undefined ? {} : { status }));
const says = (answer: Answer) => (): Promise<Answer> => Promise.resolve(answer);

/** Each ask takes the next step; the last one repeats. */
function visitorAsking(steps: Array<() => Promise<Answer>>) {
  const forgotten: string[][] = [];
  const visitor = createVisitor({
    apis: { account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
    calls: { 'account.me': { purpose: 'Who I am.', backend: { method: 'GET', path: '/me', api: 'account' } } as never },
    slices: {},
    store: createStore<ContractState>({} as ContractState),
    cache: () => ({ forget: (names: string[]) => forgotten.push(names), invalidate: () => undefined }) as never,
    keepAs: 'answer-test',
    wait: 20,
    retry: 5,
    client: { session: () => (steps.length > 1 ? steps.shift()! : steps[0]!)(), signOut: async () => undefined },
  });
  return { visitor, forgotten };
}

async function until(done: () => boolean): Promise<void> {
  for (let tries = 0; tries < 200 && !done(); tries += 1) await Bun.sleep(5);
}

const NO_ANSWERS: Array<[string, () => Promise<Answer>]> = [['a timeout', never], ['a network error', fails()], ['a 500', fails(500)]];

describe('no answer is not an answer', () => {
  for (const [name, step] of NO_ANSWERS) {
    test(`${name} leaves a signed-in visitor as they were`, async () => {
      const { visitor, forgotten } = visitorAsking([says(ANA), step, says(ANA)]);
      await visitor.check();
      const before = forgotten.length;
      expect(await visitor.check({ routine: true })).toBe('signed-in');
      expect(forgotten).toHaveLength(before);
      visitor.close();
    });

    test(`${name} at the start shows the sign-in step after the wait, forgets nothing, and keeps asking`, async () => {
      let answers = false;
      const { visitor, forgotten } = visitorAsking([() => (answers ? says(ANA)() : step())]);
      void visitor.check();
      await until(() => visitor.status() === 'signed-out');
      expect(visitor.status()).toBe('signed-out');
      expect(forgotten.length).toBe(0);
      answers = true;
      await until(() => visitor.status() === 'signed-in');
      expect(visitor.status()).toBe('signed-in');
      visitor.close();
    });
  }

  for (const [name, step] of [['signedIn false', says({ signedIn: false })], ['a 401', fails(401)]] as const) {
    test(`${name}, even after the sign-in step was shown, signs out and forgets`, async () => {
      let answers = false;
      const { visitor, forgotten } = visitorAsking([() => (answers ? step() : fails()())]);
      void visitor.check();
      await until(() => visitor.status() === 'signed-out');
      answers = true;
      await until(() => forgotten.length > 0);
      expect(forgotten).toHaveLength(1);
      visitor.close();
    });
  }

  test('a check that finishes late never overrides a newer sign-in', async () => {
    let finish: (answer: Answer) => void = () => undefined;
    const { visitor } = visitorAsking([() => new Promise<Answer>(done => (finish = done)), says(ANA)]);
    const old = visitor.check();
    await visitor.check();
    finish({ signedIn: false });
    await old;
    expect(visitor.status()).toBe('signed-in');
    visitor.close();
  });

  test('a check that finishes late never overrides a sign-out', async () => {
    let finish: (answer: Answer) => void = () => undefined;
    const { visitor } = visitorAsking([says(ANA), () => new Promise<Answer>(done => (finish = done))]);
    await visitor.check();
    const old = visitor.check();
    await visitor.signOut();
    finish(ANA);
    await old;
    expect(visitor.status()).toBe('signed-out');
    visitor.close();
  });
});

describe('someone may have just signed in, and the ask gets no answer', () => {
  /** A tab on its own channel. `next` is what its asks get now. */
  function tab(keepAs: string) {
    const state = { next: says(ANA), asks: 0 };
    const store = createStore<ContractState>({} as ContractState);
    const visitor = createVisitor({
      apis: { account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
      calls: { 'account.me': { purpose: 'Who I am.', backend: { method: 'GET', path: '/me', api: 'account' } } as never },
      slices: {},
      store,
      cache: () => ({ forget: () => undefined, invalidate: () => undefined }) as never,
      keepAs,
      wait: 1000,
      retry: 5,
      client: { session: () => ((state.asks += 1), state.next()) },
    });
    return { visitor, state };
  }
  const heard = (): Promise<void> => Bun.sleep(30);
  const BEN: Answer = { signedIn: true, subject: 'ben' };

  test('after the site’s own sign-in step, the visitor shown before is forgotten and it keeps asking', async () => {
    const { visitor, state } = tab('switch-site');
    await visitor.check();
    const turn = visitor.turn();
    state.next = fails();
    expect(await visitor.check()).toBe('unknown');
    expect(visitor.turn()).toBeGreaterThan(turn);
    state.next = says(BEN);
    await until(() => visitor.status() === 'signed-in');
    expect(visitor.subject()).toBe('ben');
    visitor.close();
  });

  test('another tab signing in as someone else forgets the first visitor at once', async () => {
    const one = tab('switch-tabs');
    await one.visitor.check();
    one.state.next = fails();
    const two = tab('switch-tabs');
    two.state.next = says(BEN);
    const turn = one.visitor.turn();
    await two.visitor.check();
    await heard();
    expect(one.visitor.status()).toBe('unknown');
    expect(one.visitor.turn()).toBeGreaterThan(turn);
    one.state.next = says(BEN);
    await until(() => one.visitor.status() === 'signed-in');
    expect(one.visitor.subject()).toBe('ben');
    one.visitor.close();
    two.visitor.close();
  });

  test('another tab signing in as the same visitor changes nothing', async () => {
    const one = tab('same-tabs');
    await one.visitor.check();
    const turn = one.visitor.turn();
    one.state.next = fails();
    const two = tab('same-tabs');
    await two.visitor.check();
    await heard();
    expect(one.visitor.status()).toBe('signed-in');
    expect(one.visitor.turn()).toBe(turn);
    expect(one.state.asks).toBe(1);
    one.visitor.close();
    two.visitor.close();
  });

  test('tabs whose ids for one visitor differ do not keep telling each other', async () => {
    const one = tab('loop-tabs');
    await one.visitor.check();
    one.state.next = says({ signedIn: true, subject: 'one' });
    const two = tab('loop-tabs');
    two.state.next = says({ signedIn: true, subject: 'two' });
    await two.visitor.check();
    await Bun.sleep(100);
    expect(one.state.asks).toBeLessThanOrEqual(2);
    expect(two.state.asks).toBeLessThanOrEqual(2);
    one.visitor.close();
    two.visitor.close();
  });
});

test('an answer to an ask made before the sign-in step does not clear the suspicion', async () => {
  const waiting: Array<{ resolve: (answer: Answer) => void; reject: (error: Error) => void }> = [];
  let first = true;
  const { visitor } = visitorAsking([() => (first ? ((first = false), Promise.resolve(ANA)) : new Promise<Answer>((resolve, reject) => waiting.push({ resolve, reject })))]);
  await visitor.check();
  const older = visitor.check({ routine: true });
  const site = visitor.check();
  waiting[0]?.resolve(ANA);
  await older;
  waiting[1]?.reject(new Error('offline'));
  await site;
  expect(visitor.status()).toBe('unknown');
  visitor.close();
});
