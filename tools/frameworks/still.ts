/**
 * Resolves once the page is still: its fonts have loaded, and for three turns of two frames in a row nothing in the
 * document, or in any shadow root of a part, has changed. The blocks finish drawing over the next turns (icons, measured
 * sizes, a ResizeObserver that sets a class), and each of those changes the DOM. So the page is measured when that work is
 * done, however long a busy machine takes, and never after a set time.
 */
export async function whenStill(): Promise<void> {
  await document.fonts.ready;
  let changed = false;
  const observer = new MutationObserver(() => {
    changed = true;
  });
  const options: MutationObserverInit = { subtree: true, childList: true, attributes: true, characterData: true };
  const watched = new Set<Node>();
  const watchAll = (): void => {
    for (const root of [document, ...[...document.querySelectorAll('*')].flatMap(element => (element.shadowRoot === null ? [] : [element.shadowRoot]))]) {
      if (watched.has(root)) continue;
      watched.add(root);
      observer.observe(root, options);
    }
  };
  const frame = (): Promise<void> => new Promise(resolve => requestAnimationFrame(() => resolve()));
  try {
    for (let still = 0; still < 3; ) {
      watchAll();
      changed = false;
      await frame();
      await frame();
      still = changed ? 0 : still + 1;
    }
  } finally {
    observer.disconnect();
  }
}
