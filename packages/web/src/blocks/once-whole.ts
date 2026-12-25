/**
 * Runs `ask` once the page being put together now is whole. A block that asks for a computed style as it goes on the page has
 * the browser style everything so far, and the next block has it start again (issue 375). Nothing is painted in between.
 */
export function onceWhole(block: Element, ask: () => void): void {
  queueMicrotask(() => {
    if (block.isConnected) ask();
  });
}
