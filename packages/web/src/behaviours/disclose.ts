import { madeIn } from '../blocks/root.ts';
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
      if (!madeIn(event, element) && !madeIn(event, panel)) return;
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
        const changed = open !== was && !first;
        first = false;
        // Nothing is read as the page is first drawn: a brand timing has the browser style the page (issue 445).
        if (!changed) return;
        const settled = (): void => void context.raise('settled', { open });
        // As it opens and as it closes, that is what is wanted: the browser takes in `hidden` before `anchor-position` lifts the
        // panel or lets it go, or its fade starts from a box in the wrong place, and a closed one is still drawn (#276).
        const duration = context.motion(text(reads['pace']) === 'quick' ? 'motion-quick' : 'motion-steady');
        if (!open || duration <= 0 || typeof panel.animate !== 'function') {
          settled();
          return;
        }
        // Only where it starts is said, so it ends where the page draws it. Only the move and the fade are animated.
        const way = text(reads['way']);
        const from = way === 'down' ? '0 calc(var(--motion-rise) * -1)' : way === 'across' ? `calc(var(--motion-slide, 24px) * ${context.rightToLeft() ? 1 : -1}) 0` : undefined;
        const run = panel.animate([{ opacity: 0, ...(from === undefined ? {} : { translate: from }) }, { opacity: 1, ...(from === undefined ? {} : { translate: '0 0' }) }], { duration, easing: 'ease-out' });
        run?.finished?.then(settled, () => {});
      },
      detach() {
        element.removeEventListener('press', onPress);
        doc.removeEventListener('keydown', onKey);
      },
    };
  },
};
