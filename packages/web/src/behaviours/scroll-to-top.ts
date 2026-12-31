import { moveFocus } from '../quiet-focus.ts';
import { partAt, setAttr, tabbable, text, type Behaviour } from './behaviour.ts';

/** The buttons on the page now, each told when the page moves. One listener serves them all. */
const told = new Set<() => void>();
const tell = (): void => {
  for (const one of told) one();
};

/**
 * `scroll-to-top`: a press goes to the top of the page, and the keyboard's place goes with it, so the next Tab is the first
 * thing on the page. While the page is at its top, or within half a screen of it, the button is out of sight and out of the
 * Tab order; it keeps its room, so nothing moves as it comes and goes (0122). A person who asked for less motion is taken
 * there at once.
 *
 * `box` names a box that scrolls, and `edge` end goes to its end in place of its top, as back to the newest message does.
 * `after` start shows the button from the first movement, and `motion` slide slides it in (0208).
 */
export const behaviour: Behaviour = {
  name: 'scroll-to-top',
  attach(context) {
    const { element } = context;
    let marked: HTMLElement = element;
    let boxId: unknown;
    let toEnd = false;
    let fromStart = false;
    let listened: HTMLElement | undefined;
    let grown: MutationObserver | undefined;
    const given = (): HTMLElement | null => partAt(element, boxId);
    /** Whether what scrolls is already where the button goes, or near enough: half a screen of it, or at once with `after` start. */
    const there = (): boolean => {
      const box = given();
      const height = box?.clientHeight ?? window.innerHeight;
      const near = fromStart ? 1 : height / 2;
      const top = box?.scrollTop ?? window.scrollY;
      if (!toEnd) return fromStart ? top <= 0 : top <= near;
      const whole = box?.scrollHeight ?? element.ownerDocument.documentElement.scrollHeight;
      return whole - height - top <= near;
    };
    const place = (): void => {
      // The corner bar it sits in has a surface of its own, which goes out of sight with it.
      const box = element.closest<HTMLElement>('ir-bar[hug]') ?? element;
      if (box !== marked) marked.removeAttribute('data-ir-at-top');
      marked = box;
      setAttr(marked, 'data-ir-at-top', there() ? '' : undefined);
    };
    /**
     * Looks once the page has been laid out for its next frame. Asking in the turn that draws the page would have the browser style
     * and lay out all of it at once, about 40 ms on a slow phone, and then again (issue 441). It is still before that frame is painted.
     */
    let asked: number | undefined;
    const soon = (): void => {
      if (typeof requestAnimationFrame !== 'function') place();
      else
        asked ??= requestAnimationFrame(() => {
          asked = undefined;
          place();
        });
    };
    const go = (): void => {
      if (context.control().hasAttribute('data-ir-disabled')) return;
      const behavior: ScrollBehavior = context.lessMotion() ? 'instant' : 'smooth';
      const box = given();
      if (box !== null) {
        // The box is reached from the keyboard and has a name, so it takes the focus the button is about to lose.
        moveFocus(box, { preventScroll: true });
        box.scrollTo({ top: toEnd ? box.scrollHeight : 0, behavior });
        return;
      }
      const page = element.closest<HTMLElement>('[data-ir-page]') ?? document.body;
      // The button is about to go out of sight. Focus goes to the page itself, which takes it only for this. At the end it
      // goes to the last thing on the page a person can use.
      const last = toEnd ? tabbable(page).filter(one => !element.contains(one)).at(-1) : undefined;
      if (last !== undefined) moveFocus(last, { preventScroll: true });
      else {
        if (!page.hasAttribute('tabindex')) {
          page.setAttribute('tabindex', '-1');
          page.addEventListener('blur', () => page.removeAttribute('tabindex'), { once: true });
        }
        moveFocus(page, { preventScroll: true });
      }
      window.scrollTo({ top: toEnd ? element.ownerDocument.documentElement.scrollHeight : 0, behavior });
    };
    /** A box says where it is by its own scroll, and grows without one. */
    const follow = (box: HTMLElement | null): void => {
      if (box === (listened ?? null)) return;
      listened?.removeEventListener('scroll', soon);
      grown?.disconnect();
      grown = undefined;
      listened = box ?? undefined;
      if (box === null) return;
      box.addEventListener('scroll', soon, { passive: true });
      if (typeof MutationObserver === 'function') {
        grown = new MutationObserver(soon);
        grown.observe(box, { childList: true, subtree: true, characterData: true });
      }
    };
    element.addEventListener('click', go);
    return {
      update(reads) {
        boxId = reads['box'];
        toEnd = text(reads['edge']) === 'end';
        fromStart = text(reads['after']) === 'start';
        setAttr(element.closest('ir-bar[hug]') ?? element, 'data-ir-slide', text(reads['motion']) === 'slide' ? '' : undefined);
        follow(given());
        if (told.size === 0) {
          window.addEventListener('scroll', tell, { passive: true });
          window.addEventListener('resize', tell, { passive: true });
        }
        told.add(place);
        soon();
      },
      detach() {
        element.removeEventListener('click', go);
        told.delete(place);
        follow(null);
        marked.removeAttribute('data-ir-slide');
        if (asked !== undefined) cancelAnimationFrame(asked);
        asked = undefined;
        marked.removeAttribute('data-ir-at-top');
        if (told.size > 0) return;
        window.removeEventListener('scroll', tell);
        window.removeEventListener('resize', tell);
      },
    };
  },
};
