import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import type { Overlay } from '../src/index.ts';
import { rowFloors } from '../src/row-floors.ts';
import { SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A page with one table, and a brand setting if one is changed. */
function page(props: Readonly<Record<string, unknown>>, brand?: Readonly<Record<string, string>>): string[] {
  const overlay: Overlay = {
    entries: [
      {
        name: 'records-page',
        level: 'page',
        kind: 'composition',
        route: '/records',
        purpose: 'Shows records.',
        composition: [{ use: 'page-shell', slots: { main: [{ use: 'table', props, text: { caption: { $word: 'nav.pricing' } }, slots: { headers: [{ use: 'text', text: { text: { $word: 'nav.pricing' } } }] } }] } }],
      } as never,
    ],
    ...(brand === undefined ? {} : { brands: { a: brand } }),
  };
  return [...new Set(codes(check(applyOverlay(SAMPLE, overlay, 'test'))))];
}

describe('table settings that fight (#354)', () => {
  test('IR136: sticky heads or room by side on a grid, and fine room beside padding', () => {
    expect(page({ stickyheads: true, cellroom: 'fine', paddinginline: 1 })).toEqual([]);
    expect(page({ look: 'grid', stickyheads: true })).toEqual(['IR136']);
    expect(page({ look: 'grid', paddingblock: 1 })).toEqual(['IR136']);
    expect(page({ padding: 2, cellroom: 'fine' })).toEqual(['IR136']);
  });
});

describe('table settings that go together (#357)', () => {
  test('IR136: a page that scrolls needs heads that stay, a direction needs its column, and one column heads a row', () => {
    expect(page({ stickyheads: true, pagescroll: true, sortcolumn: 1, direction: 'ascending', rowheadercolumn: 1 })).toEqual([]);
    expect(page({ pagescroll: true })).toEqual(['IR136']);
    expect(page({ direction: 'ascending' })).toEqual(['IR136']);
    expect(page({ rowheader: true, rowheadercolumn: 1 })).toEqual(['IR136']);
  });
});

describe('words on a tinted row are held by floors (#354)', () => {
  // The sample's atoms page tints rows and asks for hover, so the sample itself is held to these.
  test('a tint too strong to read through is refused', () => {
    expect(page({ rowtones: ['warning'] })).toEqual([]);
    expect(page({ rowtones: ['warning'] }, { '--row-tint': '90%' })).toEqual(['IR505']);
    expect(page({ rowhover: true }, { '--row-hover-tint': '90%' })).toEqual(['IR505']);
  });

  test('a definition that tints no row is not held to them', () => {
    const { ['atoms-page']: _atoms, ...entries } = SAMPLE.entries;
    expect(rowFloors({ ...SAMPLE, entries }).floors).toEqual([]);
    expect(rowFloors(SAMPLE).floors.length).toBeGreaterThan(0);
  });
});
