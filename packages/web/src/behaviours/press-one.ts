import { choicesOf, partAt, setAttr, text, type Behaviour, type Item } from './behaviour.ts';

/**
 * `press-one`: the atom is a named group of toggle buttons of which at most one is pressed, as a text editor's alignment buttons
 * (#227). It keeps `role="group"` and its name (`label`, or the part `labelledby` points at) on the atom. Each button stays a real
 * button with `aria-pressed` and its own stop for the Tab key: the toggle button atom owns that. When one is pressed, the behaviour
 * tells every other one it is not, through its `pressed` setting, and raises `choose` with the pressed one's key and place, or
 * with an empty key when the pressed one was pressed again and none is now. With `keep`, pressing the pressed one changes nothing,
 * so one is always pressed.
 *
 * Use pick-one, over radios, when the arrow keys should move the choice and the set is one stop for the Tab key.
 */
export const behaviour: Behaviour = {
  name: 'press-one',
  attach(context) {
    const { element } = context;
    let keep = false;
    const pressed = (item: Item): boolean => item.control.getAttribute('aria-pressed') === 'true';
    const onChange = (event: Event): void => {
      const buttons = choicesOf(context);
      const index = buttons.findIndex(one => event.target instanceof Node && one.element.contains(event.target));
      const item = buttons[index];
      if (item === undefined) return;
      const now = (event as CustomEvent<{ value?: unknown }>).detail?.value === true;
      if (!now && keep) {
        item.element.setAttribute('pressed', 'true');
        return;
      }
      if (now) for (const one of buttons) if (one !== item && pressed(one)) one.element.setAttribute('pressed', 'false');
      context.raise('choose', now ? { key: item.key, index: index + 1 } : { key: '', index: 0 });
    };
    element.addEventListener('change', onChange);
    return {
      update(reads) {
        keep = reads['keep'] === true;
        const label = text(reads['label']);
        const by = partAt(element, reads['labelledby'])?.id;
        const control = context.control();
        setAttr(control, 'role', 'group');
        setAttr(control, 'aria-labelledby', by);
        setAttr(control, 'aria-label', by === undefined && label !== '' ? label : undefined);
      },
      detach() {
        element.removeEventListener('change', onChange);
      },
    };
  },
};
