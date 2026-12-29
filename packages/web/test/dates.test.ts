import { describe, expect, test } from 'bun:test';
import { judge } from '../src/contract/judge.ts';
import { runHelper } from '../src/helpers.ts';
import { addDays, addMonths, dayNumber, firstRefused, firstWeekday, fullDay, held, monthAndYear, readDay, readMonth, readUnavailable, weekdays } from '../src/blocks/dates.ts';

describe('calendar days, with every name from Intl (0086)', () => {
  test('a day is real or it is nothing', () => {
    expect([readDay('2026-02-29'), readDay('2028-02-29'), readDay('2026-12-07T10:00'), readDay(7), readMonth('2026-13'), readMonth('2026-12')]).toEqual(['', '2028-02-29', '', '', '', '2026-12']);
  });

  test('days and months are added on the calendar, and a short month gives its last day', () => {
    expect([addDays('2026-12-31', 1), addDays('2027-01-01', -1), addMonths('2026-01-31', 1), addMonths('2028-02-29', 12), addMonths('2026-01-15', -1)]).toEqual(['2027-01-01', '2026-12-31', '2026-02-28', '2029-02-28', '2025-12-15']);
  });

  test('a day stays the same day whatever the time zone, across a change of the clocks', () => {
    const run = Bun.spawnSync(['bun', '-e', `const d = await import('${import.meta.dir}/../src/blocks/dates.ts'); console.log(d.addDays('2026-09-26', 1), d.addDays('2026-04-04', 1), d.fullDay('en', '2026-09-27'))`], { env: { ...process.env, TZ: 'Pacific/Auckland' } });
    expect(run.stdout.toString().trim()).toBe('2026-09-27 2026-04-05 Sunday, September 27, 2026');
  });

  test('the first day of the week and the names follow the language and its region', () => {
    expect(['en', 'en-NZ', 'es', 'fr'].map(firstWeekday)).toEqual([0, 1, 1, 1]);
    expect(['en', 'es', 'fr'].map(one => weekdays(one)[0]?.long)).toEqual(['Sunday', 'lunes', 'lundi']);
    expect(['en', 'es', 'fr'].map(one => monthAndYear(one, '2026-12'))).toEqual(['December 2026', 'diciembre de 2026', 'décembre 2026']);
    // The Gregorian calendar, even where a language counts its years another way.
    expect(fullDay('th', '2026-12-07')).toContain('2026');
    expect(dayNumber('ja', '2026-12-07')).toBe('7');
  });

  test('refused days come with a reason each, and the first one in the way is found', () => {
    const list = readUnavailable([{ date: '2026-12-24', to: '2026-12-26', reason: 'Closed' }, { date: 'soon', reason: 'No' }, { date: '2026-12-30' }]);
    expect(list).toEqual([{ date: '2026-12-24', to: '2026-12-26', reason: 'Closed' }]);
    expect([firstRefused('2026-12-20', '2026-12-28', list)?.day, firstRefused('2026-12-25', '2026-12-28', list), firstRefused('2026-12-27', '2026-12-28', list)]).toEqual(['2026-12-24', { day: '2026-12-25', reason: 'Closed' }, undefined]);
    expect([held('2026-01-01', '2026-02-01', ''), held('2026-03-01', '2026-02-01', '2026-02-10'), held('2026-02-05', '', '')]).toEqual(['2026-02-01', '2026-02-10', '2026-02-05']);
  });
});

describe('a day refused as it is typed is one the constraint refuses (0157)', () => {
  const days = [{ date: '2026-12-24', to: '2026-12-26', reason: 'Closed' }, { date: '2026-12-22', reason: 'Full' }];
  for (const [from, day] of [['', '2026-12-25'], ['', '2026-12-27'], ['2026-12-20', '2026-12-28'], ['2026-12-23', '2026-12-28'], ['2026-12-27', '2026-12-28'], ['2026-12-28', '2026-12-25'], ['', '2026-12'], ['', '']] as const) {
    test(`${from === '' ? '' : `${from} to `}${day === '' ? 'nothing' : day}`, () => {
      const constraint = { rule: 'open-day', days, from: 'arrive' };
      const [refusal] = judge({ leave: ['stay.open'] }, { 'stay.open': constraint }, { arrive: from, leave: day });
      // A half typed day has no reason of its own: it is no day, and the browser says so.
      expect(runHelper('day-refusal', day, { in: days, from })).toBe(refusal?.said ?? '');
    });
  }
});
