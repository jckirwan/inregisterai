import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { layout, pasted, read, valueOf } from '../src/blocks/segments.ts';

let seen: Record<string, any>;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'segment-field.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}');
}, 60_000);

const DATE = { holds: 'date', seconds: false, twelve: false } as const;

describe('the parts of a date and a time (0179)', () => {
  test('the order and the marks are the language\'s, or the order the page asks for', () => {
    const order = (language: string, asked = ''): string => layout(language, DATE, asked).map(one => ('part' in one ? one.part[0] : one.mark)).join('');
    expect([order('en'), order('en-GB'), order('en', 'ymd')]).toEqual(['m/d/y', 'd/m/y', 'y/m/d']);
  });

  test('a value is made only of whole, real parts', () => {
    expect(valueOf(read('2026-12-07', DATE), DATE)).toBe('2026-12-07');
    expect(valueOf({ year: 2026, month: 2, day: 30 }, DATE)).toBe('');
    expect(valueOf({ year: 202, month: 2, day: 3 }, DATE)).toBe('');
    expect(pasted('13/13/2026', ['day', 'month', 'year'], DATE)).toBeUndefined();
  });
});

describe('the field of parts (0179)', () => {
  test('each part is a spin button named and ordered as the language has it', () => {
    expect(seen['en']).toEqual({ order: ['month', 'day', 'year'], shown: '12/07/2026', month: '12, December' });
    expect(seen['fr']).toEqual({ order: ['jour', 'mois', 'année'], shown: '07/12/2026', month: '12, décembre' });
  });

  test('typed figures fill a part and move on, and the value is raised once it is whole', () => {
    expect(seen['typed']).toEqual({
      empty: { role: 'spinbutton', text: 'Empty', now: null, sent: 'arrive=' },
      waiting: 'month',
      moved: 'day',
      sent: 'arrive=2026-12-07',
      heard: [{ value: '2026-12-07', end: '' }],
    });
  });

  test('the arrows, pages, ends and Backspace change a part, and a day past its month becomes the last', () => {
    expect(seen['keys']).toEqual({ clamped: 'arrive=2026-02-28', wrapped: '1', moved: 'arrive=2031-01-28', cleared: 'arrive=', heard: { value: '', end: '' } });
  });

  test('a pasted date and time fills every part, and the minutes move by the step', () => {
    expect(seen['time']).toEqual({ pastedIn: { sent: 'arrive=2026-12-07T13:05:09', hour: '1', period: 'pm' }, stepped: '15', sent: 'arrive=2026-12-07T01:15:09', type: 'datetime-local' });
  });

  test('a range sends both ends from one edge, each end named', () => {
    expect(seen['range']).toEqual({ sent: 'from=09:30&to=17:00', groups: ['Start', 'End'], stops: 4 });
  });

  test('a field that is off or read only keeps its value and says so', () => {
    expect(seen['fixed']).toEqual({ off: { sent: 'arrive=2026-12-07', disabled: 'true', editable: false, tied: true }, sent: 'arrive=2026-12-07', readonly: 'true', heard: [] });
  });
});

describe('separators, words for an empty part and an error (0202)', () => {
  test('the chosen mark and words are drawn, and every part is marked as not valid', () => {
    expect(seen['chosen']).toEqual({ shown: 'MM.DD.YYYY', wrong: ['true', 'true', 'true'] });
  });
});
