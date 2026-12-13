import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  tap: Record<string, unknown>;
  loud: string[];
  quiet: string[];
  old: string[];
  typed: string[];
  offSeen: { ariaDisabled: string; describedBy: string; noteId: string; note: string; focusable: boolean; pressed: number };
  onSeen: { ariaDisabled: string | null; note: boolean };
  field: { readonly: boolean; ariaDisabled: string; described: string };
  group: { role: string; radios: number; strays: number };
}
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'buttons.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('buttons take emphasis and density steps', () => {
  test('emphasis and density are classes for a step', () => {
    expect(seen.loud).toContain('ir-emphasis-danger');
    expect(seen.loud).toContain('ir-density-compact');
  });
  test('a quiet button also loses its edge and shadow', () => {
    expect(seen.quiet).toContain('ir-emphasis-quiet');
    expect(seen.quiet).toContain('ir-quiet');
  });
  test('the old size small still draws as compact density', () => {
    expect(seen.old.join(' ')).toContain('ir:px-ir-3');
  });
  test('a typed-in emphasis is ignored, not written as a class', () => {
    expect(seen.typed.filter(one => one.startsWith('ir-emphasis'))).toEqual([]);
  });
});

describe('a tap step on one use (0029)', () => {
  test('unset, a button adds no tap class and its control reads the brand\'s --tap-min', () => {
    expect(seen.tap['plain']).toEqual([]);
    expect(seen.tap['innerReadsTap']).toBe(true);
  });
  test('a step is a class on the block, which sets --tap-min for what it draws', () => {
    expect(seen.tap['roomy']).toEqual(['ir-tap-roomy']);
    expect(seen.tap['field']).toEqual(['ir-tap-compact']);
  });
  test('changing the step swaps the class, and taking it away removes it', () => {
    expect(seen.tap['changed']).toEqual(['ir-tap-compact']);
    expect(seen.tap['removed']).toEqual([]);
  });
  test('a framework that sets className does not take the step away', () => {
    expect(seen.tap['afterClassName']).toEqual(['ir-tap-compact']);
    expect(seen.tap['hostKept']).toBe(true);
  });
  test('a typed-in size is ignored, not written as a class', () => {
    expect(seen.tap['typed']).toEqual([]);
  });
});

describe('a disabled control says why and ignores presses', () => {
  test('it stays focusable, says aria-disabled and ties the reason to the control', () => {
    expect(seen.offSeen.ariaDisabled).toBe('true');
    expect(seen.offSeen.focusable).toBe(true);
    expect(seen.offSeen.note).toBe('Add a card first.');
    expect(seen.offSeen.describedBy).toContain(seen.offSeen.noteId);
  });
  test('a press does nothing', () => {
    expect(seen.offSeen.pressed).toBe(0);
  });
  test('when it is enabled again the reason and the marks go', () => {
    expect(seen.onSeen).toEqual({ ariaDisabled: null, note: true });
  });
  test('a disabled text box cannot be typed in but is still read out', () => {
    expect(seen.field.readonly).toBe(true);
    expect(seen.field.ariaDisabled).toBe('true');
    expect(seen.field.described).not.toBe('');
  });
});

describe('segmented', () => {
  test('is a named radio group of real radios, and leaves strays out', () => {
    expect(seen.group.role).toBe('Billing');
    expect(seen.group.radios).toBe(2);
    expect(seen.group.strays).toBe(0);
  });
});
