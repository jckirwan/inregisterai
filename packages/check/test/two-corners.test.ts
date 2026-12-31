import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { join } from 'node:path';
import { applyOverlay, check, readOverlay } from '../src/index.ts';
import { ROOT, SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** The two bars of the mistake file, given other settings. */
const bars = (first: Record<string, unknown>, second: Record<string, unknown>): string[] => {
  const overlay = readOverlay(join(ROOT, 'examples', 'mistakes', 'two-sticky-bars.json'));
  const text = JSON.stringify(overlay);
  let at = 0;
  const changed = JSON.parse(text.replace(/"use":"bar",/g, () => `"use":"bar","props":${JSON.stringify([first, second][at++])},`)) as typeof overlay;
  return codes(check(applyOverlay(SAMPLE, changed, 'mistake')));
};

describe('two bars on one edge (0199)', () => {
  test('two hugging bars at the two ends stand apart', () => {
    expect(bars({ hug: true, at: 'start' }, { hug: true, at: 'end' })).not.toContain('IR128');
  });

  test('two at one end, or one at the middle, would sit over each other', () => {
    expect(bars({ hug: true }, { hug: true, at: 'end' })).toContain('IR128');
    expect(bars({ hug: true, at: 'start' }, { hug: true, at: 'center' })).toContain('IR128');
  });
});
