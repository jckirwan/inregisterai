import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { timings } from '../src/render/timing.ts';
import type { StepTiming } from '@inregister/definition';

/**
 * When a step of an event acts (0156), on a clock the test moves. Bun's own fake timers cannot be moved on in every version
 * in use, so the clock is written here. The real one is put back after each test, since other files share the process.
 */
const real = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, now: Date.now };
let clock = 0;
let timers = new Map<number, { at: number; run: () => void }>();
let made = 0;
beforeEach(() => {
  clock = 1_000_000;
  timers = new Map();
  Date.now = () => clock;
  Reflect.set(globalThis, 'setTimeout', (run: () => void, ms = 0) => (timers.set((made += 1), { at: clock + ms, run }), made));
  Reflect.set(globalThis, 'clearTimeout', (id: number | undefined) => void (id !== undefined && timers.delete(id)));
});
afterEach(() => {
  Date.now = real.now;
  Reflect.set(globalThis, 'setTimeout', real.setTimeout);
  Reflect.set(globalThis, 'clearTimeout', real.clearTimeout);
});
/** Moves the clock on, and runs what falls due in its order. */
const pass = (ms: number): void => {
  const until = clock + ms;
  for (;;) {
    const [next] = [...timers].filter(([, timer]) => timer.at <= until).sort(([a, x], [b, y]) => x.at - y.at || a - b);
    if (next === undefined) break;
    timers.delete(next[0]);
    clock = next[1].at;
    next[1].run();
  }
  clock = until;
};

const one = (timing: StepTiming) => {
  const time = timings();
  const ran: string[] = [];
  const hear = (word: string): void => {
    if (time('value 0', timing, () => void ran.push(word))) ran.push(`${word} at once`);
  };
  return { ran, hear };
};

describe('when a step acts', () => {
  test('with nothing said, at once, each time', () => {
    const { ran, hear } = one({});
    hear('a');
    hear('b');
    expect(ran).toEqual(['a at once', 'b at once']);
  });

  test('debounce: once the event is quiet, with the newest', () => {
    const { ran, hear } = one({ debounce: 300 });
    hear('a');
    pass(200);
    hear('ab');
    pass(299);
    expect(ran).toEqual([]);
    pass(1);
    expect(ran).toEqual(['ab']);
    hear('abc');
    pass(300);
    expect(ran).toEqual(['ab', 'abc']);
  });

  test('throttle: at once, then once in that time with the newest, and none when nothing came', () => {
    const { ran, hear } = one({ throttle: 200 });
    hear('a');
    hear('b');
    hear('c');
    expect(ran).toEqual(['a']);
    pass(200);
    expect(ran).toEqual(['a', 'c']);
    hear('d');
    expect(ran).toEqual(['a', 'c']);
    pass(200);
    expect(ran).toEqual(['a', 'c', 'd']);
    pass(1000);
    expect(ran).toEqual(['a', 'c', 'd']);
    hear('e');
    expect(ran).toEqual(['a', 'c', 'd', 'e']);
  });

  test('delay: that long after each event', () => {
    const { ran, hear } = one({ delay: 500 });
    hear('a');
    pass(100);
    hear('b');
    pass(400);
    expect(ran).toEqual(['a']);
    pass(100);
    expect(ran).toEqual(['a', 'b']);
  });

  test('once: the first time only, alone and with each wait', () => {
    const alone = one({ once: true });
    alone.hear('a');
    alone.hear('b');
    expect(alone.ran).toEqual(['a at once']);
    for (const timing of [{ debounce: 100 }, { throttle: 100 }, { delay: 100 }] as const) {
      const { ran, hear } = one({ ...timing, once: true });
      hear('a');
      pass(100);
      hear('b');
      pass(1000);
      expect(ran).toEqual(['a']);
    }
  });

  test('two steps keep their own time, and so do two copies of a node', () => {
    const time = timings();
    const ran: string[] = [];
    time('value 0', { debounce: 100 }, () => void ran.push('first'));
    time('value 1', { debounce: 100 }, () => void ran.push('second'));
    timings()('value 0', { debounce: 100 }, () => void ran.push('another copy'));
    pass(100);
    expect(ran).toEqual(['first', 'second', 'another copy']);
  });
});
