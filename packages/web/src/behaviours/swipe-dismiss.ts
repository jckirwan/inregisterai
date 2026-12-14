import { text, truth, type Behaviour } from './behaviour.ts';

const TOWARDS = ['end', 'start', 'bottom', 'top'] as const;
type Toward = (typeof TOWARDS)[number];

/** A press on one of these is a press on a control, never the start of a pull. */
const CONTROLS = 'button, a, input, select, textarea, [contenteditable]';

/**
 * `swipe-dismiss`: pulling the atom's control back toward the edge it came in from raises `dismiss` with the reason `swipe`, once
 * it has gone more than a third of its own size that way. It follows the pointer while it is pulled, and letting go sooner puts it
 * back. `toward` is that edge: `end` and `start` follow the reading direction. It closes nothing itself, as `dismiss` does not: an
 * overlay on the stack is closed by the stack.
 *
 * It is only a second way: a close button and Escape must do the same (WCAG 2.5.7), so a person who cannot drag is never held.
 */
export const behaviour: Behaviour = {
  name: 'swipe-dismiss',
  attach(context) {
    let active = false;
    let toward: Toward = 'end';
    let from: { x: number; y: number } | undefined;
    let held: HTMLElement | undefined;
    /** How far the pointer has gone toward the edge, never less than nothing. */
    const along = (event: PointerEvent): number => {
      if (from === undefined) return 0;
      const flip = context.rightToLeft() ? -1 : 1;
      const moved = toward === 'bottom' ? event.clientY - from.y : toward === 'top' ? from.y - event.clientY : (toward === 'end' ? 1 : -1) * flip * (event.clientX - from.x);
      return Math.max(0, moved);
    };
    /** Moves the control with the pointer, or puts it back with nothing. */
    const place = (control: HTMLElement, distance: number): void => {
      const flip = context.rightToLeft() ? -1 : 1;
      const signed = toward === 'bottom' ? distance : toward === 'top' ? -distance : (toward === 'end' ? 1 : -1) * flip * distance;
      control.style.transition = distance === 0 ? '' : 'none';
      control.style.translate = distance === 0 ? '' : toward === 'bottom' || toward === 'top' ? `0 ${signed}px` : `${signed}px 0`;
    };
    const onDown = (event: PointerEvent): void => {
      const control = context.control();
      if (!active || event.button !== 0) return;
      if (event.target instanceof Element && event.target.closest(CONTROLS) !== null) return;
      from = { x: event.clientX, y: event.clientY };
      held = control;
      control.setPointerCapture?.(event.pointerId);
    };
    const onMove = (event: PointerEvent): void => {
      if (from !== undefined && held !== undefined) place(held, along(event));
    };
    const onUp = (event: PointerEvent): void => {
      if (from === undefined || held === undefined) return;
      const far = along(event);
      const size = toward === 'bottom' || toward === 'top' ? held.offsetHeight : held.offsetWidth;
      place(held, 0);
      from = undefined;
      held = undefined;
      if (size > 0 && far > size / 3) context.raise('dismiss', { reason: 'swipe' });
    };
    const onCancel = (): void => {
      if (held !== undefined) place(held, 0);
      from = undefined;
      held = undefined;
    };
    const { element } = context;
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onCancel);
    return {
      update(reads) {
        active = truth(reads['active']);
        toward = TOWARDS.find(one => one === text(reads['toward'])) ?? 'end';
        if (!active) onCancel();
      },
      detach() {
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('pointerup', onUp);
        element.removeEventListener('pointercancel', onCancel);
      },
    };
  },
};
