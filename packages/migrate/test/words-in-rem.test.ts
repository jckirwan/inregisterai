import { describe, expect, test } from 'bun:test';
import { wordsInRem } from '../src/words-in-rem.ts';

describe("a drafted brand's sizes of words", () => {
  test('are written in rem at the same size, with the token they point at, and nothing else is', () => {
    const draft = '--font-size-base: 15px;\n--text-body: var(--font-size-base);\n--heading-size: clamp(24px, 1rem + 2vw, 34px); /* from x */\n--button-size: 14px;\n--radius-card: 12px;\n--space-2: 8px;\n';
    expect(wordsInRem(draft)).toBe('--font-size-base: 0.9375rem;\n--text-body: var(--font-size-base);\n--heading-size: clamp(1.5rem, 1rem + 2vw, 2.125rem); /* from x */\n--button-size: 0.875rem;\n--radius-card: 12px;\n--space-2: 8px;\n');
  });
});
