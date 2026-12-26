import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { CONSTRAINT_RULES, closedReason, ruleHolds } from '../src/constraints.ts';

const FIRST = ['required', 'min-length', 'max-length', 'digits', 'email', 'url', 'at-least', 'at-most', 'matches'];

describe('the rules a constraint can name (0125)', () => {
  test('are a closed list, each with a card', () => {
    expect(Object.keys(CONSTRAINT_RULES)).toEqual(expect.arrayContaining(FIRST));
    for (const card of Object.values(CONSTRAINT_RULES)) {
      expect(card.purpose).not.toBe('');
      expect(card.fits.length).toBeGreaterThan(0);
      expect(card.cases.some(one => one.passes)).toBe(true);
      expect(card.cases.some(one => !one.passes)).toBe(true);
    }
  });

  for (const [rule, card] of Object.entries(CONSTRAINT_RULES)) {
    test(`"${rule}" does what its cases say`, () => {
      for (const one of card.cases) expect([one, ruleHolds(rule, one.value, one.args ?? {}, one.inputs ?? {}, one.today)]).toEqual([one, one.passes]);
    });
  }

  test('a name that is not a rule refuses nothing', () => {
    expect(ruleHolds('constructor', '', {}, {})).toBe(true);
  });
});

describe('days (0125, step 4)', () => {
  test('not-past and open-day are on the list', () => {
    expect(Object.keys(CONSTRAINT_RULES)).toEqual(expect.arrayContaining(['not-past', 'open-day']));
  });

  /** A day is where the person is, as the calendar has it: judged a minute before and a minute after their midnight. */
  test('not-past turns over at the person’s own midnight', () => {
    for (const zone of ['Pacific/Auckland', 'America/Los_Angeles', 'UTC']) {
      const script = `
        import { setSystemTime } from 'bun:test';
        import { ruleHolds } from ${JSON.stringify(join(import.meta.dir, '..', 'src', 'constraints.ts'))};
        const at = (hour, minute) => { setSystemTime(new Date(2026, 2, 9, hour, minute)); return [ruleHolds('not-past', '2026-03-08', {}, {}), ruleHolds('not-past', '2026-03-09', {}, {}), ruleHolds('not-past', '2026-03-10', {}, {})]; };
        const before = at(23, 59);
        setSystemTime(new Date(2026, 2, 10, 0, 1));
        console.log(JSON.stringify({ early: at(0, 1), before, after: [ (setSystemTime(new Date(2026, 2, 10, 0, 1)), ruleHolds('not-past', '2026-03-09', {}, {})), ruleHolds('not-past', '2026-03-10', {}, {}) ] }));
      `;
      const run = Bun.spawnSync(['bun', '-e', script], { env: { ...process.env, TZ: zone }, stdout: 'pipe', stderr: 'pipe' });
      expect([zone, JSON.parse(run.stdout.toString() || '{}'), run.stderr.toString()]).toEqual([zone, { early: [false, true, true], before: [false, true, true], after: [false, true] }, '']);
    }
  });

  test('a day’s own reason is told, for one day and for a range that passes over it', () => {
    const args = { days: [{ date: '2026-12-25', reason: 'Closed' }], from: 'arrive' };
    expect(closedReason(args, '2026-12-25', {})).toBe('Closed');
    expect(closedReason(args, '2026-12-28', { arrive: '2026-12-20' })).toBe('Closed');
    expect(closedReason(args, '2026-12-28', { arrive: '2026-12-26' })).toBeUndefined();
  });
});

describe('files (0125, step 5)', () => {
  test('file-type and file-size are on the list', () => {
    expect(Object.keys(CONSTRAINT_RULES)).toEqual(expect.arrayContaining(['file-type', 'file-size']));
  });
});
