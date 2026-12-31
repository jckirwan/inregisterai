import { holdsFocus } from '../blocks/root.ts';
import { text, truth, type Behaviour } from './behaviour.ts';

/** How long a note stays when the brand does not say (`--notice-time`), in milliseconds. */
const STAY = 6000;

/** How many of the brand's times each step of `stay` is (0187). `until-closed` never goes by itself. */
const STEPS: Readonly<Record<string, number>> = { regular: 1, long: 2, longer: 3, 'until-closed': 0 };

/**
 * `timed-dismiss`: while `active`, the atom asks to go after the brand's `--notice-time`, by raising `dismiss` with the reason
 * `time`. The clock stops while the pointer is over the atom or focus is inside it, and starts again with the time that was left
 * when both have gone, so a person reading it or about to press something in it is never cut off (WCAG 2.2.1). It closes nothing
 * itself: the page sets `active` back to false. The time is a time to read, not motion, so it is kept for a person who asked
 * for less motion. It needs a way to put it away by hand beside it, such as a close button. `stay` gives it longer, by a named
 * step, or until it is closed; when `of` changes, the time begins again, so what changed can be read. While `paused` the clock
 * holds. With `counted` it raises `tick` as it begins and then each second, with the seconds `left` and `seconds` in all, for a bar
 * or a ring that runs down (0216).
 */
export const behaviour: Behaviour = {
  name: 'timed-dismiss',
  attach(context) {
    const { element } = context;
    let active = false;
    let left = 0;
    let started = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** How long was asked for, and what was being read, when the clock last began. */
    let asked = '';
    let pointed = false;
    let focused = false;
    /** The window is not the one in use, so no one is reading. */
    let away = false;
    let paused = false;
    let counted = false;
    let total = 0;
    let said = -1;
    const tell = (): void => {
      const seconds = Math.ceil(left / 1000);
      if (!counted || factor === 0 || seconds === said) return;
      said = seconds;
      context.raise('tick', { left: seconds, seconds: Math.ceil(total / 1000) });
    };
    const stop = (): void => {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      left = Math.max(0, left - (Date.now() - started));
    };
    const times = (stay: unknown): number => STEPS[text(stay)] ?? 1;
    let factor = 1;
    const run = (): void => {
      if (!active || paused || pointed || focused || away || timer !== undefined || factor === 0) return;
      started = Date.now();
      // Counted, it wakes at each whole second; else once, at the end.
      const wait = counted ? Math.min(left, left % 1000 || 1000) : left;
      timer = setTimeout(() => {
        timer = undefined;
        left = counted ? Math.max(0, left - wait) : 0;
        tell();
        // What a tick set off may have paused it, begun it again or put it away.
        if (timer !== undefined) return;
        if (left > 0) return run();
        if (active) context.raise('dismiss', { reason: 'time' });
      }, wait);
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
    const onAway = (): void => {
      away = true;
      stop();
    };
    const onBack = (): void => {
      away = false;
      run();
    };
    const view = element.ownerDocument.defaultView;
    view?.addEventListener('blur', onAway);
    view?.addEventListener('focus', onBack);
    element.addEventListener('pointerenter', onEnter);
    element.addEventListener('pointerleave', onLeave);
    element.addEventListener('focusin', onFocusIn);
    element.addEventListener('focusout', onFocusOut);
    return {
      update(reads) {
        const now = truth(reads['active']);
        factor = times(reads['stay']);
        counted = truth(reads['counted']);
        const hold = truth(reads['paused']);
        if (hold !== paused) {
          paused = hold;
          if (paused) stop();
        }
        const about = JSON.stringify([factor, reads['of']]);
        const again = now && active && about !== asked;
        asked = about;
        if (again) {
          clearTimeout(timer);
          timer = undefined;
          left = total = context.time('notice-time', STAY) * factor;
          said = -1;
          tell();
          run();
        } else if (now && !active) {
          left = total = context.time('notice-time', STAY) * factor;
          said = -1;
          pointed = false;
          focused = holdsFocus(element);
          active = true;
          tell();
          run();
        } else if (!now && active) {
          active = false;
          clearTimeout(timer);
          timer = undefined;
        } else if (left > 0) run();
      },
      detach() {
        clearTimeout(timer);
        view?.removeEventListener('blur', onAway);
        view?.removeEventListener('focus', onBack);
        element.removeEventListener('pointerenter', onEnter);
        element.removeEventListener('pointerleave', onLeave);
        element.removeEventListener('focusin', onFocusIn);
        element.removeEventListener('focusout', onFocusOut);
      },
    };
  },
};
