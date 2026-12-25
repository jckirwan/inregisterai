import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { OVERLAY_OPEN_ATTRIBUTE, createOverlayStack } from '../src/contract/overlays.ts';
import type { OverlayHost, OverlayReport } from '../src/contract/overlays.ts';

/** A window with a history of its own: Back pops an entry and says so with `popstate`, as a browser does. */
function fakeWindow() {
  const entries: unknown[] = [null];
  const pops = new Set<() => void>();
  const history = {
    get state() {
      return entries[entries.length - 1];
    },
    get length() {
      return entries.length;
    },
    pushState(state: unknown) {
      entries.push(state);
    },
    go(delta: number) {
      for (let step = 0; step < -delta && entries.length > 1; step += 1) entries.pop();
      for (const run of [...pops]) run();
    },
    back() {
      this.go(-1);
    },
  };
  return {
    history,
    entries,
    addEventListener: (_: string, run: () => void) => void pops.add(run),
    removeEventListener: (_: string, run: () => void) => void pops.delete(run),
  };
}

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

function setUp() {
  const window = new Window({ url: 'http://localhost/' });
  const document = window.document as unknown as Document;
  const win = fakeWindow();
  const stack = createOverlayStack({ document, window: win as unknown as NonNullable<OverlayHost['window']> });
  const reports: OverlayReport[] = [];
  stack.onReport(report => reports.push(report));
  const button = (name: string): HTMLButtonElement => {
    const made = document.createElement('button');
    made.textContent = name;
    document.body.append(made);
    return made;
  };
  return { document, win, stack, reports, button };
}

describe('the overlay stack (0053, answer 4)', () => {
  test('an edit dialog with a stacking confirm on top closes in order, and focus returns to each opener', async () => {
    const { document, stack, button } = setUp();
    const openEdit = button('Edit');
    const openConfirm = button('Delete');
    stack.register('edit');
    stack.register('confirm', { stacking: true });
    openEdit.focus();
    expect(stack.open('edit')).toBe('opened');
    openConfirm.focus();
    expect(stack.open('confirm')).toBe('opened');
    expect(stack.opened()).toEqual(['edit', 'confirm']);
    expect(stack.top()).toBe('confirm');

    // Something else has focus inside the confirm. Closing it gives focus back to what opened it.
    button('Inside').focus();
    expect(stack.close('confirm')).toBe(true);
    await settle();
    expect(stack.opened()).toEqual(['edit']);
    expect(document.activeElement).toBe(openConfirm);

    expect(stack.close('edit')).toBe(true);
    await settle();
    expect(stack.opened()).toEqual([]);
    expect(document.activeElement).toBe(openEdit);
  });

  test('closing the lower one closes the one stacked on it too, and focus goes to the first opener', async () => {
    const { document, stack, button } = setUp();
    const openEdit = button('Edit');
    stack.register('edit');
    stack.register('confirm', { stacking: true });
    openEdit.focus();
    stack.open('edit');
    button('Delete').focus();
    stack.open('confirm');
    stack.close('edit');
    await settle();
    expect(stack.opened()).toEqual([]);
    expect(document.activeElement).toBe(openEdit);
  });

  test('a second overlay not marked stacking is refused while one is open, and the refusal is reported', () => {
    const { stack, reports } = setUp();
    stack.register('edit');
    stack.register('other');
    stack.open('edit');
    expect(stack.open('other')).toBe('refused');
    expect(stack.opened()).toEqual(['edit']);
    expect(reports.map(one => one.kind)).toEqual(['refused']);
    expect(reports[0]?.message).toContain('stacking');
    expect(stack.open('nothing')).toBe('unknown');
    expect(stack.open('edit')).toBe('already');
  });

  test('a dismiss closes only the top, and only once for one press that two overlays hear', async () => {
    const { stack } = setUp();
    stack.register('edit');
    stack.register('confirm', { stacking: true });
    stack.open('edit');
    stack.open('confirm');
    // One Escape bubbles from the confirm through the edit dialog: each asks, the confirm first.
    expect(stack.dismiss('confirm')).toBe(true);
    expect(stack.dismiss('edit')).toBe(false);
    expect(stack.opened()).toEqual(['edit']);
    await settle();
    // The other way round, the lower one is not on top, so it is refused, and the top one goes.
    stack.open('confirm');
    await settle();
    expect(stack.dismiss('edit')).toBe(false);
    expect(stack.dismiss('confirm')).toBe(true);
    expect(stack.opened()).toEqual(['edit']);
    await settle();
    expect(stack.dismiss('edit')).toBe(true);
    expect(stack.opened()).toEqual([]);
  });

  test('Back closes the top overlay; one closed another way takes its own history entry back', async () => {
    const { win, stack } = setUp();
    stack.register('edit');
    stack.register('confirm', { stacking: true });
    stack.open('edit');
    stack.open('confirm');
    expect(win.entries.length).toBe(3);
    win.history.back();
    expect(stack.opened()).toEqual(['edit']);
    expect(win.entries.length).toBe(2);
    stack.close('edit');
    // Its entry goes a moment later, so a move made as it closed is not undone. That popstate closed nothing else.
    await settle();
    expect(win.entries.length).toBe(1);
    expect(stack.opened()).toEqual([]);
    await settle();
  });

  test('the page behind is locked once, however many are open, and unlocked when the last one closes', async () => {
    const { document, stack } = setUp();
    const root = document.documentElement;
    root.style.overflow = 'auto';
    stack.register('edit');
    stack.register('confirm', { stacking: true });
    stack.open('edit');
    stack.open('confirm');
    expect([root.style.overflow, root.hasAttribute(OVERLAY_OPEN_ATTRIBUTE)]).toEqual(['hidden', true]);
    stack.close('confirm');
    expect(root.style.overflow).toBe('hidden');
    stack.close('edit');
    expect([root.style.overflow, root.hasAttribute(OVERLAY_OPEN_ATTRIBUTE)]).toEqual(['auto', false]);
    await settle();
  });

  test('anyone can listen; registering again keeps it open; leaving the page takes it off the stack', async () => {
    const { stack } = setUp();
    let heard = 0;
    stack.subscribe(() => (heard += 1));
    const leave = stack.register('edit');
    stack.open('edit');
    stack.register('edit', { stacking: false });
    expect(stack.isOpen('edit')).toBe(true);
    await settle();
    expect(heard).toBe(1);
    // The first registration is not the one held now, so its leave does nothing.
    leave();
    expect(stack.isOpen('edit')).toBe(true);
    const again = stack.register('edit');
    again();
    expect(stack.isOpen('edit')).toBe(false);
    await settle();
    expect(heard).toBe(2);
  });
});
