import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { FORMATTER_KINDS, MISSING_WORD as DEFINITION_MISSING_WORD, loadDefinition } from '@inregister/definition';
import { monthAndYear } from '../src/blocks/dates.ts';
import { MISSING_WORD, formatValue, formatWith, localeOf } from '../src/format.ts';
import { resolveText, resolveValue } from '../src/render/resolve.ts';
import type { Language, Scope } from '../src/render/resolve.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const FORMATTERS = SAMPLE.formatters ?? {};

/** The words of a case's language: the language itself, or the language a tag with a region is in. */
const wordsFor = (tag: string) => SAMPLE.words[tag] ?? SAMPLE.words[tag.split('-')[0] ?? ''] ?? {};

const scopeIn = (language: Language, data: Readonly<Record<string, unknown>>): Scope => ({ props: {}, text: {}, content: undefined, data, state: undefined, vars: {}, slots: {}, language });

describe('named formatters on the web (0067)', () => {
  test('the runtime and the definition name the same missing word', () => {
    expect(MISSING_WORD).toBe(DEFINITION_MISSING_WORD);
  });

  test('the sample has a formatter of every kind the web codes', () => {
    expect([...new Set(Object.values(FORMATTERS).map(formatter => formatter.kind))].sort()).toEqual([...FORMATTER_KINDS].sort());
  });

  for (const [name, formatter] of Object.entries(FORMATTERS)) {
    formatter.cases.forEach((example, index) => {
      test(`${name}, case ${index + 1}: ${JSON.stringify(example.value)} in ${example.language} gives ${JSON.stringify(example.gives)}`, () => {
        expect(formatValue(name, FORMATTERS, example.value, example.args ?? {}, { locale: example.language, words: wordsFor(example.language) })).toBe(example.gives);
      });
    });
  }

  test('a bind shown "as" a formatter is written for the page\'s language and region', () => {
    const bind = { $bind: 'data.total', as: 'money', args: { currency: 'NZD' } };
    const english: Language = { id: 'en', words: wordsFor('en'), formatters: FORMATTERS };
    const newZealand: Language = { ...english, locale: localeOf('en', 'NZ') };
    expect(resolveValue(bind, scopeIn(english, { total: 1234.5 }))).toBe('NZ$1,234.50');
    expect(resolveValue(bind, scopeIn(newZealand, { total: 1234.5 }))).toBe('$1,234.50');
    expect(resolveValue(bind, scopeIn(english, {}))).toBe('Not known');
  });

  test('a page number in a language with its own digits is written in them', () => {
    const arabic: Language = { id: 'ar-EG', words: {}, formatters: FORMATTERS };
    expect(resolveText({ $bind: 'data.page', as: 'number' }, scopeIn(arabic, { page: 12 }), arabic)).toBe('١٢');
  });

  test('a formatter the definition does not name shows the value as it is', () => {
    expect(formatValue('nope', FORMATTERS, 12, {}, { locale: 'en', words: {} })).toBe('12');
  });

  test('a region is added to the language, and a region that is not one is left out', () => {
    expect(localeOf('en', 'NZ')).toBe('en-NZ');
    expect(localeOf('fr', undefined)).toBe('fr');
    expect(localeOf('fr', 'not a region')).toBe('fr');
  });

  test('the month formatter and a date-time showing a month read the same', () => {
    for (const locale of ['en', 'es', 'fr', 'ar-EG']) expect(formatWith({ kind: 'date', shows: 'month' }, '2026-12', {}, { locale, words: {} })).toBe(monthAndYear(locale, '2026-12'));
  });

  test('the amount atom\'s kinds read the same as before formatters', () => {
    const plain = { locale: 'en', words: {} };
    expect(formatWith({ kind: 'money', currency: 'EUR' }, 19, {}, plain)).toBe(new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' }).format(19));
    expect(formatWith({ kind: 'percent' }, 0.12345, {}, plain)).toBe(new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 }).format(0.12345));
    expect(formatWith({ kind: 'number' }, 1234.5678, {}, plain)).toBe(new Intl.NumberFormat('en').format(1234.5678));
    expect(formatWith({ kind: 'money', currency: 'XX1' }, 3, {}, plain)).toBe('3');
  });
});

describe('sentences built from parts (#293)', () => {
  const english: Language = {
    id: 'en',
    formatters: FORMATTERS,
    words: {
      ...wordsFor('en'),
      'rank.of': '{rank} highest of {count}',
      'team.size': { one: '{count} person', other: '{count} people' },
      'race.place': { one: 'first-form {count}', two: 'second-form {count}', few: 'third-form {count}', other: 'other-form {count}' },
    },
  };
  const at = (data: Readonly<Record<string, unknown>>) => scopeIn(english, data);

  test('"3rd highest of 12": each blank written by its formatter', () => {
    const ref = { $word: 'rank.of', values: { rank: { $bind: 'data.rank', as: 'ordinal' }, count: { $bind: 'data.total', as: 'number' } } };
    expect(resolveText(ref, at({ rank: 3, total: 12 }), english)).toBe('3rd highest of 12');
    expect(resolveText(ref, at({ rank: 3, total: 1200 }), english)).toBe('3rd highest of 1,200');
  });

  test('a count written by a formatter still picks the form by its number', () => {
    const ref = { $word: 'team.size', values: { count: { $bind: 'data.n', as: 'number' } } };
    expect(resolveText(ref, at({ n: 1 }), english)).toBe('1 person');
    expect(resolveText(ref, at({ n: 2 }), english)).toBe('2 people');
  });

  test('a place shown by an ordinal formatter picks the form by the ordinal rules', () => {
    const ref = { $word: 'race.place', values: { count: { $bind: 'data.place', as: 'ordinal' } } };
    expect(resolveText(ref, at({ place: 1 }), english)).toBe('first-form 1st');
    expect(resolveText(ref, at({ place: 2 }), english)).toBe('second-form 2nd');
    expect(resolveText(ref, at({ place: 23 }), english)).toBe('third-form 23rd');
    expect(resolveText(ref, at({ place: 11 }), english)).toBe('other-form 11th');
  });

  test('the blank named count picks the form, wherever it is written', () => {
    const ref = { $word: 'team.size', values: { rank: { $bind: 'data.rank' }, count: { $bind: 'data.n' } } };
    expect(resolveText(ref, at({ rank: 1, n: 5 }), english)).toBe('5 people');
  });
});
