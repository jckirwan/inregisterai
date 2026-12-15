import { partAt, setAttr, type Behaviour } from './behaviour.ts';

/**
 * `dialog-role`: the atom is a dialog that does not hold the page, such as a popover's panel (0053, answer 2: the behaviour tells
 * the atom what it is). It keeps `role="dialog"` and `aria-labelledby` (the part `by` points at, the button that opens it) on the
 * atom's control, and `tabindex="-1"` so focus may rest on the panel itself when it holds nothing to press. It moves no focus:
 * `focus-restore` with `into` does that, beside it.
 */
export const behaviour: Behaviour = {
  name: 'dialog-role',
  attach(context) {
    const { element } = context;
    return {
      update(reads) {
        const control = context.control();
        setAttr(control, 'role', 'dialog');
        setAttr(control, 'aria-labelledby', partAt(element, reads['by'])?.id);
        setAttr(control, 'tabindex', '-1');
      },
      detach() {},
    };
  },
};
