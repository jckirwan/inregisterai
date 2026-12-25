import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> & { errors: string[] };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'action-endings.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

const free = { busy: false, off: false, spinner: false, faded: false, reason: false };
/** Held for its row: said to a screen reader, drawn as it was, and with no reason under it. */
const held = { ...free, busy: true, off: true };

describe('buttons that share one save are held together (0093)', () => {
  test('a star holds the pass of its own row, from the press, and no other row', () => {
    expect(seen['rows']).toBe(300);
    expect(seen['held']).toEqual({ atOnce: 1, asked: [['rows.star', { row: 'row-7' }]], star: held, pass: held, focus: true, next: free });
    expect(seen['freed']).toEqual({ star: free, pass: free });
  });

  // The two reads are the press working out its own `args`. A walk of the page would read every row.
  test('a hold walks no list and redraws no other row: one draw, the star that was pressed', () => {
    expect(seen['cost']).toEqual({ reads: 2, redrawn: [7], draws: 1, changed: [7] });
  });

  test('the spinner is on the pressed button alone', () => {
    expect(seen['other']).toEqual({ star: held, pass: { ...held, spinner: true, faded: true } });
  });

  test('a save that fails lets go, and two rows are held apart', () => {
    expect(seen['failed']).toEqual({ star: free, asked: ['rows.pass', 'rows.star', 'rows.star'] });
  });

  test('a button drawn while the save is out is held too', () => {
    expect([seen['late'], seen['lateFreed']]).toEqual([held, free]);
  });

  test('leaving the page lets go', () => {
    expect(seen['left']).toEqual({ before: held, after: free });
  });
});

describe('the steps after an action run only when it worked (0093)', () => {
  const rule = { works: ['rows.star', 'rows.next'], fails: ['rows.star'], unknown: [] };

  test('on ir-page, and on a page a framework draws with drawPage', () => {
    expect([seen['page'], seen['drawn']]).toEqual([rule, rule]);
  });

  test('a host with no contract layer: a run that ends has worked, one that throws has not', () => {
    expect(seen['host']).toEqual({ nothing: ['rows.star', 'rows.next'], ends: ['rows.star', 'rows.next'], throws: ['rows.star'] });
  });
});

test('nothing but the actions that failed is said on the console', () => {
  // An action that failed says so (#375). Those are the only other words.
  expect(seen.errors.filter(said => !said.includes('given no plan') && !/the action "rows\.\w+" (was not done|failed)/.test(said))).toEqual([]);
});
