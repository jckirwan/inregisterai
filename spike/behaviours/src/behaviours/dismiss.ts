import card from '../../cards/dismiss.json' with { type: 'json' };
import type { Behaviour, BehaviourCard } from '../behaviour.ts';

/** The browser's own dialog the atom drew, if it drew one. */
const dialogIn = (element: HTMLElement): HTMLDialogElement | null => (element instanceof HTMLDialogElement ? element : element.querySelector('dialog'));

export const dismiss: Behaviour = {
  card: card as BehaviourCard,
  attach({ element, emit }) {
    let active = false;
    let outside = true;
    /** Where focus was before the atom became active, to put it back. */
    let back: HTMLElement | null = null;
    /** The last control with focus outside the atom, in case something inside took focus before this behaviour heard it was active. */
    let lastOutside: HTMLElement | null = null;

    const onFocusIn = (event: FocusEvent): void => {
      if (event.target instanceof HTMLElement && !element.contains(event.target)) lastOutside = event.target;
    };
    // The browser's own dialog says Escape with `cancel`. It is held, so the composition decides, not the browser.
    const onCancel = (event: Event): void => {
      if (!active) return;
      event.preventDefault();
      emit('dismiss', { reason: 'escape' });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (!active || event.key !== 'Escape' || dialogIn(element) !== null) return;
      event.preventDefault();
      emit('dismiss', { reason: 'escape' });
    };
    // A close the browser made anyway (a second Escape with no press between, a close button inside, a form) still reaches the composition.
    const onClose = (): void => {
      if (active) emit('dismiss', { reason: 'closed' });
    };
    // Pointer down, not click: the press that opened the atom must not also count as a press outside it.
    const onPointer = (event: PointerEvent): void => {
      if (!active || !outside) return;
      const dialog = dialogIn(element);
      const box = (dialog ?? element).getBoundingClientRect();
      const within = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      const target = event.target instanceof Node ? event.target : null;
      // Over the browser's own modal dialog, a press on its backdrop lands on the dialog itself, outside its box.
      const isOutside = dialog !== null ? target === dialog && !within : target !== null && !element.contains(target);
      if (isOutside) emit('dismiss', { reason: 'outside' });
    };

    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('pointerdown', onPointer, true);
    element.addEventListener('keydown', onKey);
    element.addEventListener('cancel', onCancel, true);
    element.addEventListener('close', onClose, true);
    return {
      update(reads) {
        outside = reads['outside'] !== false;
        const now = reads['active'] === true;
        if (now && !active) {
          const focused = document.activeElement;
          back = focused instanceof HTMLElement && !element.contains(focused) && focused !== document.body ? focused : lastOutside;
        }
        if (!now && active) {
          const to = back;
          back = null;
          // After every behaviour on the atom has run: a modal still open keeps focus from leaving it.
          queueMicrotask(() => {
            if (to?.isConnected) to.focus();
          });
        }
        active = now;
      },
      detach() {
        document.removeEventListener('focusin', onFocusIn, true);
        document.removeEventListener('pointerdown', onPointer, true);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('cancel', onCancel, true);
        element.removeEventListener('close', onClose, true);
      },
    };
  },
};
