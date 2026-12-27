import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { dropContrastSides, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Settings that give one part a look of its own, apart from the setting that drove it (issue 375). */

const set = (settings: Readonly<Record<string, string>>) =>
  checkWith(d => {
    dropContrastSides(d);
    Object.assign((d as Mutable<Definition>).brands['a'] ?? {}, settings);
  });
const wheres = (settings: Readonly<Record<string, string>>) => set(settings).map(problem => problem.where);

const ADDED = {
  '--tab-selected-surface': 'initial',
  '--radius-button': 'initial',
  '--table-head-surface': 'initial',
  '--card-line': 'initial',
  '--card-hover-surface': 'initial',
};

describe('every sample brand leaves the new settings unset', () => {
  test('so each part is drawn as it was', () => {
    checkWith(d => {
      for (const brand of Object.values(d.brands)) for (const [name, value] of Object.entries(ADDED)) expect([name, brand[name]]).toEqual([name, value]);
    });
  });
});

describe('a chosen tab with a fill of its own', () => {
  const filled = { '--tab-selected-surface': '#101418', '--tab-selected-text': '#ffffff' };

  test('a dark fill with light words passes, though the words are lost on the page', () => {
    expect(codes(set(filled))).toEqual([]);
  });

  test('IR505, once, when the words are lost on the fill', () => {
    expect(wheres({ '--tab-selected-surface': '#101418' })).toEqual(['brands/a.css: --tab-selected-text on --tab-selected-surface']);
  });

  test('with no fill the words are still held on the page and on the highlight', () => {
    const found = wheres({ '--tab-selected-text': '#ffffff' });
    expect(found).toContain('brands/a.css: --tab-selected-text on --color-surface');
    expect(found).toContain('brands/a.css: --tab-selected-text on --highlight-surface');
  });
});

describe('an underlined row with a fill and words of its own (0116)', () => {
  const pills = { '--tab-selected-surface': '#101418', '--tab-selected-text': '#ffffff' };

  test('no fill and dark words beside dark pills with light words passes', () => {
    expect(codes(set({ ...pills, '--tab-underline-surface': 'transparent', '--tab-underline-text': '#101418' }))).toEqual([]);
  });

  test('IR505 the words of the pills on no fill, and its own words on the fill of the pills or on the page', () => {
    expect(wheres({ ...pills, '--tab-underline-surface': 'transparent' })).toEqual(['brands/a.css: --tab-selected-text on --tab-underline-surface']);
    expect(wheres({ ...pills, '--tab-underline-text': '#101418' })).toEqual(['brands/a.css: --tab-underline-text on --tab-selected-surface']);
    expect(wheres({ '--tab-underline-text': '#ffffff' })).toContain('brands/a.css: --tab-underline-text on --color-surface');
  });
});

describe('a quiet button that takes the surface it is on', () => {
  test('a see-through quiet fill passes the floors, and is refused only where a page draws it in a dark area (IR528)', () => {
    const found = set({ '--button-quiet-surface': 'transparent', '--button-quiet-border-color': 'transparent' });
    expect(codes(found).filter(code => code !== 'IR528')).toEqual([]);
    for (const problem of found) expect(problem.message).toMatch(/inverse panel|wash/);
  });
});

describe('a table head and a card under a pointer with a fill', () => {
  test('a pale fill passes', () => {
    expect(codes(set({ '--table-head-surface': '#f2f4f8', '--card-hover-surface': '#f2f4f8', '--card-line': 'transparent' }))).toEqual([]);
  });

  test('IR505 words lost on either', () => {
    for (const name of ['--table-head-surface', '--card-hover-surface']) {
      const found = wheres({ [name]: '#101418' });
      expect(found).toContain(`brands/a.css: --color-text on ${name}`);
      expect(found).toContain(`brands/a.css: --color-muted on ${name}`);
      expect(found).toContain(`brands/a.css: --color-action on ${name}`);
    }
  });
});

describe('a tinted status label', () => {
  test('the success and warning washes hold their words', () => {
    for (const status of ['success', 'warning']) {
      expect(wheres({ [`--wash-${status}`]: '#101418' })).toContain(`brands/a.css: --wash-${status}-text on --wash-${status}`);
    }
  });
});

describe('the current page in a pager with words of its own', () => {
  test('light words on a dark fill pass, though the words are lost on the page', () => {
    expect(codes(set({ '--pages-current-surface': '#101418', '--pages-current-text': '#ffffff' }))).toEqual([]);
  });

  test('IR505 when they are lost on the fill, or on the page with no fill', () => {
    const at = 'brands/a.css: --pages-current-text on --pages-current-surface';
    expect(wheres({ '--pages-current-surface': '#101418', '--pages-current-text': '#222222' })).toEqual([at]);
    expect(wheres({ '--pages-current-text': '#ffffff' })).toEqual([at]);
  });

  test('left unset, the text colour is held on the fill, as it always was', () => {
    expect(wheres({ '--pages-current-surface': '#101418' })).toEqual(['brands/a.css: --color-text on --pages-current-surface']);
  });
});
