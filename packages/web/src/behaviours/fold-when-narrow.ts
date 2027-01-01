import { madeIn } from '../blocks/root.ts';
import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';
import { isScreenStep, screenWidth, watchScreen } from './screens.ts';

/** The container sizes it can fold under (0055), the same steps a container's own width is measured in. `styles.css` holds the rules. */
const CONTAINERS: readonly string[] = ['sm', 'md', 'lg', 'xl', '2xl'];

/**
 * `fold-when-narrow`: under the `below` size (md unless said) the atom is folded: hidden unless `open`, behind the button
 * `toggle` points at, whose press raises `expand` with the open value it asks for, and whose control keeps `aria-expanded` and
 * `aria-controls` true. Escape inside the open atom, or on the button, raises `expand` with false and puts focus back on the
 * button. At or above that size the atom is always shown and the button is hidden.
 *
 * `within` says what is measured:
 *
 * - `screen` (the default): the screen's width, in script. Each change of size raises `fold`, and so does a first draw that is narrow.
 * - `container` (0055): the width of the nearest size container around the atom, in CSS. The behaviour writes marks
 *   (`data-ir-fold` and `data-ir-open` on the atom, `data-ir-fold-toggle` on the button) and `styles.css` folds by them, so a
 *   page a server drew is folded before any script runs. It raises no `fold`, because script does not watch the width.
 */
export const behaviour: Behaviour = {
  name: 'fold-when-narrow',
  attach(context) {
    const { element } = context;
    const view = element.ownerDocument.defaultView;
    let open = false;
    let toggleId: unknown;
    let below = 'md';
    let within = 'screen';
    let query: ReturnType<typeof watchScreen> | undefined;
    let folded: boolean | undefined;
    let marked: HTMLElement | null = null;
    const toggle = (): HTMLElement | null => partAt(element, toggleId);
    const control = (): HTMLElement | null => {
      const button = toggle();
      return button?.querySelector('button') ?? button;
    };
    /** Whether the atom is folded now: by the screen, or, within a container, by whether its button is shown. */
    const foldedNow = (): boolean => {
      if (within !== 'container') return query?.matches() === true;
      const button = toggle();
      if (button === null) return false;
      return typeof getComputedStyle === 'function' ? getComputedStyle(button).display !== 'none' : true;
    };
    /** Which side the open atom is laid over the page from, as a sheet (0229). Empty, it opens where it stands. */
    let over = '';
    const applyScreen = (): void => {
      const now = query?.matches() === true;
      const button = toggle();
      // With no button drawn there is no way to show it again, so it is not folded.
      element.hidden = now && !open && button !== null;
      if (button !== null) button.hidden = !now;
      setAttr(element, 'data-ir-sheet', now && open && over !== '' ? over : undefined);
      const inner = control();
      if (inner !== null) {
        setAttr(inner, 'aria-expanded', now ? String(open) : undefined);
        setAttr(inner, 'aria-controls', now && element.id !== '' ? element.id : undefined);
      }
      // Told on a change, and once when it is first drawn narrow, so a page can draw what only a narrow screen needs.
      if ((folded ?? false) !== now) context.raise('fold', { folded: now });
      folded = now;
    };
    const applyContainer = (): void => {
      const button = toggle();
      setAttr(element, 'data-ir-fold', below);
      setAttr(element, 'data-ir-open', open ? '' : undefined);
      if (marked !== null && marked !== button) setAttr(marked, 'data-ir-fold-toggle', undefined);
      marked = button;
      if (button !== null) setAttr(button, 'data-ir-fold-toggle', below);
      // The button is hidden by CSS when the atom is not folded, so its state can always be said.
      const inner = control();
      if (inner !== null) {
        setAttr(inner, 'aria-expanded', String(open));
        setAttr(inner, 'aria-controls', element.id !== '' ? element.id : undefined);
      }
    };
    const apply = (): void => (within === 'container' ? applyContainer() : applyScreen());
    const onPress = (event: Event): void => {
      if (event.composedPath()[0] !== toggle()) return;
      if (within === 'container' || query?.matches() === true) context.raise('expand', { open: !open });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !open || event.defaultPrevented || !foldedNow()) return;
      if (!madeIn(event, element) && !madeIn(event, toggle())) return;
      event.preventDefault();
      context.raise('expand', { open: false });
      control()?.focus();
    };
    /** A press beside the sheet, on its backdrop, puts it away. */
    const onOutside = (event: Event): void => {
      if (!open || !element.hasAttribute('data-ir-sheet')) return;
      const button = toggle();
      const path = event.composedPath();
      // The backdrop is the atom's own shadow, so a press on it is told as one outside the atom's box.
      const box = element.getBoundingClientRect();
      const { clientX: x, clientY: y } = event as PointerEvent;
      if ((button !== null && path.includes(button)) || (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)) return;
      context.raise('expand', { open: false });
    };
    const listen = (): void => {
      query?.stop();
      query = undefined;
      if (within === 'container') return;
      if (typeof view?.matchMedia !== 'function') return;
      query = watchScreen(view, () => `(max-width: calc(${screenWidth(below) ?? screenWidth('md')} - 0.02px))`, apply);
    };
    /** Takes off every mark of the other way of folding, when `within` changes. */
    const clear = (): void => {
      setAttr(element, 'data-ir-fold', undefined);
      setAttr(element, 'data-ir-open', undefined);
      if (marked !== null) setAttr(marked, 'data-ir-fold-toggle', undefined);
      marked = null;
      element.hidden = false;
      const button = toggle();
      if (button !== null) button.hidden = false;
    };
    const doc = element.ownerDocument;
    doc.addEventListener('press', onPress, true);
    doc.addEventListener('keydown', onKey);
    doc.addEventListener('pointerdown', onOutside, true);
    let started = false;
    return {
      update(reads) {
        open = truth(reads['open']);
        over = text(reads['over']);
        toggleId = reads['toggle'];
        const how = text(reads['within']) === 'container' ? 'container' : 'screen';
        const wanted = text(reads['below']);
        const next = (how === 'container' ? CONTAINERS.includes(wanted) : isScreenStep(wanted)) ? wanted : how === 'container' ? '2xl' : 'md';
        if (!started || next !== below || how !== within) {
          if (started && how !== within) clear();
          started = true;
          below = next;
          within = how;
          listen();
        }
        apply();
      },
      detach() {
        query?.stop();
        query = undefined;
        started = false;
        setAttr(element, 'data-ir-sheet', undefined);
        doc.removeEventListener('press', onPress, true);
        doc.removeEventListener('keydown', onKey);
        doc.removeEventListener('pointerdown', onOutside, true);
        if (within === 'container') clear();
      },
    };
  },
};
