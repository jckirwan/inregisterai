import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test';

/** What the code that follows was asked, in order. */
const asked: unknown[] = [];
let refuses = false;
const real = await import('../src/follow.ts');
const whole = { ...real };
mock.module('../src/follow.ts', () => ({
  ...whole,
  followRegistry: (url: string) => {
    if (refuses) throw new Error('the address is not a registry');
    asked.push(['start', url]);
    return Object.assign(() => void asked.push('stop'), {
      subscribe: (keys: readonly string[]) => void asked.push(['subscribe', keys]),
      unsubscribe: (keys: readonly string[]) => void asked.push(['unsubscribe', keys]),
      reconnect: () => void asked.push('reconnect'),
    });
  },
}));
const { followRegistry, followBrand } = await import('../src/follow-later.ts');
const options = { keys: ['a'], onState: () => undefined };

beforeEach(() => {
  asked.length = 0;
  refuses = false;
});
afterAll(() => void mock.module('../src/follow.ts', () => whole));

describe('following, whose code comes after the page is drawn (0284)', () => {
  test('does what was asked of it before the code was here, in order, and then at once', async () => {
    const following = followRegistry('wss://registry.test/live', options);
    following.subscribe(['b']);
    following.unsubscribe(['a']);
    following.reconnect();
    expect(asked).toEqual([]);
    await Bun.sleep(20);
    expect(asked).toEqual([['start', 'wss://registry.test/live'], ['subscribe', ['b']], ['unsubscribe', ['a']], 'reconnect']);
    following.subscribe(['c']);
    expect(asked.at(-1)).toEqual(['subscribe', ['c']]);
    following();
    expect(asked.at(-1)).toBe('stop');
  });

  test('never starts when it was stopped first', async () => {
    followRegistry('wss://registry.test/live', options)();
    await Bun.sleep(20);
    expect(asked).toEqual([]);
  });

  test('says why when what it was given cannot be followed', async () => {
    refuses = true;
    const error = console.error;
    const said: string[] = [];
    console.error = (line: string) => void said.push(line);
    try {
      followRegistry('nowhere', options);
      await Bun.sleep(20);
    } finally {
      console.error = error;
    }
    expect(said).toEqual(['InRegisterAi: nowhere is not followed: the address is not a registry']);
  });

  test('a brand is not followed on a server', () => {
    expect(() => followBrand('https://registry.test')()).not.toThrow();
  });
});
