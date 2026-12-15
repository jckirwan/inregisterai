import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const SETTINGS = ['--motion-quick', '--motion-steady', '--motion-ease', '--motion-rise', '--motion-wait'];

function brand(d: Mutable<Definition>, id: string): Record<string, string> {
  const tokens = d.brands[id];
  if (tokens === undefined) throw new Error(`no brand ${id}`);
  return tokens;
}

describe('motion settings', () => {
  test('they are optional settings with a default, and every brand carries them', () => {
    for (const name of SETTINGS) {
      expect(SAMPLE.optionalSettings[name]?.default).toBeDefined();
      for (const id of Object.keys(SAMPLE.brands)) expect(SAMPLE.brands[id]?.[name]).toBeDefined();
    }
  });

  test('the brands differ: calm, bold and slow', () => {
    const quick = (id: string): string | undefined => SAMPLE.brands[id]?.['--motion-quick'];
    expect(new Set(['a', 'b', 'c'].map(quick)).size).toBe(3);
  });

  test('a brand may turn motion off with 0s', () => {
    const problems = checkWith(d => {
      for (const id of Object.keys(d.brands)) {
        const tokens = brand(d, id);
        tokens['--motion-quick'] = '0s';
        tokens['--motion-steady'] = '0s';
        tokens['--motion-rise'] = '0px';
        tokens['--motion-wait'] = '0s';
      }
    });
    expect(problems).toEqual([]);
  });
});

describe('the times a brand gives a person to read (#226)', () => {
  test('a toast time under the product least of 5s, or one that is not a time, is refused (IR524)', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--notice-time'] = '2s';
      brand(d, 'b')['--notice-time'] = 'soon';
    });
    expect(problems.map(one => one.code)).toEqual(['IR524', 'IR524']);
    expect(problems[0]?.message).toContain('--notice-time');
    expect(problems[0]?.fix).toContain('5s');
  });

  test('a toast time at or over the least passes, and a brand may leave it to the default', () => {
    expect(checkWith(d => void (brand(d, 'a')['--notice-time'] = '5000ms'))).toEqual([]);
    expect(SAMPLE.optionalSettings['--notice-time']?.default).toBe('6s');
    expect(SAMPLE.optionalSettings['--tip-wait']?.default).toBe('300ms');
  });
});
