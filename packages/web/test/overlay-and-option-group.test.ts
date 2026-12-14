import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

interface Seen {
  overlay: {
    tag: string | null;
    childInside: boolean;
    name: string | null;
    describedOnDialog: string | null;
    describedOnBlock: string | null;
    closedAtFirst: boolean | null;
    openedOnTrue: boolean | null;
    keptOnRedraw: boolean;
    stillOpen: boolean | null;
    looks: string;
    raisedOnBrowserClose: number;
    openAttributeAfter: string | null;
    reopenedByRedraw: boolean | null;
    raisedOnPageClose: number;
    reopened: boolean | null;
    closedByPage: boolean | null;
    raisedAfterPage: number;
    fullLooks: string;
  };
  group: {
    start: { role: string | null; name: string | null; looks: string; childrenKept: boolean };
    told: { role: string | null; name: string | null; looks: string };
    nameless: { name: string | null; missing: string | null };
  };
}

let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'overlay-and-option-group.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('overlay and option-group (#173, 0053)', () => {
  test('both are atoms that name their kept control, with no words and no behaviour of their own', () => {
    const overlay = SAMPLE.entries['overlay'];
    const group = SAMPLE.entries['option-group'];
    expect([overlay?.level, overlay?.control, overlay?.madeFrom ?? []]).toEqual(['atom', 'dialog', []]);
    expect([group?.level, group?.control, group?.madeFrom ?? [], group?.children]).toEqual(['atom', 'self', [], 'free']);
    expect(group?.text?.['label']?.required).toBe(true);
    expect(Object.keys(overlay?.events ?? {})).toEqual(['close']);
    expect(group?.events ?? {}).toEqual({});
  });

  test('the overlay is the browser modal dialog, holding what the page put in it, named by its label', () => {
    expect(seen.overlay.tag).toBe('dialog');
    expect(seen.overlay.childInside).toBe(true);
    expect(seen.overlay.name).toBe('A note');
    expect([seen.overlay.describedOnDialog, seen.overlay.describedOnBlock]).toEqual(['note-body', null]);
  });

  test('open is read when it changes, and the browser closing it raises close', () => {
    expect([seen.overlay.closedAtFirst, seen.overlay.openedOnTrue, seen.overlay.stillOpen]).toEqual([false, true, true]);
    expect(seen.overlay.keptOnRedraw).toBe(true);
    expect([seen.overlay.raisedOnBrowserClose, seen.overlay.openAttributeAfter]).toEqual([1, 'true']);
    expect(seen.overlay.reopenedByRedraw).toBe(false);
    expect([seen.overlay.raisedOnPageClose, seen.overlay.reopened, seen.overlay.closedByPage, seen.overlay.raisedAfterPage]).toEqual([1, true, false, 1]);
  });

  test('every look is a brand step, with motion from the brand', () => {
    for (const name of ['ir:ir-motion-dialog', 'ir:ir-motion-backdrop', 'ir-panel-small', 'ir-padding-5', 'ir-round-control', 'ir-backdropblur-soft']) expect(seen.overlay.looks.split(' ')).toContain(name);
    expect(seen.overlay.fullLooks).not.toMatch(/ir-round-|rounded/);
  });

  test('the option group is a named group until a behaviour tells it its role', () => {
    expect(seen.group.start).toEqual({ role: 'group', name: 'Size', looks: expect.stringContaining('ir:flex-row') as unknown as string, childrenKept: true });
    expect(seen.group.start.looks.split(' ')).toContain('ir-gap-2');
    expect(seen.group.told.role).toBe('listbox');
    expect(seen.group.told.name).toBe('Sizes');
    expect(seen.group.told.looks.split(' ')).toContain('ir-gap-4');
    expect(seen.group.nameless).toEqual({ name: null, missing: 'label' });
  });
});
