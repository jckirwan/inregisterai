import { partAt, text, truth, type Behaviour } from './behaviour.ts';

const PLACES = ['start', 'center', 'end'] as const;
type Place = (typeof PLACES)[number];

/**
 * `scroll-to`: brings one part, or one item of a list, into view when the page names another: a saved place when it is first
 * drawn, a new turn held near the top, or a message a person asked to go to (0208). A box that scrolls is the only thing
 * moved; a part that does not scroll moves the page. Focus is never moved. A person who asked for less motion is taken there
 * at once, and so is everyone the first time.
 *
 * With `keeps`, what a person is reading stays where it is when items are added above it, as older messages load.
 */
export const behaviour: Behaviour = {
  name: 'scroll-to',
  attach(context) {
    const { element } = context;
    let last: string | undefined;
    let started = false;
    let keeps = false;
    let held: { readonly item: HTMLElement; readonly from: number } | undefined;

    const scrolls = (): boolean => element.scrollHeight > element.clientHeight;
    const note = (): void => {
      if (!keeps) return;
      const top = element.getBoundingClientRect().top;
      const item = context.items().find(one => one.element.getBoundingClientRect().bottom > top)?.element;
      held = item === undefined ? undefined : { item, from: item.getBoundingClientRect().top - top };
    };
    const bring = (part: HTMLElement, place: Place, now: boolean): void => {
      const behavior: ScrollBehavior = now || context.lessMotion() ? 'instant' : 'smooth';
      if (!scrolls()) {
        part.scrollIntoView?.({ block: place, behavior });
        return;
      }
      const box = element.getBoundingClientRect();
      const at = part.getBoundingClientRect();
      const room = box.height - at.height;
      const wanted = place === 'start' ? 0 : place === 'center' ? room / 2 : room;
      element.scrollTo?.({ top: element.scrollTop + at.top - box.top - wanted, behavior });
    };

    element.addEventListener('scroll', note, { passive: true });
    return {
      itemsChanged() {
        if (!keeps || held === undefined || !held.item.isConnected) return;
        element.scrollTop += held.item.getBoundingClientRect().top - element.getBoundingClientRect().top - held.from;
      },
      update(reads) {
        keeps = truth(reads['keeps']);
        const key = text(reads['key']);
        const to = text(reads['to']);
        const wanted = key !== '' ? `key:${key}` : to;
        const place = PLACES.find(one => one === text(reads['place'])) ?? 'start';
        if (wanted === '' || wanted === last) {
          last = wanted;
          note();
          return;
        }
        const first = !started;
        // Looked for once the page is in place: the part may be drawn after the box, and has no size before that.
        const go = (): void => {
          const part = key !== '' ? context.items().find(one => one.key === key)?.element : partAt(element, to);
          if (part === undefined || part === null) return;
          last = wanted;
          started = true;
          bring(part, place, first);
          note();
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go);
        else go();
      },
      detach() {
        element.removeEventListener('scroll', note);
      },
    };
  },
};
