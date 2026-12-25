import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> & { errors: string[] };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'composed-saves.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

/** Held while the save is out, a second press asks nothing more, and free once it has ended. */
const waited = { held: true, second: ['rows.save'], after: false, asked: ['rows.save'] };

describe('a button inside a composition waits for its save (issue 368)', () => {
  test('a button, a toggle button and a form, one, two and three compositions deep', () => {
    for (const label of ['One', 'Toggle', 'Two', 'Three', 'Form']) expect([label, seen[label]]).toEqual([label, waited]);
  });

  test('a save that fails frees the button, and it saves again', () => {
    expect([seen['failed'], seen['again']]).toEqual([waited, waited]);
  });

  test('an action and then a raise are both waited for', () => {
    expect(seen['then']).toEqual({ held: true, second: ['rows.first'], after: false, asked: ['rows.first', 'rows.save'] });
    expect(seen['thenFailed']).toMatchObject({ held: true, second: ['rows.first'], after: false });
  });

  test('an event no one ties to an action waits for nothing', () => {
    expect([seen['Quiet'], seen['Quiet deep']]).toEqual([{ held: false, calls: 0 }, { held: false, calls: 0 }]);
  });

  test('nothing but the saves that failed is said on the console', () => {
    // The saves that fail on purpose say so (#375).
    expect(seen.errors.filter(said => !said.includes('given no plan') && !/the action "rows\.\w+" was not done: The API failed/.test(said))).toEqual([]);
  });
});
