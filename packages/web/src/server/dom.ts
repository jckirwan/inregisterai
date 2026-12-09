/**
 * A browser-like document for drawing pages on a server, so the same blocks and the same drawer make the page's HTML
 * before any script runs in the browser. Import this before anything that defines a block: blocks extend `HTMLElement`.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });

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

for (const name of NAMES) {
  // A name the server already has, such as `Event` in Node, is replaced too: blocks must use the document's own.
  Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
}
