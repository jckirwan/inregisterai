import type { Behaviour } from './behaviour.ts';
import { partAt } from './behaviour.ts';

/**
 * `hold-focus`: a press with a mouse, pen or finger on the button leaves focus in the part `to` points at, with its caret where it
 * was, such as a button that shows a password. If focus was elsewhere, it goes to the part. A press by key changes nothing: focus
 * stays on the button, which is still a stop for the Tab key.
 */
export const behaviour: Behaviour = {
  name: 'hold-focus',
  attach(context) {
    const { element } = context;
    let to: unknown;
    const onDown = (event: Event): void => {
      if (partAt(element, to) !== null) event.preventDefault();
    };
    const onClick = (event: MouseEvent): void => {
      // A press by key counts no clicks.
      const part = event.detail > 0 ? partAt(element, to) : null;
      if (part === null || part.contains(element.ownerDocument.activeElement)) return;
      context.controlOf(part).focus();
    };
    element.addEventListener('mousedown', onDown);
    element.addEventListener('click', onClick);
    return {
      update(reads) {
        to = reads['to'];
      },
      detach() {
        element.removeEventListener('mousedown', onDown);
        element.removeEventListener('click', onClick);
      },
    };
  },
};
