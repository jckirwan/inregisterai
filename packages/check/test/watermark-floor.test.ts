import { describe, expect, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import { SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

describe('words over a watermark are read in every brand', () => {
  const aboutIt = (brands: Record<string, Record<string, string>>) =>
    check(applyOverlay(SAMPLE, { brands }, 'test.json')).filter(problem => problem.message.includes('--watermark-ink'));

  test('the ink as it comes passes every brand, side and contrast', () => {
    expect(aboutIt({})).toEqual([]);
  }, WHOLE_CHECK_LIMIT);

  test.each(Object.keys(SAMPLE.brands))('an ink as dark as the words is refused in brand %s', brand => {
    expect(aboutIt({ [brand]: { '--watermark-ink': 'var(--color-text)' } }).length).toBeGreaterThan(0);
  }, WHOLE_CHECK_LIMIT);
});
