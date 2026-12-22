import type { Behaviour } from './behaviour.ts';

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);

/**
 * `hold-place`: once a person has used the atom, such as a page link, it stays where it is in the window while what is above
 * it changes height. The page is scrolled by the difference, and where there is nothing left to scroll, the room that was
 * lost is kept above the atom. It lets go as soon as the person scrolls, or uses something else.
 */
export const behaviour: Behaviour = {
  name: 'hold-place',
  attach(context) {
    let wanted: number | undefined;
    let room = 0;
    let watch: MutationObserver | undefined;
    let size: ResizeObserver | undefined;

    const place = (): void => {
      const control = context.control();
      if (wanted === undefined || !control.isConnected) return;
      const off = (): number => control.getBoundingClientRect().top - (wanted as number);
      const moved = off();
      if (Math.abs(moved) < 1) return;
      const next = Math.max(0, room - moved);
      if (next !== room) {
        room = next;
        // Above the atom's own margin and any a block round it sets: without the room the atom would move.
        if (room === 0) control.style.removeProperty('margin-block-start');
        else control.style.setProperty('margin-block-start', `${room}px`, 'important');
      }
      const left = off();
      if (Math.abs(left) >= 1) window.scrollBy({ top: left, behavior: 'instant' });
    };

    /** Its own room, written to the atom, is not news. Heard again, a place it cannot reach would be asked for without end. */
    const heard = (records: readonly MutationRecord[]): void => {
      if (records.some(one => one.target !== context.control() || one.attributeName !== 'style')) place();
    };

    const letGo = (): void => {
      wanted = undefined;
      watch?.disconnect();
      size?.disconnect();
    };

    const hold = (): void => {
      if (typeof MutationObserver !== 'function' || typeof ResizeObserver !== 'function') return;
      wanted = context.control().getBoundingClientRect().top;
      // Both are told before the next paint, so the atom is never seen to move.
      watch ??= new MutationObserver(heard);
      size ??= new ResizeObserver(place);
      watch.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      size.observe(document.body);
    };

    const used = (event: Event): void => {
      const inside = event.composedPath().includes(context.element);
      if (event.type === 'keydown' && SCROLL_KEYS.has((event as KeyboardEvent).key)) letGo();
      else if (inside) {
        if (event.type === 'pointerdown' || (event as KeyboardEvent).key === 'Enter' || (event as KeyboardEvent).key === ' ') hold();
      } else if (event.type === 'pointerdown' || (event as KeyboardEvent).key === 'Enter') letGo();
    };

    const own = context.element.ownerDocument;
    own.addEventListener('pointerdown', used, true);
    own.addEventListener('keydown', used, true);
    own.addEventListener('wheel', letGo, { capture: true, passive: true });
    own.addEventListener('touchmove', letGo, { capture: true, passive: true });

    return {
      update: place,
      detach() {
        letGo();
        own.removeEventListener('pointerdown', used, true);
        own.removeEventListener('keydown', used, true);
        own.removeEventListener('wheel', letGo, true);
        own.removeEventListener('touchmove', letGo, true);
      },
    };
  },
};
