import { holdsFocus } from '../blocks/root.ts';
import { truth, type Behaviour } from './behaviour.ts';

/** How long a note stays when the brand does not say (`--notice-time`), in milliseconds. */
const STAY = 6000;

/**
 * `timed-dismiss`: while `active`, the atom asks to go after the brand's `--notice-time`, by raising `dismiss` with the reason
 * `time`. The clock stops while the pointer is over the atom or focus is inside it, and starts again with the time that was left
 * when both have gone, so a person reading it or about to press something in it is never cut off (WCAG 2.2.1). It closes nothing
 * itself: the page sets `active` back to false. The time is a time to read, not motion, so it is kept for a person who asked
 * for less motion. It needs a way to put it away by hand beside it, such as a close button.
 */
export const behaviour: Behaviour = {
  name: 'timed-dismiss',
  attach(context) {
    const { element } = context;
    let active = false;
    let left = 0;
    let started = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pointed = false;
    let focused = false;
    const stop = (): void => {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      left = Math.max(0, left - (Date.now() - started));
    };
    const run = (): void => {
      if (!active || pointed || focused || timer !== undefined) return;
      started = Date.now();
      timer = setTimeout(() => {
        timer = undefined;
        left = 0;
        if (active) context.raise('dismiss', { reason: 'time' });
      }, left);
    };
    const onEnter = (): void => {
      pointed = true;
      stop();
    };
    const onLeave = (): void => {
      pointed = false;
      run();
    };
    const onFocusIn = (): void => {
      focused = true;
      stop();
    };
    const onFocusOut = (event: FocusEvent): void => {
      if (event.relatedTarget instanceof Node && element.contains(event.relatedTarget)) return;
      focused = false;
      run();
    };
    element.addEventListener('pointerenter', onEnter);
    element.addEventListener('pointerleave', onLeave);
    element.addEventListener('focusin', onFocusIn);
    element.addEventListener('focusout', onFocusOut);
    return {
      update(reads) {
        const now = truth(reads['active']);
        if (now && !active) {
          left = context.time('notice-time', STAY);
          pointed = false;
          focused = holdsFocus(element);
          active = true;
          run();
        } else if (!now && active) {
          active = false;
          clearTimeout(timer);
          timer = undefined;
        }
      },
      detach() {
        clearTimeout(timer);
        element.removeEventListener('pointerenter', onEnter);
        element.removeEventListener('pointerleave', onLeave);
        element.removeEventListener('focusin', onFocusIn);
        element.removeEventListener('focusout', onFocusOut);
      },
    };
  },
};
