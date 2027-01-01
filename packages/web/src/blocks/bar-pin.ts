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

  const style = (): void => {
    if (room === undefined) {
      // Where it was written: it moves with what holds it, which a sticky bar would not.
      inline(bar, { position: 'relative', 'inset-block-start': 'auto', 'inset-block-end': 'auto', 'inset-inline-start': '', width: '', 'margin-block': '' });
      return;
    }
    const box = room.getBoundingClientRect();
    const rtl = getComputedStyle(bar).direction === 'rtl';
    inline(bar, {
      position: 'fixed',
      'inset-block-start': edge === 'top' ? '0' : 'auto',
      'inset-block-end': edge === 'bottom' ? '0' : 'auto',
      'inset-inline-start': `${rtl ? doc.documentElement.clientWidth - box.right : box.left}px`,
      width: `${box.width}px`,
      'margin-block': '0',
    });
  };

  const look = (): void => {
    const place = (room ?? bar).getBoundingClientRect();
    // Nothing is held for a bar that is not shown.
    const past = bar.isConnected && place.width > 0 && (edge === 'top' ? place.top < 0 : place.bottom > view.innerHeight);
    if (past && room === undefined) {
      room = doc.createElement('div');
      room.setAttribute('aria-hidden', 'true');
      room.setAttribute('data-ir-pin-room', '');
      room.style.flex = 'none';
      room.style.blockSize = `${place.height}px`;
      bar.before(room);
      style();
      told(true);
    } else if (!past && room !== undefined) {
      room.remove();
      room = undefined;
      style();
      told(false);
    } else if (room !== undefined) style();
  };

  // Caught on the way down, so a box that scrolls round the bar is heard too.
  view.addEventListener('scroll', look, { passive: true, capture: true });
  view.addEventListener('resize', look, { passive: true });
  return {
    refresh(next) {
      edge = next;
      style();
      look();
    },
    stop() {
      view.removeEventListener('scroll', look, { capture: true });
      view.removeEventListener('resize', look);
      room?.remove();
      room = undefined;
      inline(bar, { position: '', 'inset-block-start': '', 'inset-block-end': '', 'inset-inline-start': '', width: '', 'margin-block': '' });
    },
  };
}
