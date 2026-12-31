import { truth, type Behaviour } from './behaviour.ts';

/**
 * `watch-in-view`: tells the page when the atom comes into view, as `enter`, and goes out of it, as `leave`, such as the end of a list or
 * the mark before the unread messages (0208). With `pinned`, it also tells when a part that holds to an edge is held there, as
 * `pin`. It draws nothing and moves nothing. When `again` changes it looks afresh, so an end still in view is told again.
 */
export const behaviour: Behaviour = {
  name: 'watch-in-view',
  attach(context) {
    const { element } = context;
    const view = element.ownerDocument.defaultView;
    let watch: IntersectionObserver | undefined;
    let shown = false;
    let again: unknown;
    let started = false;
    let held = false;
    let listening = false;
    let asked: number | undefined;

    const start = (): void => {
      watch?.disconnect();
      shown = false;
      if (typeof IntersectionObserver === 'undefined') return;
      watch = new IntersectionObserver(entries => {
        const now = entries.at(-1)?.isIntersecting === true;
        if (now === shown) return;
        shown = now;
        context.raise(shown ? 'enter' : 'leave', {});
      });
      watch.observe(element);
    };
    /** A part is held when it is at the edge it holds to. One fixed there is always held. */
    const pinned = (): boolean => {
      const style = getComputedStyle(element);
      if (style.position === 'fixed') return true;
      if (style.position !== 'sticky') return false;
      const box = element.getBoundingClientRect();
      const top = Number.parseFloat(style.top);
      const bottom = Number.parseFloat(style.bottom);
      return (!Number.isNaN(top) && box.top <= top + 1) || (!Number.isNaN(bottom) && (view?.innerHeight ?? 0) - box.bottom <= bottom + 1);
    };
    const look = (): void => {
      asked = undefined;
      const now = pinned();
      if (now === held) return;
      held = now;
      context.raise('pin', { pinned: held });
    };
    const soon = (): void => {
      if (typeof requestAnimationFrame !== 'function') look();
      else asked ??= requestAnimationFrame(look);
    };
    const listen = (on: boolean): void => {
      if (on === listening) return;
      listening = on;
      if (on) view?.addEventListener('scroll', soon, { passive: true, capture: true });
      else view?.removeEventListener('scroll', soon, { capture: true });
    };
    return {
      update(reads) {
        if (!started || reads['again'] !== again) {
          started = true;
          again = reads['again'];
          start();
        }
        listen(truth(reads['pinned']));
        if (listening) soon();
      },
      detach() {
        watch?.disconnect();
        listen(false);
        if (asked !== undefined) cancelAnimationFrame(asked);
      },
    };
  },
};
