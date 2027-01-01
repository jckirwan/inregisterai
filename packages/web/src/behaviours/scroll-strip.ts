import { partAt, truth, type Behaviour } from './behaviour.ts';

/** How far a pointer goes before a press is a drag, in CSS pixels. */
const DRAG = 5;

/** A press on one of these is a press on a control, never the start of a drag. */
const CONTROLS = 'button, a, input, select, textarea, [contenteditable]';

/**
 * `scroll-strip`: the atom scrolls its blocks sideways. A press on `previous` or `next` scrolls by most of a view, or by one block,
 * and each is hidden at its end. With `snap` it comes to rest at the start of a block. With `drag` a mouse may drag it, as a finger
 * already does, only where both buttons are named (WCAG 2.5.7). With `fade` a side fades while there is more that way.
 *
 * Where the atom holds one block, such as a row, the blocks in that one are the ones it moves between.
 *
 * With `box`, another part is what scrolls: the atom is not made a strip, and `previous`, `next`, `snap`, `drag` and `fade` work
 * that part. A row there that wraps, with nothing in it that scrolls, is laid in one line so there is something to scroll.
 */
export const behaviour: Behaviour = {
  name: 'scroll-strip',
  attach(context) {
    const { element } = context;
    let previous: HTMLElement | null = null;
    let next: HTMLElement | null = null;
    let by = 'view';
    let snap = false;
    let drag = false;
    let fade = false;
    let boxId: unknown;
    /** The part named by `box`, once drawn. */
    let watched: HTMLElement | undefined;
    /** What scrolls: the atom, or the element in the named box that holds more than it shows. */
    let strip: HTMLElement = element;
    const blocks = (): HTMLElement[] => {
      const items = context.items().map(item => item.element);
      const only = items.length === 1 ? items[0] : undefined;
      return only !== undefined && only.children.length > 1 ? ([...only.children] as HTMLElement[]) : items;
    };
    const lay = (): void => {
      if (boxId !== undefined) return;
      const items = context.items().map(item => item.element);
      const only = items.length === 1 ? items[0] : undefined;
      // A block's own classes are important, so what lays it as a strip is too.
      if (only !== undefined && only.children.length > 1) only.style.setProperty('flex-wrap', 'nowrap', 'important');
      // Each keeps its own width, or a row would squeeze them all into one view.
      if (only !== undefined && only.children.length > 1) for (const block of blocks()) block.style.setProperty('flex-shrink', '0', 'important');
      element.style.setProperty('overflow-x', 'auto', 'important');
      element.style.scrollSnapType = snap ? 'x mandatory' : '';
      for (const block of blocks()) block.style.scrollSnapAlign = snap ? 'start' : '';
    };
    /** The scroller of the named box: the part itself, or the first one in it that holds more than it shows. */
    const follow = (): void => {
      if (watched === undefined) return;
      const over = (one: Element): boolean => one.scrollWidth > one.clientWidth + 1;
      const found = over(watched) ? watched : ([...watched.querySelectorAll<HTMLElement>('*')].find(one => over(one) && /auto|scroll/.test(getComputedStyle(one).overflowX)) ?? watched);
      if (found === watched && !over(watched)) wrapped(watched);
      if (found !== strip) {
        hear(false);
        strip = found;
        hear(true);
      }
      strip.style.scrollSnapType = snap ? 'x mandatory' : '';
      for (const block of [...strip.children] as HTMLElement[]) block.style.scrollSnapAlign = snap ? 'start' : '';
    };
    /** The named row this behaviour laid in one line, to give back when it goes. */
    let laid: HTMLElement | undefined;
    const wrapped = (row: HTMLElement): void => {
      const style = getComputedStyle(row);
      if (style.flexWrap !== 'wrap' || !style.flexDirection.startsWith('row')) return;
      laid = row;
      row.style.setProperty('flex-wrap', 'nowrap', 'important');
      row.style.setProperty('overflow-x', 'auto', 'important');
      for (const block of [...row.children] as HTMLElement[]) block.style.setProperty('flex-shrink', '0', 'important');
    };
    const mark = (): void => {
      if (boxId !== undefined) follow();
      // Right to left counts down from nothing, so the distance gone is its size either way.
      const gone = Math.abs(strip.scrollLeft);
      const room = strip.scrollWidth - strip.clientWidth;
      const atStart = gone <= 1;
      const atEnd = gone >= room - 1;
      for (const [button, off, other] of [[previous, atStart, next], [next, atEnd, previous]] as const) {
        if (button === null || button.hidden === off) continue;
        // Focus is never left on a button that goes.
        if (off && button.contains(element.ownerDocument.activeElement)) {
          if (other !== null && !(atStart && atEnd)) {
            other.hidden = false;
            context.controlOf(other).focus();
          } else strip.focus();
        }
        button.hidden = off;
      }
      if (!fade || (atStart && atEnd)) strip.style.maskImage = '';
      else {
        const to = context.rightToLeft() ? 'to left' : 'to right';
        strip.style.maskImage = `linear-gradient(${to}, ${atStart ? 'black' : 'transparent, black 10%'}, ${atEnd ? 'black' : 'black 90%, transparent'})`;
      }
    };
    const step = (way: 1 | -1): void => {
      const back = context.rightToLeft();
      let amount = strip.clientWidth * 0.8;
      if (by === 'item') {
        const start = strip.getBoundingClientRect();
        const offsets = blocks().map(block => {
          const box = block.getBoundingClientRect();
          return back ? start.right - box.right : box.left - start.left;
        });
        const to = way > 0 ? offsets.find(offset => offset > 1) : offsets.reverse().find(offset => offset < -1);
        if (to !== undefined) amount = Math.abs(to);
      }
      strip.scrollBy?.({ left: way * (back ? -1 : 1) * amount, behavior: context.lessMotion() ? 'auto' : 'smooth' });
    };
    const onPrevious = (): void => step(-1);
    const onNext = (): void => step(1);
    let from: { x: number; left: number; dragged: boolean } | undefined;
    const onMove = (event: PointerEvent): void => {
      if (from === undefined) return;
      const across = event.clientX - from.x;
      if (!from.dragged) {
        if (Math.abs(across) <= DRAG) return;
        from.dragged = true;
        strip.style.scrollSnapType = '';
        strip.setPointerCapture?.(event.pointerId);
      }
      strip.scrollLeft = from.left - across;
    };
    const swallow = (event: Event): void => {
      event.stopPropagation();
      event.preventDefault();
    };
    const onUp = (): void => {
      strip.removeEventListener('pointermove', onMove);
      if (from?.dragged === true) {
        const pressed = strip;
        // The press that ends a drag is not a press on what is under it.
        pressed.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => pressed.removeEventListener('click', swallow, { capture: true }), 0);
        strip.style.scrollSnapType = snap ? 'x mandatory' : '';
      }
      from = undefined;
    };
    const onDown = (event: PointerEvent): void => {
      if (!drag || previous === null || next === null || event.button !== 0 || event.pointerType !== 'mouse') return;
      if (event.target instanceof Element && event.target.closest(CONTROLS) !== null) return;
      event.preventDefault();
      from = { x: event.clientX, left: strip.scrollLeft, dragged: false };
      strip.addEventListener('pointermove', onMove);
    };
    /** What scrolls is heard, and a mouse dragging on it. */
    function hear(on: boolean): void {
      const how = on ? 'addEventListener' : 'removeEventListener';
      strip[how]('scroll', mark, { passive: true } as AddEventListenerOptions);
      strip[how]('pointerdown', onDown as EventListener);
      strip[how]('pointerup', onUp);
      strip[how]('pointercancel', onUp);
      if (!on) strip.removeEventListener('pointermove', onMove);
    }
    hear(true);
    const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(mark);
    sized?.observe(element);
    const find = (): void => {
      const part = partAt(element, boxId) ?? undefined;
      if (part !== watched) {
        watched = part;
        if (part !== undefined) for (const one of [part, ...part.children]) sized?.observe(one);
      }
      mark();
    };
    return {
      itemsChanged() {
        lay();
        mark();
      },
      update(reads) {
        boxId = reads['box'];
        by = reads['by'] === 'item' ? 'item' : 'view';
        snap = truth(reads['snap']);
        drag = truth(reads['drag']);
        fade = truth(reads['fade']);
        const found = [partAt(element, reads['previous']), partAt(element, reads['next'])] as const;
        if (found[0] !== previous) {
          previous?.removeEventListener('press', onPrevious);
          found[0]?.addEventListener('press', onPrevious);
        }
        if (found[1] !== next) {
          next?.removeEventListener('press', onNext);
          found[1]?.addEventListener('press', onNext);
        }
        [previous, next] = found;
        lay();
        if (boxId === undefined) mark();
        // Once the box has been drawn.
        else queueMicrotask(find);
      },
      detach() {
        sized?.disconnect();
        previous?.removeEventListener('press', onPrevious);
        next?.removeEventListener('press', onNext);
        hear(false);
        strip.style.maskImage = '';
        strip.style.scrollSnapType = '';
        if (laid !== undefined) {
          laid.style.removeProperty('flex-wrap');
          laid.style.removeProperty('overflow-x');
          for (const block of [...laid.children] as HTMLElement[]) block.style.removeProperty('flex-shrink');
        }
      },
    };
  },
};
