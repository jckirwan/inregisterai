import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

/**
 * The screen sizes it can fold under. They are the product's fixed screen steps (the same `sm`, `md` and `lg` a setting per
 * screen names), not a size typed into a page, so a brand changes none of them.
 */
const SCREENS: Readonly<Record<string, string>> = { sm: '40rem', md: '48rem', lg: '64rem' };

/**
 * `fold-when-narrow`: under the `below` screen size (md unless said) the atom is folded: hidden unless `open`, behind the
 * button `toggle` points at, whose press raises `expand` with the open value it asks for, and whose control keeps
 * `aria-expanded` and `aria-controls` true. Escape inside the open atom raises `expand` with false and puts focus back on the
 * button. At or above that size the atom is always shown and the button is hidden. Each change of size raises `fold`.
 */
export const behaviour: Behaviour = {
  name: 'fold-when-narrow',
  attach(context) {
    const { element } = context;
    const view = element.ownerDocument.defaultView;
    let open = false;
    let toggleId: unknown;
    let below = 'md';
    let query: MediaQueryList | undefined;
    let folded: boolean | undefined;
    const toggle = (): HTMLElement | null => partAt(element, toggleId);
    const control = (): HTMLElement | null => {
      const button = toggle();
      return button?.querySelector('button') ?? button;
    };
    const apply = (): void => {
      const now = query?.matches === true;
      const button = toggle();
      element.hidden = now && !open;
      if (button !== null) button.hidden = !now;
      const inner = control();
      if (inner !== null) {
        setAttr(inner, 'aria-expanded', now ? String(open) : undefined);
        setAttr(inner, 'aria-controls', now && element.id !== '' ? element.id : undefined);
      }
      if (folded !== undefined && folded !== now) context.raise('fold', { folded: now });
      folded = now;
    };
    const onPress = (event: Event): void => {
      if (query?.matches === true && event.target === toggle()) context.raise('expand', { open: !open });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !open || query?.matches !== true || event.defaultPrevented) return;
      event.preventDefault();
      context.raise('expand', { open: false });
      control()?.focus();
    };
    const listen = (): void => {
      query?.removeEventListener('change', apply);
      query = typeof view?.matchMedia === 'function' ? view.matchMedia(`(max-width: calc(${SCREENS[below] ?? SCREENS['md']} - 0.02px))`) : undefined;
      query?.addEventListener('change', apply);
    };
    const doc = element.ownerDocument;
    doc.addEventListener('press', onPress, true);
    element.addEventListener('keydown', onKey);
    return {
      update(reads) {
        open = truth(reads['open']);
        toggleId = reads['toggle'];
        const wanted = text(reads['below']);
        const next = Object.hasOwn(SCREENS, wanted) ? wanted : 'md';
        if (query === undefined || next !== below) {
          below = next;
          listen();
        }
        apply();
      },
      detach() {
        query?.removeEventListener('change', apply);
        doc.removeEventListener('press', onPress, true);
        element.removeEventListener('keydown', onKey);
      },
    };
  },
};
