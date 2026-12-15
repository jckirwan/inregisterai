import { actionable, partAt, setAttr, type Behaviour } from './behaviour.ts';

/**
 * `menu-role`: the atom is a menu of actions, and each item a menu item (0053, answer 2: the behaviour tells each atom what it is).
 * It keeps `role="menu"` and `aria-labelledby` (the part `by` points at, the button that opens it) on the atom's control, and
 * `role="menuitem"` on the control of each item a person can press; a line among them keeps its own role, and words among them take none. Pressing an item raises `done` with the reason `press`, after the item's own action has
 * been asked for; Tab raises `done` with the reason `tab`, and goes on to wherever it was going. The composition puts the menu away.
 */
export const behaviour: Behaviour = {
  name: 'menu-role',
  attach(context) {
    const { element } = context;
    const onPress = (event: Event): void => {
      if (event.target !== element && element.contains(event.target as Node)) context.raise('done', { reason: 'press' });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Tab') context.raise('done', { reason: 'tab' });
    };
    element.addEventListener('press', onPress);
    element.addEventListener('keydown', onKey);
    const dress = (by: unknown): void => {
      const control = context.control();
      setAttr(control, 'role', 'menu');
      setAttr(control, 'aria-labelledby', partAt(element, by)?.id);
      // Only what can be pressed is a menu item. A line between groups keeps its own role (separator). Words, such as a group's
      // label, are read as words with no role of their own, which a menu allows.
      const pressed = new Set(actionable(context.items()).map(item => item.control));
      for (const item of context.items()) setAttr(item.control, 'role', pressed.has(item.control) ? 'menuitem' : item.control.localName === 'hr' ? undefined : 'none');
    };
    let by: unknown;
    return {
      itemsChanged() {
        dress(by);
      },
      update(reads) {
        by = reads['by'];
        dress(by);
      },
      detach() {
        element.removeEventListener('press', onPress);
        element.removeEventListener('keydown', onKey);
      },
    };
  },
};
