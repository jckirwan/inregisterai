import { truth, type Behaviour } from './behaviour.ts';

/**
 * `dismiss`: Escape, or a press outside the atom, raises `dismiss` with its reason. It closes nothing: the page sets the
 * value that shows the atom back to false. On the browser's own modal window the browser's `cancel` is held, so the window
 * stays open until the page says, and the page stays the one owner of whether it is open.
 */
export const behaviour: Behaviour = {
  name: 'dismiss',
  attach(context) {
    const { element } = context;
    let active = false;
    let outside = true;
    const dialog = (): HTMLDialogElement | null => {
      const control = context.control();
      return control instanceof HTMLDialogElement ? control : null;
    };
    const onCancel = (event: Event): void => {
      if (!active) return;
      event.preventDefault();
      context.raise('dismiss', { reason: 'escape' });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (!active || event.key !== 'Escape' || event.defaultPrevented || dialog() !== null) return;
      event.preventDefault();
      context.raise('dismiss', { reason: 'escape' });
    };
    // Pointer down, not click: the press that opened the atom has ended before it is active, so it never counts as outside.
    const onPointer = (event: PointerEvent): void => {
      if (!active || !outside) return;
      const modal = dialog();
      const target = event.target instanceof Node ? event.target : null;
      let isOutside: boolean;
      if (modal !== null) {
        // Over the browser's own modal window, a press on its backdrop lands on the window itself, outside its box.
        const box = modal.getBoundingClientRect();
        const within = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        isOutside = target === modal && !within;
      } else isOutside = target !== null && !element.contains(target);
      if (isOutside) context.raise('dismiss', { reason: 'outside' });
    };
    const doc = element.ownerDocument;
    doc.addEventListener('pointerdown', onPointer, true);
    element.addEventListener('keydown', onKey);
    element.addEventListener('cancel', onCancel, true);
    return {
      update(reads) {
        active = truth(reads['active']);
        outside = reads['outside'] !== false;
      },
      detach() {
        doc.removeEventListener('pointerdown', onPointer, true);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('cancel', onCancel, true);
      },
    };
  },
};
