import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { find } from '../../generate/src/find.ts';
import { sharedList } from '../../generate/src/web.ts';

let seen: Record<string, any>;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'day-grid.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}');
}, 60_000);

describe('the grid of days (0086)', () => {
  test('the month, the days and the first day of the week follow the language', () => {
    expect(seen['en']).toEqual({ name: 'December 2026', head: 'Sunday', day: 'Monday, December 7, 2026', first: 2 });
    expect(seen['es']).toEqual({ name: 'diciembre de 2026', head: 'lunes', day: 'lunes, 7 de diciembre de 2026', first: 1 });
    expect(seen['fr']).toEqual({ name: 'décembre 2026', head: 'lundi', day: 'lundi 7 décembre 2026', first: 1 });
  });

  test('it is a grid with one stop, and a day out of reach is no stop at all', () => {
    expect(seen['roles']).toEqual({ table: 'grid', many: null, stops: 1, rows: 5 });
    expect(seen['outside']).toEqual({ disabled: 'true', reached: false });
  });

  test('a refused day is reached, says why, and is not picked', () => {
    expect(seen['refused']).toEqual({ disabled: 'true', reached: true, name: 'Tuesday, December 8, 2026, Closed' });
    expect(seen['nothingPicked']).toEqual([]);
    expect(seen['why']).toBe('Closed');
    expect(seen['one']).toEqual([{ change: { start: '2026-12-09', end: '' } }]);
  });

  test('it says which months a button may go to, and keeps its cells as the month changes', () => {
    expect(seen['told']).toEqual([{ month: { month: '2026-12', previous: '', next: '2027-01' } }]);
    expect(seen['moved']).toEqual({ day: '2027-01-09', sameCells: true, told: { month: { month: '2027-01', previous: '2026-12', next: '' } } });
  });

  test('the keys move by a day, a week and a month, and turn round in a language read right to left', () => {
    expect(seen['keys']).toEqual(['2028-03-01', '2028-02-01', '2028-02-05', '2028-01-30', '2029-01-30']);
    expect(seen['rightToLeft']).toBe('2026-12-08');
  });

  test('a range is raised once, whole, in order, and never passes over a refused day', () => {
    expect(seen['range']).toEqual(['First', 'Last', '0', '2026-12-24', '0', 'First', JSON.stringify([{ change: { start: '2026-12-15', end: '2026-12-20' } }]), '2026-12-26', 'First', 'Last']);
  });
});

describe('a tool that looks for a date is led to the right block (0086)', () => {
  const list = sharedList(loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition')));
  const first = (words: string): string | undefined => find(list, words).found[0]?.name;

  test('each way of asking gives one clear first answer', () => {
    for (const words of ['date', 'date picker', 'birthday', 'date of birth', 'segmented date']) expect([words, first(words)]).toEqual([words, 'date-field']);
    for (const words of ['date range', 'date range picker', 'check in check out']) expect([words, first(words)]).toEqual([words, 'date-range']);
    for (const words of ['calendar', 'booking calendar']) expect([words, first(words)]).toEqual([words, 'calendar']);
  });

  test('the bare grid is never first, and says what to use in its place', () => {
    const grid = list.entries.find(one => one.name === 'day-grid');
    expect(grid?.purpose).toContain('use the calendar recipe');
  });
});
