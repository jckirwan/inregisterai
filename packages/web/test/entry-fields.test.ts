import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { layJson } from '../src/blocks/json-layout.ts';
import { dateShape, readDate } from '../src/blocks/read-date.ts';

describe('words read and set out as a field is left (0193)', () => {
  test('a day typed as words is read in the language of the page', () => {
    expect(readDate('1/5/2027', 'en-US')).toBe('2027-01-05');
    expect(readDate('5/1/2027', 'en-GB')).toBe('2027-01-05');
    expect(readDate('5 January 2027', 'en-GB')).toBe('2027-01-05');
    expect(readDate('2027-01-05', 'de')).toBe('2027-01-05');
  });

  test('a day that is not there, or a year of two digits, is not read', () => {
    expect(readDate('31/2/2027', 'en-GB')).toBeUndefined();
    expect(readDate('5/1/27', 'en-GB')).toBeUndefined();
    const shape = dateShape('en-GB');
    expect(shape.complete(shape.read('soon'))).toBe(false);
  });

  test('a day can be written in another named form and read back, and is sent the same', () => {
    for (const [shows, display, words] of [['numeric', '', '05/01/2027'], ['date', 'long', '5 January 2027']] as const) {
      const shape = dateShape('en-GB', shows, display);
      expect(shape.write('2027-01-05')).toBe(words);
      expect(shape.read(words)).toBe('2027-01-05');
    }
  });

  test('JSON is set out on lines with nothing but the space changed', () => {
    expect(layJson('{"a":12345678901234567890,"b":[],"c":"x, y"}')).toBe('{\n  "a": 12345678901234567890,\n  "b": [],\n  "c": "x, y"\n}');
    expect(layJson('{a:1}')).toBeUndefined();
  });
});

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'entry-fields.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen['errors'] === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

describe('fields and their helpers, drawn (0193)', () => {
  test('draw with no warning', () => {
    expect(seen['errors']).toEqual([]);
  });

  test('a text area takes its lines, read only and its handle', () => {
    expect(seen['area']).toEqual({ rows: '2', lines: '2', most: '6', readonly: true, resize: true });
  });

  test('a code takes letters, draws its placeholder and its groups', () => {
    expect(seen['code']).toEqual({ boxes: 6, marks: '000000', groupEnds: 1, pattern: '[\\p{L}0-9]*', own: null });
  });

  test('a native select takes several', () => {
    expect(seen['several']).toEqual({ multiple: true, picked: ['a', 'c'], values: ['a', 'b', 'c'] });
  });

  test('field-helper: the button leaves the Tab order and Escape clears from the field', () => {
    expect(seen['helper']).toEqual({ tab: '-1', own: true, after: '' });
  });

  test('send-on-enter: Enter sends once, Shift and Enter and an empty field do not', () => {
    expect(seen['send']).toEqual({ empty: 0, shifted: 0, sent: 1 });
  });

  test('a field with two errors is marked and described by the one that has words, whichever comes first', () => {
    expect(seen['two']).toEqual({ distinct: 2, both: { invalid: 'true', said: ['Missing'] }, none: { invalid: null, said: [] }, one: { invalid: 'true', said: ['Not an address'] } });
  });

  test('check-on-leave: a wrong address is said as it is left', () => {
    expect(seen['leave']).toEqual({ said: 'Not an address', invalid: 'true', right: '' });
  });
});
