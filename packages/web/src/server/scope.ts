/**
 * A browser-like document for drawing pages on a server, so the same blocks and the same drawer make the page's HTML
 * before any script runs in the browser.
 *
 * Blocks read `document`, `HTMLElement` and the rest from the global scope, so the document has to be there while a block is
 * defined and while a page is drawn. It is there only for that time: `enterServerDom` puts it on `globalThis`, `leaveServerDom`
 * puts back exactly what was there before (a name that was missing is removed again). Calls nest, and the first one in is the
 * one that installs and the last one out the one that restores, so a drawing started inside another leaves things as it found them.
 */
const NAMES = [
  'window',
  'document',
  'navigator',
  'customElements',
  'HTMLElement',
  'HTMLInputElement',
  'HTMLSelectElement',
  'HTMLTextAreaElement',
  'Element',
  'Node',
  'Comment',
  'Event',
  'CustomEvent',
  'getComputedStyle',
  'matchMedia',
  'requestAnimationFrame',
  'ResizeObserver',
] as const;

/** What the server document is, as far as this file needs to know. Kept apart from happy-dom so a browser build never reads it. */
export type ServerWindow = object;

let serverWindow: ServerWindow | undefined;
let depth = 0;
let saved: Array<readonly [string, PropertyDescriptor | undefined]> = [];

/**
 * Gives the server document, made by `scope-open.ts` or `dom.ts`. Making a document touches nothing global. In a browser none
 * is given, and drawing a page uses the browser's own.
 */
export function provideServerWindow(window: ServerWindow): void {
  serverWindow ??= window;
}

/** Puts the server document on `globalThis`, remembering what each name was. */
export function enterServerDom(): void {
  if (serverWindow === undefined) return;
  if (depth === 0) {
    const window = serverWindow;
    saved = NAMES.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
    for (const name of NAMES) {
      // A name the server already has, such as `Event` in Node, is replaced for the time: blocks must use the document's own.
      Object.defineProperty(globalThis, name, { value: name === 'window' ? window : Reflect.get(window, name), writable: true, configurable: true, enumerable: false });
    }
  }
  depth += 1;
}

/** Puts back what `enterServerDom` replaced, once the outermost caller is done. */
export function leaveServerDom(): void {
  if (serverWindow === undefined) return;
  depth -= 1;
  if (depth > 0) return;
  depth = 0;
  for (const [name, descriptor] of saved) {
    if (descriptor === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, descriptor);
  }
  saved = [];
}

/** Runs a synchronous job with the server document in place, and leaves `globalThis` as it was, even if the job throws. */
export function withServerDom<T>(job: () => T): T {
  enterServerDom();
  try {
    return job();
  } finally {
    leaveServerDom();
  }
}
