import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, Record<string, unknown>> & { errors: string[]; refusals: number };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'local-and-stack.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('local values, composition events and the overlay stack in the live runtime (0053, answer 4)', () => {
  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
    expect(seen.refusals).toBe(0);
  });

  test('a local value that changes updates only what reads it: a focused field elsewhere keeps its focus and what was typed', () => {
    expect(seen['local']).toEqual({
      before: ['Not marked', 'Not marked too'],
      // Each copy has its own value: the second marker did not change.
      after: ['Marked', 'Not marked too'],
      sameField: true,
      focused: true,
      typed: 'typed',
      sameButtons: true,
      onlyReaders: true,
      notInState: true,
    });
  });

  test('an edit dialog with a stacking confirm on top closes in order: Escape and Back close only the top, focus returns to each opener', () => {
    expect(seen['stack']).toEqual({
      // The page opens the composition by its own handle; the composition names its overlay by the heading inside.
      openEdit: { open: true, opened: 1, page: true, named: 'Edit' },
      markedInside: true,
      openSure: { edit: true, sure: true, stack: 2 },
      again: 'already',
      // The confirm raises done, the dialog answers by raising removed with its own value, and the page answers that.
      raised: { action: 'removed', args: { marked: true } },
      afterEscape: { edit: true, sure: false, focus: true },
      afterBack: { edit: true, sure: false, entries: [3, 2], focus: true },
      afterClose: { edit: false, stack: 0, entries: 1, focus: true, page: false },
    });
  });

  test('Escape on the lower overlay closes nothing while one is on top; closing the lower one closes both, and focus goes to the first opener', () => {
    expect(seen['together']).toEqual({
      both: 2,
      escapeOnLower: { edit: true, sure: true },
      after: { edit: false, sure: false, entries: 1, focus: true },
    });
  });
});
