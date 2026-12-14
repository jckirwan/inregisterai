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
