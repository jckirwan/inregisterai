import { choicesOf, partAt, setAttr, truth, type Behaviour, type Item } from './behaviour.ts';

/** The menu item a control is, by what it is (0053, answer 2: the behaviour tells each atom what it is, from its card's control). */
function kindOf(control: HTMLElement): string {
  if (control instanceof HTMLInputElement && control.type === 'checkbox') return 'menuitemcheckbox';
  if (control instanceof HTMLInputElement && control.type === 'radio') return 'menuitemradio';
  return 'menuitem';
}

/** Whether a control opens a menu of its own: the button of a menu placed in this one. */
const opensMenu = (control: Element): boolean => control.getAttribute('aria-haspopup') === 'menu';

/**
 * `menu-role`: the atom is a menu of actions, and each item a menu item (0053, answer 2: the behaviour tells each atom what it is).
 * It keeps `role="menu"` and `aria-labelledby` (the part `by` points at, the button that opens it) on the atom's control, and the
 * role of each item's control, by what the item is (#227): a checkbox is a `menuitemcheckbox` and a radio a `menuitemradio`, each
 * keeping its own real input, so the browser says whether it is ticked; any other control is a `menuitem`, and the button of a menu
 * placed among the items opens that menu as a submenu. Words, rules and boxes that only hold others are not items: words take `role="none"`, a divider stays a
 * separator, and a named `option-group` stays a group whose own blocks are items.
 *
 * Pressing a menu item raises `done` with the reason `press`, after the item's own action has been asked for. Picking a radio is a
 * plain choice and raises it too, the one already picked as well, unless `keepopen` is true. Ticking a box keeps the menu open, so
 * more than one can be ticked. Enter on either takes it, as Space does. Pressing the button of a submenu opens that submenu and
 * keeps this one open. Tab raises `done` with the reason `tab`, and goes on to wherever it was going. The composition puts the menu
 * away.
 */
export const behaviour: Behaviour = {
  name: 'menu-role',
  attach(context) {
    const { element } = context;
    const itemOf = (target: EventTarget | null): Item | undefined => choicesOf(context).find(item => target instanceof Node && item.element.contains(target));
    const onPress = (event: Event): void => {
      if (event.target === element || !element.contains(event.target as Node)) return;
      const item = itemOf(event.target);
      // The button over an inline submenu opens it in place: the menu stays, and what now shows is told what it is.
      if (item !== undefined && item.element.nextElementSibling?.matches('ir-stack[look=menu]') === true && item.control.hasAttribute('aria-expanded')) {
        setTimeout(() => dress(by));
        return;
      }
      if (item !== undefined && (opensMenu(item.control) || kindOf(item.control) !== 'menuitem')) return;
      // A press inside a submenu is that submenu's to say: its own done reaches this menu too.
      if (item === undefined && event.target instanceof Element && event.target.closest('[role=menu]') !== context.control()) return;
      context.raise('done', { reason: 'press' });
    };
    let keepopen = false;
    // The browser's own arrows move between radios and click the one they reach, which is not a choice made.
    let arrowed = false;
    const notArrowed = (): void => void (arrowed = false);
    const onClick = (event: Event): void => {
      if (keepopen || arrowed) return;
      const item = choicesOf(context).find(one => one.control === event.target);
      if (item === undefined || kindOf(item.control) !== 'menuitemradio') return;
      // After the radio's own change is raised, which the browser does after its click.
      setTimeout(() => context.raise('done', { reason: 'press' }));
    };
    const onKey = (event: KeyboardEvent): void => {
      arrowed = event.key.startsWith('Arrow');
      if (event.key === 'Tab') {
        context.raise('done', { reason: 'tab' });
        return;
      }
      if (event.key !== 'Enter' || event.defaultPrevented) return;
      const item = choicesOf(context).find(one => one.control === event.target);
      // A box or a radio takes Enter as a menu item does, as well as Space, which its own input already takes.
      if (item !== undefined && kindOf(item.control) !== 'menuitem') {
        event.preventDefault();
        item.control.click();
      }
    };
    // With hover, a mouse that rests on a row of a submenu opens it, and one that rests on another row puts it away. A press
    // and the arrow keys do the same, so nothing is reached only by resting.
    let hover = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let resting: Item | undefined;
    const still = (): void => {
      clearTimeout(timer);
      resting = undefined;
    };
    const onOver = (event: PointerEvent): void => {
      if (!hover || event.pointerType !== 'mouse') return;
      const item = itemOf(event.target);
      if (item === resting) return;
      still();
      if (item === undefined) return;
      resting = item;
      timer = setTimeout(() => {
        for (const other of choicesOf(context)) {
          if (opensMenu(other.control) && other.element !== item.element && other.control.getAttribute('aria-expanded') === 'true') other.control.click();
        }
        if (opensMenu(item.control) && item.control.getAttribute('aria-expanded') !== 'true') item.control.click();
      }, context.time('tip-wait', 300));
    };
    element.addEventListener('pointerover', onOver);
    element.addEventListener('pointerleave', still);
    element.addEventListener('press', onPress);
    element.addEventListener('keydown', onKey);
    element.addEventListener('click', onClick);
    element.addEventListener('keyup', notArrowed);
    element.addEventListener('pointerdown', notArrowed);
    const dress = (by: unknown): void => {
      const control = context.control();
      setAttr(control, 'role', 'menu');
      setAttr(control, 'aria-labelledby', partAt(element, by)?.id);
      const choices = choicesOf(context, true);
      for (const item of choices) {
        setAttr(item.control, 'role', kindOf(item.control));
        // A row of an inline submenu is reached with the arrows, as every row is, never by Tab.
        if (item.element.parentElement !== null && item.element.parentElement !== element && item.element.parentElement.matches('ir-stack[look=menu]') && !item.control.hasAttribute('tabindex')) item.control.tabIndex = -1;
      }
      // Words among the items, such as a group's label, are read as words with no role of their own, which a menu allows (#226).
      const chosen = new Set(choices.map(item => item.control));
      for (const item of context.items()) if (!chosen.has(item.control) && /^(p|h[1-6])$/.test(item.control.localName)) setAttr(item.control, 'role', 'none');
    };
    let by: unknown;
    return {
      itemsChanged() {
        dress(by);
      },
      update(reads) {
        by = reads['by'];
        keepopen = truth(reads['keepopen']);
        hover = truth(reads['hover']);
        dress(by);
      },
      detach() {
        still();
        element.removeEventListener('pointerover', onOver);
        element.removeEventListener('pointerleave', still);
        element.removeEventListener('press', onPress);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('click', onClick);
        element.removeEventListener('keyup', notArrowed);
        element.removeEventListener('pointerdown', notArrowed);
      },
    };
  },
};
