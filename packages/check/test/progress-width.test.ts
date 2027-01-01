import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkPage, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const bar = (props: Readonly<Record<string, unknown>>) => codes(checkPage([{ use: 'progress', props, text: { label: { $word: 'nav.pricing' } } } as never]));

describe('a width step on a progress bar (0216)', () => {
  test('a straight bar takes one', () => {
    expect(bar({ value: 0.5, width: 'thumb' })).toEqual([]);
  });

  test('an upright bar does not: its size is its height (IR136)', () => {
    expect(bar({ value: 0.5, width: 'thumb', upright: true, boxheight: 'xs' })).toEqual(['IR136']);
  });
});
