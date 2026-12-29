import { moveFocus } from '../quiet-focus.ts';
import { setAttr, type Behaviour } from './behaviour.ts';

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
 */
export const behaviour: Behaviour = {
  name: 'scroll-to-top',
  attach(context) {
    const { element } = context;
    let marked: HTMLElement = element;
    const place = (): void => {
      // The corner bar it sits in has a surface of its own, which goes out of sight with it.
      const box = element.closest<HTMLElement>('ir-bar[hug]') ?? element;
      if (box !== marked) marked.removeAttribute('data-ir-at-top');
      marked = box;
      setAttr(marked, 'data-ir-at-top', window.scrollY > window.innerHeight / 2 ? undefined : '');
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
      const page = element.closest<HTMLElement>('[data-ir-page]') ?? document.body;
      // The button is about to go out of sight. Focus goes to the page itself, which takes it only for this.
      if (!page.hasAttribute('tabindex')) {
        page.setAttribute('tabindex', '-1');
        page.addEventListener('blur', () => page.removeAttribute('tabindex'), { once: true });
      }
      moveFocus(page, { preventScroll: true });
      window.scrollTo({ top: 0, behavior: context.lessMotion() ? 'instant' : 'smooth' });
    };
    element.addEventListener('click', go);
    return {
      update() {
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
