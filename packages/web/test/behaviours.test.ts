import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, Record<string, unknown>> & { errors: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'behaviours.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('the behaviours base (0053), on the sample compositions, by keyboard and pointer', () => {
  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });

  test('dismiss and trap-focus on the overlay stack: the overlay is modal, Tab goes round inside, Escape and a press outside close it, focus goes back', () => {
    expect(seen['confirm']).toEqual({
      modal: 'true',
      wrapped: true,
      wrappedBack: true,
      escape: { held: true, closed: true, focusBack: true },
      outside: { closed: true },
      done: { action: 'close', args: {} },
      stillOpen: true,
      focusBack: true,
      modalAfter: null,
    });
  });

  test('disclose: the button says expanded and what it controls, a press asks for open, the part fades in only with motion', () => {
    expect(seen['disclose']).toEqual({
      before: { expanded: 'false', controls: true, hidden: true },
      pressed: { action: 'more', args: { open: true } },
      after: { expanded: 'true', hidden: false },
      moved: 1,
      movedLess: 0,
    });
  });

  test('anchor-position: placed beside its anchor while open, let go when closed', () => {
    expect(seen['anchor']).toEqual({ open: { position: 'fixed', top: true, left: true }, closed: '', hidden: true });
  });

  test('anchor-position: closing while the box fades out leaves it where it was until the fade ends (no jump to the corner)', () => {
    expect(seen['anchorFading']).toEqual({ held: { position: 'fixed', top: true, left: true }, after: '' });
  });

  test('mark-current: only the current item is marked, with the kind asked for', () => {
    expect(seen['mark']).toEqual({ first: [null, 'step', null], after: [null, null, 'step'] });
  });

  test('select-one: roles, the chosen mark and the ties between each tab and its panel, named by the heading', () => {
    expect(seen['tabs']?.['roles']).toEqual({ row: 'tablist', tabs: 3, panels: 3, selected: 'true,false,false', shown: 'x--', stops: '0,-1,-1', wired: true, named: true });
    expect(seen['tabs']?.['chose']).toEqual({ action: 'tab', args: { tab: 'billing' } });
  });

  test('roving-focus: one Tab stop, arrows wrap, Home and End, and Left and Right turn round right to left', () => {
    expect(seen['tabs']?.['keys']).toEqual(['ArrowRight:people/2/-1,0,-1', 'End:billing/3/-1,-1,0', 'ArrowRight:plan/1/0,-1,-1', 'ArrowLeft:billing/3/-1,-1,0', 'Home:plan/1/0,-1,-1']);
    expect(seen['tabs']?.['rtl']).toBe('billing');
  });

  test('when the chosen tab goes from the list, its neighbour is chosen, told to the page, focused and said', () => {
    expect(seen['tabs']?.['removed']).toEqual({ asked: 'tab:billing move:billing', selected: 'false,true', shown: '-x', stops: '-1,0', focused: 'Billing', said: 'Billing' });
  });

  test('fold-when-narrow: shown when wide, folded behind the button when narrow, Escape folds it and focus goes to the button', () => {
    expect(seen['fold']).toEqual({
      wide: { linksHidden: false, toggleHidden: true, expanded: null },
      narrow: { linksHidden: true, toggleHidden: false, expanded: 'false', controls: true },
      pressed: { action: 'fold', args: { open: true } },
      opened: { linksHidden: false, expanded: 'true' },
      escape: { action: 'fold', args: { open: false } },
      focusBack: true,
    });
  });

  test('reorder: Alt with an arrow asks the page, focus stays on the moved item, no slide for less motion, a plain arrow does nothing', () => {
    expect(seen['reorder']).toEqual({ moved: { action: 'reorder', args: { key: 'first', from: 1, to: 2 } }, order: 'Second,First,Third', focused: 'First', less: 0, plainArrow: null });
  });
});
