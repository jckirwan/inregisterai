import { PUT_BACK, showSaid } from '../render/put-back.ts';
import { choicesOf, partAt, setAttr, text, type Behaviour, type Item } from './behaviour.ts';

/**
 * `press-one`: the atom is a named group of toggle buttons of which at most one is pressed, as a text editor's alignment buttons
 * (#227). It keeps `role="group"` and its name (`label`, or the part `labelledby` points at) on the atom. Each button stays a real
 * button with `aria-pressed` and its own stop for the Tab key: the toggle button atom owns that. When one is pressed, the behaviour
 * tells every other one it is not, through its `pressed` setting, and raises `choose` with the pressed one's key and place, or
 * with an empty key when the pressed one was pressed again and none is now. With `keep`, pressing the pressed one changes nothing,
 * so one is always pressed.
 *
 * When the save a press asked for did not work, tied to the button's own change or to `choose`, the group shows the page's data
 * again: the button that was unpressed is pressed once more (0093). The newest press decides.
 *
 * Use pick-one, over radios, when the arrow keys should move the choice and the set is one stop for the Tab key.
 */
export const behaviour: Behaviour = {
  name: 'press-one',
  attach(context) {
    const { element } = context;
    let keep = false;
    /** The newest press, with the buttons it unpressed. */
    let newest: { readonly button: HTMLElement; readonly undone: readonly HTMLElement[] } | undefined;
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
      const undone = now ? buttons.filter(one => one !== item && pressed(one)).map(one => one.element) : [];
      for (const one of undone) one.setAttribute('pressed', 'false');
      const press = { button: item.element, undone };
      newest = press;
      void context.raise('choose', now ? { key: item.key, index: index + 1 } : { key: '', index: 0 })?.then(done => {
        if (done || newest !== press) return;
        showSaid(press.button, !now);
        pressAgain();
      });
    };
    const pressAgain = (): void => {
      // Every other one, since an older press still out may have unpressed one too.
      for (const { element: one } of choicesOf(context)) if (one !== newest?.button) showSaid(one, newest?.undone.includes(one) === true);
    };
    const onPutBack = (event: Event): void => {
      if (newest !== undefined && event.composedPath()[0] === newest.button) pressAgain();
    };
    element.addEventListener('change', onChange);
    element.addEventListener(PUT_BACK, onPutBack);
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
        element.removeEventListener(PUT_BACK, onPutBack);
      },
    };
  },
};
