import { partAt, text, type Behaviour } from './behaviour.ts';

/** How much of what is in view one press moves past, so a little of it stays to hold the eye. */
const STEP = 0.8;

/** The element that scrolls: the part itself, or the first one in it that holds more than it shows. */
function scrollerIn(part: HTMLElement): HTMLElement | undefined {
  const over = (one: Element): boolean => one.scrollWidth > one.clientWidth + 1 || one.scrollHeight > one.clientHeight + 1;
  return over(part) ? part : [...part.querySelectorAll<HTMLElement>('*')].find(one => over(one) && /auto|scroll/.test(`${getComputedStyle(one).overflowX} ${getComputedStyle(one).overflowY}`));
}

/**
 * `scroll-step`: a press on the button scrolls a box toward its start or end by most of what it shows, such as the arrows
 * beside a row of tabs that scrolls sideways. The button is hidden while the box holds no more than it shows. A person who
 * asked for less motion is taken there at once.
 */
export const behaviour: Behaviour = {
  name: 'scroll-step',
  attach(context) {
    const { element } = context;
    let boxId: unknown;
    let toward = 'end';
    let watched: HTMLElement | undefined;
    const look = (): void => {
      const none = watched === undefined || scrollerIn(watched) === undefined;
      if (element.hidden !== none) element.hidden = none;
    };
    const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(look);
    const go = (): void => {
      if (watched === undefined || context.control().hasAttribute('data-ir-disabled')) return;
      const box = scrollerIn(watched);
      if (box === undefined) return;
      const sideways = box.scrollWidth > box.clientWidth + 1;
      const way = (toward === 'start' ? -1 : 1) * (sideways && context.rightToLeft() ? -1 : 1);
      const behavior: ScrollBehavior = context.lessMotion() ? 'instant' : 'smooth';
      box.scrollBy(sideways ? { left: way * box.clientWidth * STEP, behavior } : { top: way * box.clientHeight * STEP, behavior });
    };
    element.addEventListener('click', go);
    return {
      update(reads) {
        boxId = reads['box'];
        toward = text(reads['toward']) || 'end';
        const find = (): void => {
          const part = partAt(element, boxId) ?? undefined;
          if (part !== watched) {
            sized?.disconnect();
            watched = part;
            if (part !== undefined) for (const one of [part, ...part.children]) sized?.observe(one);
          }
          look();
        };
        // Once the box has been drawn.
        queueMicrotask(find);
      },
      detach() {
        sized?.disconnect();
        element.removeEventListener('click', go);
        element.hidden = false;
      },
    };
  },
};
