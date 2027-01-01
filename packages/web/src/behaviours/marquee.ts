import { partAt, truth, type Behaviour } from './behaviour.ts';

/** How long one item takes to pass when the brand does not say (`--notice-time`), in milliseconds. */
const TIME = 6000;

/** The share of the brand's time each item takes, by pace. */
const PACES: Readonly<Record<string, number>> = { slow: 1, steady: 0.5, quick: 0.25 };

const EDGES = 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)';

/**
 * `marquee`: the atom's items go by in one line, round and round, while `playing` is true. Still, they wrap as they are, so
 * everything can be read. It waits under the pointer, and stops while focus is inside, so the focused item is where it was. A
 * person who asked for less motion gets none, and `play` is hidden. Only `translate` moves, and no item is copied or moved in the
 * page: each one jumps to the far end once it has gone out.
 */
export const behaviour: Behaviour = {
  name: 'marquee',
  attach(context) {
    const { element } = context;
    let playing = false;
    let fade = false;
    let pace = 'steady';
    let play: HTMLElement | null = null;
    let pointed = false;
    let focused = false;
    let running: Animation[] = [];
    let sized: ResizeObserver | undefined;
    let width = 0;
    const still = (): void => {
      for (const one of running) one.cancel();
      running = [];
      for (const item of context.items()) item.element.style.flexShrink = '';
      sized?.disconnect();
      sized = undefined;
      element.style.removeProperty('flex-wrap');
      element.style.removeProperty('overflow');
      element.style.maskImage = '';
    };
    const start = (): void => {
      still();
      if (!playing || play === null || focused || context.lessMotion()) return;
      const items = context.items().map(item => item.element);
      if (items.length === 0 || typeof items[0]?.animate !== 'function') return;
      // The row's own classes are important, so these are too.
      element.style.setProperty('flex-wrap', 'nowrap', 'important');
      element.style.setProperty('overflow', 'clip', 'important');
      element.style.maskImage = fade ? EDGES : '';
      // Each keeps its own width in the one line, such as a card with a width of its own, and the row clips what passes.
      for (const item of items) item.style.setProperty('flex-shrink', '0', 'important');
      const back = context.rightToLeft();
      const boxes = items.map(item => item.getBoundingClientRect());
      const edge = (box: DOMRect): number => (back ? -box.right : box.left);
      const first = edge(boxes[0] as DOMRect);
      const gap = boxes.length > 1 ? Math.max(0, edge(boxes[1] as DOMRect) - first - (boxes[0] as DOMRect).width) : 0;
      const end = boxes[boxes.length - 1] as DOMRect;
      const all = edge(end) - first + end.width + gap;
      if (all <= 0) return;
      const duration = items.length * context.time('notice-time', TIME) * (PACES[pace] ?? 0.5);
      const sign = back ? -1 : 1;
      running = items.map((item, index) => {
        const box = boxes[index] as DOMRect;
        const out = edge(box) - first + box.width;
        const at = Math.min(1, out / all);
        const to = (distance: number): string => `${sign * distance}px 0`;
        return item.animate([{ translate: to(0), offset: 0 }, { translate: to(-out), offset: at }, { translate: to(all - out), offset: at }, { translate: to(0), offset: 1 }], { duration, iterations: Infinity });
      });
      if (pointed) for (const one of running) one.pause();
      width = element.clientWidth;
      if (typeof ResizeObserver !== 'undefined') {
        sized = new ResizeObserver(() => {
          if (element.clientWidth !== width) start();
        });
        sized.observe(element);
      }
    };
    const onEnter = (): void => {
      pointed = true;
      for (const one of running) one.pause();
    };
    const onLeave = (): void => {
      pointed = false;
      for (const one of running) one.play();
    };
    const onFocusIn = (event: Event): void => {
      if (focused) return;
      focused = true;
      still();
      (event.target as Element).scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    };
    const onFocusOut = (event: FocusEvent): void => {
      if (event.relatedTarget instanceof Node && element.contains(event.relatedTarget)) return;
      focused = false;
      start();
    };
    element.addEventListener('pointerenter', onEnter);
    element.addEventListener('pointerleave', onLeave);
    element.addEventListener('focusin', onFocusIn);
    element.addEventListener('focusout', onFocusOut);
    return {
      itemsChanged() {
        start();
      },
      update(reads) {
        playing = truth(reads['playing']);
        fade = truth(reads['fade']);
        pace = typeof reads['pace'] === 'string' ? reads['pace'] : 'steady';
        play = partAt(element, reads['play']);
        if (play !== null) play.hidden = context.lessMotion();
        start();
      },
      detach() {
        still();
        element.removeEventListener('pointerenter', onEnter);
        element.removeEventListener('pointerleave', onLeave);
        element.removeEventListener('focusin', onFocusIn);
        element.removeEventListener('focusout', onFocusOut);
      },
    };
  },
};
