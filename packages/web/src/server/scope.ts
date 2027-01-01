/**
 * A browser-like document for drawing pages on a server, so the same blocks and the same drawer make the page's HTML
 * before any script runs in the browser.
 *
 * Blocks read `document`, `HTMLElement` and the rest from the global scope, so the document has to be there while a block is
 * defined and while a page is drawn. It is there only for that time: `enterServerDom` puts it on `globalThis`, `leaveServerDom`
 * puts back exactly what was there before (a name that was missing is removed again). Calls nest, and the first one in is the
 * one that installs and the last one out the one that restores, so a drawing started inside another leaves things as it found them.
 */
import '../blocks/plot-looks-now.ts';
import '../blocks/windowed-load-now.ts';
import '../code-colour-load-now.ts';
import { toText } from './to-text.ts';

const NAMES = [
  'window',
  'document',
  'navigator',
  'customElements',
  'HTMLElement',
  'HTMLInputElement',
  'HTMLButtonElement',
  'HTMLSelectElement',
  'HTMLTextAreaElement',
  'Element',
  'Node',
  'Comment',
  'Event',
  'CustomEvent',
  'CSS',
  'getComputedStyle',
  'matchMedia',
  'requestAnimationFrame',
] as const;

/** What the server document is, as far as this file needs to know. Kept apart from happy-dom so a browser build never reads it. */
export type ServerWindow = object;

/**
 * Nothing a block schedules may outlive a drawing: a callback that ran later would find `document` and the rest gone, and a
 * callback that throws on a later turn ends a Node process. So while a page is drawn, every way to run something later is a
 * stub that remembers nothing and never calls back, and the server document's own copies are the same. A drawn page is a
 * string; nothing after it can change what was returned.
 */
const original = { setTimeout: globalThis.setTimeout, setInterval: globalThis.setInterval };

function idleHandle(): ReturnType<typeof setTimeout> {
  const handle = original.setTimeout(() => undefined, 0);
  (handle as { unref?: () => void }).unref?.();
  return handle;
}

class NeverCalls {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): [] {
    return [];
  }
}

let frames = 0;
const STUBS: Record<string, unknown> = {
  setTimeout: idleHandle,
  setInterval: idleHandle,
  queueMicrotask: () => undefined,
  requestAnimationFrame: () => (frames += 1),
  cancelAnimationFrame: () => undefined,
  ResizeObserver: NeverCalls,
  IntersectionObserver: NeverCalls,
};

let serverWindow: ServerWindow | undefined;
let depth = 0;
let saved: Array<readonly [string, PropertyDescriptor | undefined]> = [];

/**
 * Gives the server document, made by `scope-open.ts` or `dom.ts`. Making a document touches nothing global. In a browser none
 * is given, and drawing a page uses the browser's own.
 */
export function provideServerWindow(window: ServerWindow): void {
  if (serverWindow !== undefined) return;
  serverWindow = window;
}

/** The document's own timers and frames, which blocks reach through `ownerDocument.defaultView`. */
function stubWindow(window: ServerWindow): void {
  for (const name of ['setTimeout', 'setInterval', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame'] as const) Reflect.set(window, name, STUBS[name]);
  Reflect.set(window, 'ResizeObserver', NeverCalls);
}

/** Puts the server document on `globalThis`, remembering what each name was. */
export function enterServerDom(forGood = false): void {
  if (serverWindow === undefined) return;
  if (depth === 0) {
    const window = serverWindow;
    if (!forGood) stubWindow(window);
    // A process that only draws keeps its own timers; one that shares a process with a site gets stubs while it draws.
    const names = forGood ? [...NAMES, 'ResizeObserver'] : [...NAMES, ...Object.keys(STUBS)];
    saved = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
    for (const name of names) {
      // A name the server already has, such as `Event` in Node, is replaced for the time: blocks must use the document's own.
      const value = !forGood && name in STUBS ? STUBS[name] : name === 'window' ? window : Reflect.get(window, name);
      Object.defineProperty(globalThis, name, { value, writable: true, configurable: true, enumerable: false });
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
  // Anything the document queued by other ways is dropped, so nothing runs after the globals are gone.
  const happyDOM = (serverWindow as { happyDOM?: { abort?: () => Promise<void> } } | undefined)?.happyDOM;
  happyDOM?.abort?.().catch(() => undefined);
}

/** Runs a synchronous job with the server document in place, and leaves `globalThis` as it was, even if the job throws. */
export function withServerDom<T>(job: () => T): T {
  enterServerDom();
  toText.now += 1;
  try {
    return job();
  } finally {
    toText.now -= 1;
    leaveServerDom();
  }
}

/**
 * Runs a job with the server document at a page's own address, so a link to that page is marked as the current one and no other
 * is, as in the browser (issue 421). In a browser there is no server document, and the address is left alone.
 */
export function atRoute<T>(route: string, job: () => T): T {
  const window = serverWindow as { location: { href: string }; happyDOM?: { setURL?: (url: string) => void } } | undefined;
  const move = (url: string): void => window?.happyDOM?.setURL?.(url);
  const before = window?.location.href ?? '';
  move(new URL(route, 'http://localhost/').href);
  try {
    return job();
  } finally {
    move(before);
  }
}
