import { truth, type Behaviour } from './behaviour.ts';

/** The boxes of a table's rows a person may tick, in page order. The box in the header that ticks them all is not one of them. */
const boxesIn = (inside: HTMLElement): HTMLInputElement[] =>
  [...inside.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].filter(one => !one.disabled && one.closest('thead, [hidden]') === null);

/**
 * `tick-range`: Shift with a press on a box, or with Space on it, gives every box between it and the last one pressed the same
 * answer. Each box in between is pressed as a person would press it, so each raises its own change and the page keeps one way of
 * knowing what is ticked. Without Shift a press does what it always did.
 */
export const behaviour: Behaviour = {
  name: 'tick-range',
  attach(context) {
    const { element } = context;
    let active = true;
    let shift = false;
    let last: HTMLInputElement | undefined;
    /** True while it presses the boxes in between, whose own clicks are not a new start. */
    let ticking = false;
    // The click a label or the Space key makes does not always say that Shift was held, so what came before it does.
    const note = (event: PointerEvent | KeyboardEvent): void => {
      if (event.type === 'keydown' && (event as KeyboardEvent).key !== ' ') return;
      shift = event.shiftKey;
      // A press with Shift held would mark the words in between as chosen text.
      if (shift && active && event.type === 'pointerdown' && last !== undefined) element.ownerDocument.getSelection()?.removeAllRanges();
    };
    const onClick = (event: MouseEvent): void => {
      const box = event.target;
      if (ticking || !active || !(box instanceof HTMLInputElement) || box.type !== 'checkbox') return;
      const boxes = boxesIn(element);
      const to = boxes.indexOf(box);
      if (to < 0) return;
      const from = last === undefined ? -1 : boxes.indexOf(last);
      const held = shift || event.shiftKey;
      shift = false;
      last = box;
      if (!held || from < 0 || from === to) return;
      const want = box.checked;
      ticking = true;
      // After the pressed box has told the page of its own change, so the last thing said is not lost.
      queueMicrotask(() => {
        for (const one of boxes.slice(Math.min(from, to), Math.max(from, to) + 1)) if (one !== box && one.isConnected && one.checked !== want) one.click();
        ticking = false;
      });
    };
    element.addEventListener('pointerdown', note, true);
    element.addEventListener('keydown', note, true);
    element.addEventListener('click', onClick);
    return {
      update(reads) {
        active = !('active' in reads) || truth(reads['active']);
      },
      detach() {
        element.removeEventListener('pointerdown', note, true);
        element.removeEventListener('keydown', note, true);
        element.removeEventListener('click', onClick);
      },
    };
  },
};
