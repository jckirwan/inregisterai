import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

/** The product's fixed screen steps (the same ones a setting per screen names), not a size typed into a page. */
const SCREENS: Readonly<Record<string, string>> = { sm: '40rem', md: '48rem', lg: '64rem', xl: '80rem', '2xl': '96rem' };

/**
 * `disclose`: a button that shows and hides one part. A press raises `expand` with the open value it asks for; the page sets
 * `open`. It keeps `aria-expanded` and `aria-controls` on the button's control true, and `hidden` on the part. The part
 * fades in over the brand's `motion-steady`, and appears at once for a person who asked for less motion.
 *
 * How it starts (0057): with `startfolded`, it asks once, when first drawn, for that; with `wide`, it asks once to be open at
 * or above that screen step and folded under it. After that it follows `open`, which the person changes with the button. With
 * `escape`, Escape in the open part or on the button asks to fold it and puts focus back on the button.
 */
export const behaviour: Behaviour = {
  name: 'disclose',
  attach(context) {
    const { element } = context;
    let open = false;
    let first = true;
    let escape = false;
    let panel: HTMLElement | null = null;
    let started = false;
    const onPress = (event: Event): void => {
      if (event.target !== element) return;
      context.raise('expand', { open: !open });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (!escape || !open || event.key !== 'Escape' || event.defaultPrevented) return;
      const target = event.target instanceof Node ? event.target : null;
      if (target === null || !(element.contains(target) || panel?.contains(target) === true)) return;
      event.preventDefault();
      context.raise('expand', { open: false });
      context.control().focus();
    };
    const doc = element.ownerDocument;
    element.addEventListener('press', onPress);
    doc.addEventListener('keydown', onKey);
    /** How it starts, when the reads say: `startfolded` first, then the screen against `wide`. Nothing when neither is given. */
    const start = (reads: Readonly<Record<string, unknown>>): boolean | undefined => {
      if (typeof reads['startfolded'] === 'boolean') return !reads['startfolded'];
      const wide = SCREENS[text(reads['wide'])];
      if (wide === undefined) return undefined;
      const view = doc.defaultView;
      // Where the screen cannot be measured, as on a server, it starts open, as on a wide screen.
      return typeof view?.matchMedia === 'function' ? view.matchMedia(`(min-width: ${wide})`).matches : true;
    };
    return {
      update(reads) {
        const was = open;
        open = truth(reads['open']);
        escape = truth(reads['escape']);
        const control = context.control();
        panel = partAt(element, reads['panel']);
        setAttr(control, 'aria-expanded', String(open));
        setAttr(control, 'aria-controls', panel?.id);
        if (!started) {
          started = true;
          const wanted = start(reads);
          // Asked once the page has finished drawing, so the answer walks a page that is all there.
          if (wanted !== undefined && wanted !== open) queueMicrotask(() => context.raise('expand', { open: wanted }));
        }
        if (panel === null) return;
        panel.hidden = !open;
        const opens = open && !was && !first;
        first = false;
        if (!opens || typeof panel.animate !== 'function') return;
        // Read only when the panel opens: reading a brand timing has the browser style the page.
        const duration = context.motion('motion-steady');
        if (duration > 0) panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: 'ease-out' });
      },
      detach() {
        element.removeEventListener('press', onPress);
        doc.removeEventListener('keydown', onKey);
      },
    };
  },
};
