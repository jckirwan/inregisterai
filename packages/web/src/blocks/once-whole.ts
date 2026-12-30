/**
 * Runs `ask` once the page being put together now is whole. A block that asks for a computed style as it goes on the page has
 * the browser style everything so far, and the next block has it start again (issue 375). Nothing is painted in between.
 */
export function onceWhole(block: Element, ask: () => void): void {
  queueMicrotask(() => {
    if (block.isConnected) ask();
  });
}

/**
 * Runs `ask` once the browser has laid the page out for its next frame, still before that frame is painted. For what a page a
 * server drew can wait for: asked in the turn that draws the page, it would have the browser style and lay out all of it at once,
 * and then again (issue 445). Where there are no frames, once the page is whole.
 */
export function onceLaidOut(block: Element, ask: () => void): void {
  if (typeof requestAnimationFrame !== 'function') onceWhole(block, ask);
  else requestAnimationFrame(() => void (block.isConnected && ask()));
}
