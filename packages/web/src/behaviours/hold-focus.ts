import { moveFocus } from '../quiet-focus.ts';
import { partAt, tabbable, truth, type Behaviour } from './behaviour.ts';

/**
 * `hold-focus`: a press with a mouse, pen or finger on the button leaves focus in the part `to` points at, with its caret where it
 * was, such as a button that shows a password. If focus was elsewhere, it goes to the part. A press by key changes nothing: focus
 * stays on the button, which is still a stop for the Tab key.
 *
 * With `move`, every press, by key too, takes focus to the part, such as a button that goes to a list: to the first thing to
 * press in it, or to the part itself when it holds none.
 */
export const behaviour: Behaviour = {
  name: 'hold-focus',
  attach(context) {
    const { element } = context;
    let to: unknown;
    let move = false;
    const onDown = (event: Event): void => {
      if (partAt(element, to) !== null) event.preventDefault();
    };
    const onClick = (event: MouseEvent): void => {
      // A press by key counts no clicks.
      const part = event.detail > 0 || move ? partAt(element, to) : null;
      if (move && part !== null) {
        // After what the press itself does, such as drawing the part's contents.
        setTimeout(() => {
          const into = tabbable(part)[0] ?? context.controlOf(part);
          if (into.tabIndex < 0 && !into.hasAttribute('tabindex')) into.tabIndex = -1;
          moveFocus(into);
        });
        return;
      }
      if (part === null || part.contains(element.ownerDocument.activeElement)) return;
      context.controlOf(part).focus();
    };
    element.addEventListener('mousedown', onDown);
    element.addEventListener('click', onClick);
    return {
      update(reads) {
        to = reads['to'];
        move = truth(reads['move']);
      },
      detach() {
        element.removeEventListener('mousedown', onDown);
        element.removeEventListener('click', onClick);
      },
    };
  },
};
