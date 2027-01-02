import { partAt, type Behaviour } from './behaviour.ts';

/** What answers a press of its own, so a double press on it is its business. */
const OWN = 'button, a[href], input, select, textarea, label, summary, [contenteditable]';

/**
 * `double-press`: a double press on the atom presses the button it reads, such as the Edit button of a table's cell or row. It
 * is only a second way: the button does the same with one press and from the keyboard. A double press on a control inside the
 * atom is left to that control, and nothing is pressed while the button is hidden.
 */
export const behaviour: Behaviour = {
  name: 'double-press',
  attach(context) {
    const { element } = context;
    let button: unknown;
    const onDouble = (event: MouseEvent): void => {
      const target = event.composedPath()[0];
      if (event.defaultPrevented || !(target instanceof Element) || target.closest(OWN) !== null) return;
      const part = partAt(element, button);
      if (part === null || part.closest('[hidden]') !== null) return;
      context.controlOf(part).click();
    };
    element.addEventListener('dblclick', onDouble);
    return {
      update(reads) {
        button = reads['button'];
      },
      detach() {
        element.removeEventListener('dblclick', onDouble);
      },
    };
  },
};
