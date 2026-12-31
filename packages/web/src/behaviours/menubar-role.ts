import { choicesOf, partAt, setAttr, text, truth, type Behaviour, type Item } from './behaviour.ts';

/**
 * `menubar-role`: the atom is a bar of menus, as an editor's File, Edit and View (#227). Its items are menus placed side by side; the
 * buttons that open them are the bar's items, and everything else (each menu's list) is passed over. It keeps `role="menubar"`
 * and its name (`label`, or the part `labelledby` points at) on the atom's control, and `role="menuitem"` and the Tab stop on
 * each button: the bar is one stop for the Tab key, held by the button last moved to.
 *
 * Left and Right move between the buttons, turning round in a language read right to left, and wrap at the ends; Home and End go
 * to the first and the last. With a menu open, Left and Right inside it close it and open the next one, so the open menu is carried
 * across the bar. Each menu opens, closes and moves inside itself as a menu always does: the bar asks it to, by pressing its
 * button, so it keeps one owner of whether it is open. A key a submenu or an item already took is left alone.
 */
export const behaviour: Behaviour = {
  name: 'menubar-role',
  attach(context) {
    const { element } = context;
    /** The key of the button that holds the Tab stop. */
    let current: string | undefined;
    const apply = (buttons: readonly Item[]): void => {
      const at = Math.max(0, buttons.findIndex(one => one.key === current));
      buttons.forEach((one, index) => {
        setAttr(one.control, 'role', 'menuitem');
        const value = index === at ? 0 : -1;
        if (one.control.tabIndex !== value || !one.control.hasAttribute('tabindex')) one.control.tabIndex = value;
      });
    };
    /** The button whose menu holds the target: the last button before it in the bar. */
    const ownerOf = (buttons: readonly Item[], target: Node): number => {
      const items = context.items();
      const at = items.findIndex(item => item.element.contains(target));
      let found = -1;
      for (let index = 0; index <= at; index += 1) {
        const item = items[index];
        const place = buttons.findIndex(one => one.element === item?.element);
        if (place >= 0) found = place;
      }
      return found;
    };
    const go = (buttons: readonly Item[], to: number, carry: boolean, from: number): void => {
      const next = buttons[(to + buttons.length) % buttons.length];
      const was = buttons[from];
      if (next === undefined) return;
      current = next.key;
      apply(buttons);
      if (!carry) {
        next.control.focus();
        return;
      }
      // The open menu asks to close by its own button, then the next opens by its own, after the first has put focus back.
      if (was !== undefined && was.control.getAttribute('aria-expanded') === 'true') was.control.click();
      setTimeout(() => {
        next.control.focus();
        if (next.control.getAttribute('aria-expanded') !== 'true') next.control.click();
      }, 0);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Node ? event.target : null;
      if (target === null) return;
      const buttons = choicesOf(context);
      const on = buttons.findIndex(one => one.control === target);
      const inside = on < 0 ? ownerOf(buttons, target) : -1;
      const from = on >= 0 ? on : inside;
      if (from < 0) return;
      const backwards = context.rightToLeft();
      const keys: Readonly<Record<string, number | undefined>> = {
        ArrowRight: from + (backwards ? -1 : 1),
        ArrowLeft: from + (backwards ? 1 : -1),
        Home: on >= 0 ? 0 : undefined,
        End: on >= 0 ? buttons.length - 1 : undefined,
      };
      const to = keys[event.key];
      if (to === undefined) return;
      event.preventDefault();
      const open = buttons[from]?.control.getAttribute('aria-expanded') === 'true';
      go(buttons, to, inside >= 0 || (open && event.key.startsWith('Arrow')), from);
    };
    const onFocus = (event: FocusEvent): void => {
      const buttons = choicesOf(context);
      const one = buttons.find(item => item.control === event.target);
      if (one === undefined || one.key === current) return;
      current = one.key;
      apply(buttons);
    };
    // With hover, and one menu of the bar open, a mouse over another button carries the open menu to it.
    let hover = false;
    const onOver = (event: PointerEvent): void => {
      if (!hover || event.pointerType !== 'mouse') return;
      const buttons = choicesOf(context);
      const to = buttons.findIndex(one => event.target instanceof Node && one.control.contains(event.target));
      const from = buttons.findIndex(one => one.control.getAttribute('aria-expanded') === 'true');
      if (to >= 0 && from >= 0 && to !== from) go(buttons, to, true, from);
    };
    element.addEventListener('pointerover', onOver);
    element.addEventListener('keydown', onKey);
    element.addEventListener('focusin', onFocus);
    return {
      itemsChanged() {
        apply(choicesOf(context));
      },
      update(reads) {
        hover = truth(reads['hover']);
        const control = context.control();
        const by = partAt(element, reads['labelledby'])?.id;
        const label = text(reads['label']);
        setAttr(control, 'role', 'menubar');
        setAttr(control, 'aria-labelledby', by);
        setAttr(control, 'aria-label', by === undefined && label !== '' ? label : undefined);
        apply(choicesOf(context));
      },
      detach() {
        element.removeEventListener('pointerover', onOver);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('focusin', onFocus);
      },
    };
  },
};
