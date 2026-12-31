import { tabbable } from '../behaviours/behaviour.ts';

/**
 * Keeps a box that scrolls in the Tab order only while it needs to be there: while what it holds overflows it and nothing in it
 * can be reached with the keyboard. Looks again as the box or what it holds changes. Returns the way to stop. Only a box asked
 * for this is watched.
 */
export function stopWhenNeeded(box: HTMLElement, off: () => boolean = () => false): () => void {
  const look = (): void => {
    const over = box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1;
    if (!off() && over && tabbable(box).every(one => one === box)) {
      if (box.getAttribute('tabindex') !== '0') box.setAttribute('tabindex', '0');
    } else if (box.hasAttribute('tabindex')) box.removeAttribute('tabindex');
  };
  const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(look);
  sized?.observe(box);
  for (const child of box.children) sized?.observe(child);
  const changed = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(look);
  // The box's own tabindex is this function's to write, so only what is inside it is watched.
  changed?.observe(box, { childList: true, subtree: true });
  look();
  return () => {
    sized?.disconnect();
    changed?.disconnect();
  };
}
