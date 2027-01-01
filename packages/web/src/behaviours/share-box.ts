import { text, truth, type Behaviour } from './behaviour.ts';

/** The box last shown for each group in each document, and when it closed. */
interface Shown {
  readonly element: Element;
  box: DOMRect;
  closed: number | undefined;
}
const GROUPS = new WeakMap<Document, Map<string, Shown>>();

/** How long after one closes that the next still comes from its place. */
const SOON = 300;

/**
 * `share-box`: panels of one `group` look like one box that moves and changes size, such as the panels of a row of site menus. As
 * one opens while another is open or has just closed, it starts where that one was, at its size, and slides to its own place. Only
 * transforms move. For a person who asked for less motion it is simply there.
 */
export const behaviour: Behaviour = {
  name: 'share-box',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    let open = false;
    let group = '';
    const groups = (): Map<string, Shown> => {
      let known = GROUPS.get(doc);
      if (known === undefined) GROUPS.set(doc, (known = new Map()));
      return known;
    };
    const later = (run: () => void): void => {
      const view = doc.defaultView;
      if (view?.requestAnimationFrame === undefined) queueMicrotask(run);
      else view.requestAnimationFrame(() => run());
    };
    const arrive = (): void => {
      if (!open) return;
      const control = context.control();
      const to = control.getBoundingClientRect();
      if (to.width === 0) return;
      const last = groups().get(group);
      groups().set(group, { element, box: to, closed: undefined });
      const duration = context.motion('motion-steady');
      if (last === undefined || last.element === element || duration === 0 || typeof control.animate !== 'function') return;
      if (last.closed !== undefined && Date.now() - last.closed > SOON) return;
      const from = last.box;
      control.animate(
        [
          { transformOrigin: 'top left', translate: `${from.left - to.left}px ${from.top - to.top}px`, scale: `${from.width / to.width} ${from.height / to.height}` },
          { transformOrigin: 'top left', translate: '0 0', scale: '1 1' },
        ],
        { duration, easing: 'ease-out' },
      );
    };
    return {
      update(reads) {
        const now = truth(reads['active']);
        group = text(reads['group']);
        if (now === open) return;
        open = now;
        // Once it is shown and placed.
        if (now) later(arrive);
        else {
          const mine = groups().get(group);
          if (mine?.element === element) mine.closed = Date.now();
        }
      },
      detach() {
        if (groups().get(group)?.element === element) groups().delete(group);
      },
    };
  },
};
