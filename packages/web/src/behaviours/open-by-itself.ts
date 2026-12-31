import { deepFocus } from '../quiet-focus.ts';
import { text, truth, type Behaviour } from './behaviour.ts';

/**
 * `open-by-itself` (0177): an overlay that asks to be opened when a time has passed, the page has been scrolled a way, or the
 * mouse leaves the page at its top. It raises `due`, and the composition opens the overlay with `{ "open": "<its handle>" }`.
 *
 * It asks once for one reader, then not again for `days`, on any page of the site. `name` is what it is remembered by, such as its
 * title, so a new offer is a new one. With no name, every such window without one counts as the same. It waits while a person types in a field, while anything else is
 * open over the page and while the page is in the background. It never opens anything itself.
 */

const WAITS: Readonly<Record<string, readonly [setting: string, fallback: number]>> = { short: ['popup-wait-short', 15_000], long: ['popup-wait-long', 60_000] };
const DEPTHS: Readonly<Record<string, number>> = { quarter: 0.25, half: 0.5, most: 0.75 };
/** How soon it looks again when the moment is wrong. */
const AGAIN = 1000;
const DAY = 86_400_000;

/** Fields a person writes in, where a window that takes focus would swallow the next keys. */
const WRITING = 'textarea, select, [contenteditable]:not([contenteditable=false]), input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=range], [type=file])';

/** Shown in this page's life, for a reader whose browser keeps nothing. */
const shownNow = new Set<string>();

export const behaviour: Behaviour = {
  name: 'open-by-itself',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    const view = doc.defaultView;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let again: ReturnType<typeof setTimeout> | undefined;
    let watched = '';
    let done = false;
    let key = '';
    let keep = 30 * DAY;
    const stop = (): void => {
      clearTimeout(timer);
      clearTimeout(again);
      view?.removeEventListener('scroll', onScroll);
      doc.removeEventListener('mouseout', onLeave);
    };
    const seen = (): boolean => {
      if (shownNow.has(key)) return true;
      try {
        const at = Number(view?.localStorage.getItem(key));
        return at > 0 && Date.now() - at < keep;
      } catch {
        return false;
      }
    };
    const busy = (): boolean => {
      if (doc.visibilityState === 'hidden' || deepFocus(doc)?.matches(WRITING) === true) return true;
      if (doc.querySelector('dialog[open]') !== null) return true;
      try {
        return doc.querySelector('[popover]:popover-open') !== null;
      } catch {
        return false;
      }
    };
    const ask = (): void => {
      clearTimeout(again);
      if (done || !element.isConnected) return stop();
      if (seen()) return void (done = true, stop());
      if (busy()) {
        again = setTimeout(ask, AGAIN);
        return;
      }
      done = true;
      stop();
      shownNow.add(key);
      try {
        view?.localStorage.setItem(key, String(Date.now()));
      } catch {
        // A browser that keeps nothing: it is shown once for this page.
      }
      context.raise('due', {});
    };
    let depth = 1;
    let soon = false;
    function onScroll(): void {
      if (soon || view === null) return;
      const room = doc.documentElement.scrollHeight - view.innerHeight;
      if (room > 0 && view.scrollY / room >= depth) {
        soon = true;
        ask();
      }
    }
    function onLeave(event: MouseEvent): void {
      // Off the top of the page, towards the tabs and the address: never a move inside the page.
      if (event.relatedTarget === null && event.clientY <= 0) ask();
    }
    return {
      update(reads) {
        const days = typeof reads['days'] === 'number' && reads['days'] >= 1 ? reads['days'] : 30;
        keep = days * DAY;
        // By its name, never by the page's address: one offer on every page of a site is one offer.
        key = `ir-shown:${text(reads['name']) || element.id || 'window'}`;
        const after = text(reads['after']);
        const scrolled = text(reads['scrolled']);
        const leaving = truth(reads['leaving']);
        const wanted = `${after}|${scrolled}|${leaving}`;
        if (wanted === watched || done) return;
        watched = wanted;
        stop();
        if (seen()) return;
        const wait = WAITS[after];
        if (wait !== undefined) timer = setTimeout(ask, context.time(wait[0], wait[1]));
        const far = DEPTHS[scrolled];
        if (far !== undefined) {
          depth = far;
          view?.addEventListener('scroll', onScroll, { passive: true });
        }
        if (leaving) doc.addEventListener('mouseout', onLeave);
      },
      detach: stop,
    };
  },
};
