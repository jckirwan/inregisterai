import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test';
import { timings } from '../src/render/timing.ts';
import type { StepTiming } from '@inregister/definition';

/** When a step of an event acts (0134), on a clock the test moves. */
beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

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
    jest.advanceTimersByTime(200);
    hear('ab');
    jest.advanceTimersByTime(299);
    expect(ran).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(ran).toEqual(['ab']);
    hear('abc');
    jest.advanceTimersByTime(300);
    expect(ran).toEqual(['ab', 'abc']);
  });

  test('throttle: at once, then once in that time with the newest, and none when nothing came', () => {
    const { ran, hear } = one({ throttle: 200 });
    hear('a');
    hear('b');
    hear('c');
    expect(ran).toEqual(['a']);
    jest.advanceTimersByTime(200);
    expect(ran).toEqual(['a', 'c']);
    hear('d');
    expect(ran).toEqual(['a', 'c']);
    jest.advanceTimersByTime(200);
    expect(ran).toEqual(['a', 'c', 'd']);
    jest.advanceTimersByTime(1000);
    expect(ran).toEqual(['a', 'c', 'd']);
    hear('e');
    expect(ran).toEqual(['a', 'c', 'd', 'e']);
  });

  test('delay: that long after each event', () => {
    const { ran, hear } = one({ delay: 500 });
    hear('a');
    jest.advanceTimersByTime(100);
    hear('b');
    jest.advanceTimersByTime(400);
    expect(ran).toEqual(['a']);
    jest.advanceTimersByTime(100);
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
      jest.advanceTimersByTime(100);
      hear('b');
      jest.advanceTimersByTime(1000);
      expect(ran).toEqual(['a']);
    }
  });

  test('two steps keep their own time, and so do two copies of a node', () => {
    const time = timings();
    const ran: string[] = [];
    time('value 0', { debounce: 100 }, () => void ran.push('first'));
    time('value 1', { debounce: 100 }, () => void ran.push('second'));
    timings()('value 0', { debounce: 100 }, () => void ran.push('another copy'));
    jest.advanceTimersByTime(100);
    expect(ran).toEqual(['first', 'second', 'another copy']);
  });
});
