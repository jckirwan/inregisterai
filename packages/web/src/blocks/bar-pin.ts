/**
 * `pinpast` on a bar (0243): it stands where it is written, and once the page scrolls past that place it is held to its edge
 * of the screen, past whatever holds it. While it is held, an empty box of its height keeps its place, so nothing jumps.
 * Loaded when a bar first asks for it, so a page without one never takes it.
 */
import { inline } from './inline.ts';

export interface Pin {
  /** Set again what the bar's own drawing may have written over, and look at where the page stands. */
  refresh(edge: 'top' | 'bottom'): void;
  stop(): void;
}

export function pinPast(bar: HTMLElement, told: (pinned: boolean) => void): Pin {
  const doc = bar.ownerDocument;
  const view = doc.defaultView as Window;
  let room: HTMLElement | undefined;
  let edge: 'top' | 'bottom' = 'top';

  /** How far in from the box that keeps its place the bar stood: a row or an aligned stack gives an empty box neither its width nor its side. */
  let shift = 0;
  const hold = (box: HTMLElement): void => {
    const place = bar.getBoundingClientRect();
    box.style.blockSize = `${place.height}px`;
    box.style.inlineSize = `${place.width}px`;
    box.style.maxInlineSize = '100%';
    bar.before(box);
    // With the bar out of the flow, the empty box stands where the flow puts one thing of the bar's width.
    inline(bar, { position: 'absolute', width: `${place.width}px` });
    shift = place.left - box.getBoundingClientRect().left;
  };

  const style = (): void => {
    if (room === undefined) {
      // Where it was written: it moves with what holds it, which a sticky bar would not.
      inline(bar, { position: 'relative', top: 'auto', bottom: 'auto', left: '', width: '' });
      return;
    }
    const want = room.getBoundingClientRect().left + shift;
    inline(bar, { position: 'fixed', top: edge === 'top' ? '0' : 'auto', bottom: edge === 'bottom' ? '0' : 'auto', left: `${want}px` });
    // Its own margins, such as those of `at`, would push it on from there.
    const off = bar.getBoundingClientRect().left - want;
    if (Math.abs(off) > 0.5) inline(bar, { left: `${want - off}px` });
  };

  const look = (): void => {
    const place = (room ?? bar).getBoundingClientRect();
    // Nothing is held for a bar that is not shown.
    const past = bar.isConnected && place.width > 0 && (edge === 'top' ? place.top < 0 : place.bottom > view.innerHeight);
    if (past && room === undefined) {
      const made = doc.createElement('div');
      made.setAttribute('aria-hidden', 'true');
      made.setAttribute('data-ir-pin-room', '');
      made.style.flex = 'none';
      // In the flow together for one measure, before the bar leaves it.
      hold(made);
      room = made;
      style();
      told(true);
    } else if (!past && room !== undefined) {
      room.remove();
      room = undefined;
      style();
      told(false);
    } else if (room !== undefined) style();
  };

  /** A screen of another size gives the bar another size, so its place is taken again from where it was written. */
  const resized = (): void => {
    const held = room;
    if (held !== undefined) {
      held.remove();
      room = undefined;
      style();
      hold(held);
      room = held;
    }
    look();
  };

  // Caught on the way down, so a box that scrolls round the bar is heard too.
  view.addEventListener('scroll', look, { passive: true, capture: true });
  view.addEventListener('resize', resized, { passive: true });
  return {
    refresh(next) {
      edge = next;
      style();
      look();
    },
    stop() {
      view.removeEventListener('scroll', look, { capture: true });
      view.removeEventListener('resize', resized);
      room?.remove();
      room = undefined;
      inline(bar, { position: '', top: '', bottom: '', left: '', width: '' });
    },
  };
}
