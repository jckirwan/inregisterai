import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { checkPage, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** What the check says of the settings. Rows typed into a test page raise rules about words, which are not looked at here. */
const on = (props: Record<string, unknown>): string[] =>
  codes(checkPage([{ use: 'plot', props: { rows: [], series: [{ value: 'v' }], ...props }, text: { label: { $word: 'nav.pricing' } } } as CompositionNode])).filter(code => code !== 'IR242' && code !== 'IR244');
const LIST = { across: true, values: 'both', valueplace: 'inside', barfill: 'soft', rowheight: 6, nokey: true, axes: 'none' };

describe('a plot drawn as a list, a bullet chart and banded cells (0261)', () => {
  test('takes each of them', () => {
    expect(on(LIST)).toEqual([]);
    expect(on({ look: 'cells', shade: 'bands', cellsize: 'small' })).toEqual([]);
    expect(on({ across: true, series: [{ value: 'v', narrow: true }, { value: 't', kind: 'mark' }] })).toEqual([]);
    expect(on({ series: [{ value: 'v', fall: 'data-2', fallfill: 'hatched' }] })).toEqual([]);
  });

  test('still refuses a tint with no figure, and the settings where they do nothing', () => {
    expect(on({ look: 'cells', shade: 'tint' })).toEqual(['IR136']);
    const { across: _, rowheight: __, ...upright } = LIST;
    expect(on(upright)).toEqual(['IR136']);
    expect(on({ across: true, barfill: 'soft' })).toEqual(['IR136']);
    expect(on({ rowheight: 6 })).toEqual(['IR136']);
    expect(on({ across: true, rowheight: 6, minheight: 'short' })).toEqual(['IR136']);
    expect(on({ look: 'pie', nokey: true })).toEqual(['IR136']);
  });
});
