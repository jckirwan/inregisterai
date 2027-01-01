import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkPage, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const word = { $word: 'plans.choose' };
const field = (use: string, props: Readonly<Record<string, unknown>>, text: Readonly<Record<string, string>> = {}) => codes(checkPage([{ use, props: { name: 'f', field: 'f', ...props }, text: Object.fromEntries(['label', ...Object.keys(text)].map(name => [name, word])) as never }]));

describe('a code in boxes (0193)', () => {
  const code = { boxes: true, maxlength: 6, autocomplete: 'one-time-code' };
  const wrong = { invalid: 'Six characters' };

  test('takes letters, a hidden PIN, a placeholder, groups and joined boxes', () => {
    expect(field('text-field', { ...code, letters: true }, wrong)).toEqual([]);
    expect(field('text-field', { ...code, digits: true, kind: 'password' }, wrong)).toEqual([]);
    expect(field('text-field', { ...code, digits: true, boxgroup: 3, joined: true }, { ...wrong, placeholder: '0' })).toEqual([]);
  });

  test('IR136: letters and digits fight, and grouping needs boxes', () => {
    expect(field('text-field', { ...code, digits: true, letters: true }, wrong)).toContain('IR136');
    expect(field('text-field', { boxgroup: 3 })).toContain('IR136');
  });
});

describe('a native select of several (0193)', () => {
  test('IR136: chosen and rows need multiple', () => {
    expect(field('select', { chosen: ['a'] })).toContain('IR136');
    expect(field('select', { rows: 4 })).toContain('IR136');
  });
});

describe('a text area rule (0193)', () => {
  test('IR136: a least length and a format need the invalid words', () => {
    expect(field('text-area', { minlength: 20 })).toContain('IR136');
    expect(field('text-area', { format: 'json' })).toContain('IR136');
    expect(field('text-area', { minlength: 20, rows: 1, maxrows: 4 }, { invalid: 'Too short' })).toEqual([]);
  });
});
