import { describe, expect, test } from 'bun:test';
import { SHIPPED_HELPERS } from '@inregister/definition';
import { HOLDS } from '../../definition/src/steps.ts';
import { NAMES_A_FIELD } from '../../check/src/address-flow.ts';
import helpers from '../../../definition/helpers.json';
import { formatWith } from '../src/format.ts';
import { runHelper } from '../src/helpers.ts';
import { withWork } from '../src/work.ts';

/** The helpers and formatter settings of 0211. */
const run = (name: string, value: unknown, args: Record<string, unknown> = {}) => runHelper(name, value, args, 'en');
const en = { locale: 'en', words: {} };

describe('every shipped helper', () => {
  test('says what its answer can hold, so the size limit of a site helper counts it', () => {
    expect(SHIPPED_HELPERS.filter(name => !Object.hasOwn(HOLDS, name))).toEqual([]);
  });

  test('has each of its settings that names a field listed for the secret trace', () => {
    const unlisted = Object.entries(helpers as unknown as Record<string, { takes?: Record<string, any> }>).flatMap(([name, card]) => {
      // `where` names its fields inside each test, which the trace reads by itself.
      if (name === 'where') return [];
      const takes = card.takes?.['type'] === 'object' ? card.takes['properties'] : (card.takes ?? {});
      return Object.entries(takes as Record<string, unknown>).flatMap(([written, shape]) => {
        const arg = written.replace(/\?$/, '');
        return JSON.stringify(shape).includes('field') && JSON.stringify(shape).includes('field-of-value') && !NAMES_A_FIELD[name]?.includes(arg) ? [`${name}.${arg}`] : [];
      });
    });
    expect(unlisted).toEqual([]);
    expect(NAMES_A_FIELD['computed']).toContain('as');
  });
});

describe('the helpers of 0211', () => {
  test('join reads a list in one value', () => {
    expect(run('join', ['Ada', '', 'Grace'], { with: '', between: 'comma' })).toBe('Ada, Grace');
  });

  test('where tests the start, the end and nothing', () => {
    const items = [{ t: 'Dune' }, { t: '' }];
    expect(run('where', items, { tests: [{ field: 't', is: 'ends', to: 'NE' }] })).toEqual([items[0]]);
    expect(run('where', items, { tests: [{ field: 't', is: 'empty', to: true }] })).toEqual([items[1]]);
  });

  test('page-window takes siblings and boundaries', () => {
    const part = (name: string) => (run('page-window', 10, { count: 20, part: name, siblings: 2, boundaries: 1, to: '/p?page=' }) as { page: number }[]).map(one => one.page);
    expect([part('first'), part('middle'), part('last')]).toEqual([[1], [8, 9, 10, 11, 12], [20]]);
  });

  test('dates and times are split, joined and compared', () => {
    expect(run('date-part', '2026-06-15T09:30', { part: 'date' })).toBe('2026-06-15');
    expect(run('date-at', '2026-06-15T09:30', { time: '17:00' })).toBe('2026-06-15T17:00');
    expect(run('date-test', '17:00', { is: 'before', than: '09:00' })).toBe(false);
    expect(run('date-gap', '2026-12-07T09:00', { to: '2026-12-07T10:30', unit: 'minutes' })).toBe(90);
    expect(run('now', null, { at: '2026-12-07T09:30', part: 'time' })).toBe('09:30');
    expect((run('date-days', '2026', { of: 'months' }) as unknown[]).length).toBe(12);
  });

  test('a list takes a new item and a changed one', () => {
    expect(run('appended', [{ key: 'new-2' }], { item: { title: 'Two' } })).toEqual([{ key: 'new-2' }, { title: 'Two', key: 'new-3' }]);
    expect(run('changed', [{ key: 'a', n: 1 }, { key: 'a', n: 1 }], { key: 'a', with: { n: 2 } })).toEqual([{ key: 'a', n: 2 }, { key: 'a', n: 1 }]);
  });

  test('by-day lists each day, goes straight to the days shown and repeats', () => {
    const days = (items: unknown[], args: Record<string, unknown>) => (run('by-day', items, args) as { day: string }[]).map(one => one.day);
    expect(days([{ key: 'a', s: '2026-01-01', e: '2026-03-01' }], { from: 's', to: 'e', first: '2026-02-27', last: '2026-02-28' })).toEqual(['2026-02-27', '2026-02-28']);
    expect(days([{ key: 'b', s: '2000-01-03', every: 'week' }], { from: 's', every: 'every', first: '2026-12-07', last: '2026-12-14' })).toEqual(['2026-12-07', '2026-12-14']);
  });

  test('by-day counts the work of one long event', () => {
    expect(() => withWork(100, () => run('by-day', [{ s: '2026-01-01', e: '2027-01-01' }], { from: 's', to: 'e' }))).toThrow();
  });

  test('numbered gives each item its place and a field of the next', () => {
    expect(run('numbered', [{ on: false }, { on: true }], { next: 'on' })).toEqual([{ on: false, place: 1, odd: true, last: false, next: true }, { on: true, place: 2, odd: false, last: true }]);
  });

  test('computed, share-cells and text-direction', () => {
    expect(run('computed', [{ a: 6, b: 3 }], { first: 'a', second: 'b', is: 'divided' })).toEqual([{ a: 6, b: 3, result: 2 }]);
    expect((run('share-cells', [{ key: 'a', n: 2 }, { key: 'b', n: 1 }], { of: 'n', count: 10 }) as { item: string }[]).filter(one => one.item === 'a').length).toBe(7);
    expect(run('text-direction', 'he')).toBe('rtl');
  });
});

describe('the formatter settings of 0211', () => {
  test('a sign, set marks and no grouping', () => {
    expect(formatWith({ kind: 'number', sign: 'always', precision: 2 }, 4, {}, en)).toBe('+4.00');
    expect(formatWith({ kind: 'number', marks: 'point-comma' }, 1234.5, {}, en)).toBe('1.234,5');
    expect(formatWith({ kind: 'number', grouping: false }, 12345, {}, en)).toBe('12345');
  });

  test('a clock, seconds, a 24 hour clock and a site\'s own words for the halves of the day', () => {
    expect(formatWith({ kind: 'duration', unit: 'seconds', clock: true }, 3723, {}, en)).toBe('1:02:03');
    // With keephour the hour stays under an hour too, so a running time does not change its width.
    expect(formatWith({ kind: 'duration', unit: 'seconds', clock: true, keephour: true }, 123, {}, en)).toBe('0:02:03');
    expect(formatWith({ kind: 'duration', unit: 'seconds', clock: true, keephour: true }, 3723, {}, en)).toBe('1:02:03');
    expect(formatWith({ kind: 'date', shows: 'time', seconds: true, hours: '24' }, '15:40:05', {}, en)).toBe('15:40:05');
    expect(formatWith({ kind: 'date', shows: 'time', am: 'x.am', pm: 'x.pm' }, '15:40', {}, { locale: 'en', words: { 'x.am': 'morning', 'x.pm': 'evening' } })).toContain('evening');
  });

  test('the day of a date as an ordinal', () => {
    const words = { 'format.ordinal': { one: '{count}st', two: '{count}nd', few: '{count}rd', other: '{count}th' } };
    expect(formatWith({ kind: 'date', display: 'long', word: 'format.ordinal' }, '2026-06-15', {}, { locale: 'en', words })).toBe('June 15th, 2026');
  });
});
