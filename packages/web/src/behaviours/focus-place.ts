import { setAttr, text, type Behaviour } from './behaviour.ts';
import { matches, outOfReach, parse, spoken } from './shortcut.ts';

/**
 * `focus-place`: the atom is a place the keyboard's focus can rest, one stop in the Tab order, such as a note or the corner
 * the notes stand in. With `keys`, such as F8, those keys move focus to it from anywhere on the page. It is named by `label`.
 * With no label and no keys it does nothing, so a block may offer it as a choice.
 */
export const behaviour: Behaviour = {
  name: 'focus-place',
  attach(context) {
    let keys: ReturnType<typeof parse>;
    const doc = context.element.ownerDocument;
    const control = context.control();
    const hadRole = control.hasAttribute('role');
    let listening = false;
    const onKey = (event: KeyboardEvent): void => {
      if (keys === undefined || event.defaultPrevented || event.repeat || !control.isConnected) return;
      if (!matches(keys, event) || outOfReach(control)) return;
      event.preventDefault();
      control.focus();
    };
    return {
      update(reads) {
        keys = parse(text(reads['keys']), false);
        const label = text(reads['label']);
        // Nothing asked: no stop in the Tab order, which a block that hands on its own optional words counts on.
        if (label === '' && keys === undefined) {
          for (const name of ['tabindex', 'aria-label', 'aria-keyshortcuts', ...(hadRole ? [] : ['role'])]) setAttr(control, name, undefined);
          return;
        }
        setAttr(control, 'tabindex', '0');
        if (!hadRole) setAttr(control, 'role', label === '' ? undefined : 'group');
        setAttr(control, 'aria-label', label === '' ? undefined : label);
        setAttr(control, 'aria-keyshortcuts', keys === undefined ? undefined : spoken(keys));
        // Listened for only where keys are asked.
        if (keys !== undefined && !listening) {
          doc.addEventListener('keydown', onKey);
          listening = true;
        }
      },
      detach() {
        doc.removeEventListener('keydown', onKey);
        for (const name of ['tabindex', 'aria-label', 'aria-keyshortcuts', ...(hadRole ? [] : ['role'])]) setAttr(control, name, undefined);
      },
    };
  },
};
