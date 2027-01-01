import { partAt, setAttr, truth, type Behaviour } from './behaviour.ts';

/**
 * `dialog-role`: the atom is a dialog that does not hold the page, such as a popover's panel (0053, answer 2: the behaviour tells
 * the atom what it is). It keeps `role="dialog"` and `aria-labelledby` (the part `by` points at, the button that opens it) on the
 * atom's control, and `tabindex="-1"` so focus may rest on the panel itself when it holds nothing to press. It moves no focus:
 * `focus-restore` with `into` does that, beside it.
 *
 * With `alert` it is an `alertdialog`, a question that waits for its answer, such as a note in a corner (0217). `title` names it
 * by its own words in place of a button, and `describedby` ties the words that say more.
 */
export const behaviour: Behaviour = {
  name: 'dialog-role',
  attach(context) {
    const { element } = context;
    return {
      update(reads) {
        const control = context.control();
        // Such as a side bar that is a dialog only while it is laid over the page as a sheet.
        if (reads['active'] === false) {
          for (const name of ['role', 'aria-labelledby', 'aria-describedby', 'tabindex']) setAttr(control, name, undefined);
          return;
        }
        setAttr(control, 'role', truth(reads['alert']) ? 'alertdialog' : 'dialog');
        setAttr(control, 'aria-labelledby', (partAt(element, reads['title']) ?? partAt(element, reads['by']))?.id);
        setAttr(control, 'aria-describedby', partAt(element, reads['describedby'])?.id);
        setAttr(control, 'tabindex', '-1');
      },
      detach() {},
    };
  },
};
