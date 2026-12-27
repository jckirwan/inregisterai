import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { dropContrastSides, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const NEAR_BLACK = '#101418';
const NEAR_WHITE = '#f7f7f5';

const set = (id: string, settings: Readonly<Record<string, string>>) =>
  checkWith(d => {
    dropContrastSides(d);
    Object.assign((d as Mutable<Definition>).brands[id] ?? {}, settings);
  });

describe('the colours of a chosen control (#360)', () => {
  test('all three are unset in every sample brand, so each draws as before', () => {
    checkWith(d => {
      for (const brand of Object.values(d.brands)) {
        for (const name of ['--chosen-surface', '--chosen-text', '--chosen-line']) expect(brand[name]).toBe('initial');
      }
    });
  });

  test('a near-black chosen control with near-white words and a matching edge passes, by settings alone', () => {
    for (const id of ['a', 'b']) {
      expect(codes(set(id, { '--chosen-surface': NEAR_BLACK, '--chosen-text': NEAR_WHITE, '--chosen-line': NEAR_BLACK }))).toEqual([]);
    }
    // Brand c is the dark one: its chosen control is the other way round.
    expect(codes(set('c', { '--chosen-surface': NEAR_WHITE, '--chosen-text': NEAR_BLACK, '--chosen-line': NEAR_WHITE }))).toEqual([]);
  });

  test('the tick box settings could not: a matching edge on a tick box is an outline nobody sees', () => {
    expect(codes(set('a', { '--pick-surface': NEAR_BLACK, '--pick-line': NEAR_BLACK }))).toContain('IR505');
  });

  test('IR505 words that are not readable on the chosen surface', () => {
    const found = set('a', { '--chosen-surface': NEAR_BLACK, '--chosen-text': '#444444' });
    expect(codes(found)).toEqual(['IR505']);
    expect(found[0]?.where).toBe('brands/a.css: --chosen-text on --chosen-surface');
  });

  test('IR505 a dark chosen surface whose words were left to follow the page', () => {
    const found = set('a', { '--chosen-surface': NEAR_BLACK });
    expect(codes(found)).toEqual(['IR505']);
    expect(found[0]?.message).toContain('"--color-text"');
  });

  test('IR505 words set near-white on a surface left to follow the tick box', () => {
    const found = set('a', { '--chosen-text': NEAR_WHITE });
    expect(codes(found)).toEqual(['IR505']);
    expect(found[0]?.where).toBe('brands/a.css: --chosen-text on --pick-surface');
  });

  test('IR505 an edge that cannot be seen on the page', () => {
    const found = set('a', { '--chosen-line': '#fdfdfd' });
    // Said for the plain page, and again where brand a's backdrop is strongest, as every floor on the page is.
    expect([...new Set(codes(found))]).toEqual(['IR505']);
    expect(found.map(problem => problem.where)).toContain('brands/a.css: --chosen-line on --color-surface');
  });
});
