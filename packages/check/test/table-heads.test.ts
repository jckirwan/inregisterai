import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import type { Overlay } from '../src/index.ts';
import { SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { use: 'text', text: { text: { $word: 'nav.pricing' } } };

/** A page with one table. */
function page(props: Readonly<Record<string, unknown>>, slots: Readonly<Record<string, unknown>>): string[] {
  const overlay: Overlay = {
    entries: [
      {
        name: 'records-page',
        level: 'page',
        kind: 'composition',
        route: '/records',
        purpose: 'Shows records.',
        composition: [{ use: 'page-shell', slots: { main: [{ use: 'table', props, text: { caption: { $word: 'nav.pricing' } }, slots }] } }],
      } as never,
    ],
  };
  return [...new Set(codes(check(applyOverlay(SAMPLE, overlay, 'test'))))];
}

describe('a table with no column heads (0253)', () => {
  test('passes with its number of columns and its row headers', () => {
    expect(page({ columncount: 2, rowheadercolumns: '1' }, { cells: [words, words] })).toEqual([]);
  });

  test('IR136 without row headers, IR247 with neither heads nor a number of columns', () => {
    expect(page({ columncount: 2 }, { cells: [words, words] })).toEqual(['IR136']);
    expect(page({}, { cells: [words] })).toEqual(['IR247']);
  });
});

describe('groups named by keys (0218)', () => {
  test('need no groupspans', () => {
    expect(page({ groupkeys: ['a'] }, { headers: [words], groups: [words], cells: [words] })).toEqual([]);
    expect(page({}, { headers: [words], groups: [words], cells: [words] })).toEqual(['IR248']);
  });
});
