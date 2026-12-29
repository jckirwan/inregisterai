import { rootOf } from '../blocks/root.ts';
import { setAttr, type Behaviour } from './behaviour.ts';

/** How far down the window a part must have come to be the one being read, as a share of its height. */
const LINE = 0.3;

/**
 * `mark-in-view`: in a list of links to parts of the same page, the link to the part being read says so, with `aria-current` set to
 * `location`, and no other does. That is the last part whose start has passed a line near the top of the window, or the first when
 * none has. It moves neither the page nor focus, and says nothing aloud as the page scrolls.
 *
 * It owns `aria-current` on those links, as `mark-current` does on its items (0055), so a link does not mark itself.
 */
export const behaviour: Behaviour = {
  name: 'mark-in-view',
  attach(context) {
    let links: { readonly link: HTMLElement; readonly host: Element; readonly part: Element }[] = [];
    let watch: IntersectionObserver | undefined;
    const { element } = context;
    const mark = (): void => {
      const line = (element.ownerDocument.defaultView?.innerHeight ?? 0) * LINE;
      const passed = links.filter(one => one.part.getBoundingClientRect().top <= line);
      const now = passed.at(-1) ?? links[0];
      for (const one of links) setAttr(one.link, 'aria-current', one === now ? 'location' : undefined);
    };
    const clear = (): void => {
      watch?.disconnect();
      for (const { link, host } of links) {
        setAttr(link, 'aria-current', undefined);
        setAttr(host, 'data-ir-current-by', undefined);
      }
      links = [];
    };
    const find = (): void => {
      const root = rootOf(element);
      const found = [...element.querySelectorAll<HTMLElement>('a[href^="#"]')].flatMap(link => {
        const part = root.getElementById(decodeURIComponent(link.getAttribute('href')?.slice(1) ?? ''));
        return part === null ? [] : [{ link, host: link.closest('ir-link') ?? link, part }];
      });
      if (found.length === links.length && found.every((one, index) => one.link === links[index]?.link && one.part === links[index]?.part)) return;
      clear();
      links = found;
      for (const { host } of links) setAttr(host, 'data-ir-current-by', 'mark-in-view');
      if (typeof IntersectionObserver === 'undefined') return;
      // It is told as each part's start crosses the line, not on each step of a scroll.
      watch = new IntersectionObserver(mark, { rootMargin: `0px 0px -${(1 - LINE) * 100}% 0px`, threshold: [0, 1] });
      for (const { part } of links) watch.observe(part);
    };
    // The parts may be drawn after the list, as on a long page drawn in steps, so it looks once the page is in place.
    const soon = (): void => queueMicrotask(find);
    return { itemsChanged: soon, update: soon, detach: clear };
  },
};
