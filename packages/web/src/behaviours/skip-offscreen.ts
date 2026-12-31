import type { Behaviour } from './behaviour.ts';

/** One observer for every card that asks, since a long list has hundreds of them. */
let sizes: ResizeObserver | undefined;

function measured(entries: readonly ResizeObserverEntry[]): void {
  for (const entry of entries) {
    const height = entry.contentBoxSize[0]?.blockSize ?? 0;
    // A card in a part of the page that is not shown has no height yet. It is measured when it has one.
    if (height <= 0) continue;
    const card = entry.target as HTMLElement;
    card.style.setProperty('--ir-skip-height', `${height}px`);
    card.setAttribute('data-ir-skip', '');
    sizes?.unobserve(card);
  }
}

/** Draws an element once, then skips drawing it while it is off screen. Returns the way to stop. */
export function skipWhenDrawn(element: HTMLElement): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  sizes ??= new ResizeObserver(measured);
  sizes.observe(element);
  return () => {
    sizes?.unobserve(element);
    element.removeAttribute('data-ir-skip');
    element.style.removeProperty('--ir-skip-height');
  };
}

/**
 * `skip-offscreen`: the atom is not drawn while it is off screen (0083). It is drawn once first and its height read by a
 * `ResizeObserver`, so nothing is laid out an extra time; only then is it marked, and `styles.css` gives it
 * `content-visibility: auto` with that height kept, so the page's height does not move. The browser keeps the height it last
 * drew from then on. With no `ResizeObserver`, or before scripts run, every card is drawn.
 */
export const behaviour: Behaviour = {
  name: 'skip-offscreen',
  attach(context) {
    const { element } = context;
    let watching = false;
    return {
      update() {
        if (watching || typeof ResizeObserver === 'undefined') return;
        watching = true;
        sizes ??= new ResizeObserver(measured);
        sizes.observe(element);
      },
      detach() {
        sizes?.unobserve(element);
        watching = false;
        element.removeAttribute('data-ir-skip');
        element.style.removeProperty('--ir-skip-height');
      },
    };
  },
};
