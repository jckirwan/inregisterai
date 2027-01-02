import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkWith, WHOLE_CHECK_LIMIT } from './helpers.ts';
import { wordsInRem } from '../../migrate/src/words-in-rem.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Settings that each name the others many times: followed without a shared limit, they grow without end. */
const wide = (fallback: string): Record<string, string> => {
  const names = Array.from({ length: 12 }, (_, n) => `--palette-wide-${n}`);
  const all = names.map(name => `var(${name}${fallback})`).join(' ').repeat(4);
  return Object.fromEntries([...names.map(name => [name, all]), ['--text-body', `var(--palette-wide-0${fallback})`]]);
};

/** How long a check takes over one that changes nothing. */
const timed = (settings: Readonly<Record<string, string>>): { codes: string[]; ms: number } => {
  const start = performance.now();
  const found = checkWith(d => {
    Object.assign(d.brands['a'] as object, settings);
  });
  return { codes: found.filter(one => one.severity === 'error').map(one => one.code), ms: performance.now() - start };
};

describe('a size of words that points through many settings (0303)', () => {
  for (const fallback of ['', ', 1px']) {
    test(`is given up on quickly and refused, ${fallback === '' ? 'with no fallback' : 'with a fallback'}`, () => {
      const plain = timed({});
      const grown = timed(wide(fallback));
      expect(grown.codes.length).toBeGreaterThan(0);
      expect(grown.ms - plain.ms).toBeLessThan(1000);
    });
  }

  test('a long run of digits in a site file is read quickly by migrate', () => {
    const start = performance.now();
    wordsInRem(`--text-body: ${'1'.repeat(200_000)};\n${'--a: x\n'.repeat(20_000)}`);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
