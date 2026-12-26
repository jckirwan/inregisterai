/**
 * A part: a whole tree of blocks a page holds, built apart from the page and from other parts (record 0051).
 *
 * `mountPart` is one call for both ways a part can draw. Without `shadow` it draws in the page, under the one shared blocks
 * stylesheet. With `shadow: true` it draws inside its own shadow root, apart from the page's CSS: the root adopts the same
 * shared sheet object, never a copy, and the brand comes from `data-brand` on the host. What a part draws is up to its `draw`:
 * `drawPage`, `renderPage`, an `<ir-page>`, or a framework's own render.
 *
 * Each part has its own abort signal for its listeners and a dispose that can be called twice. A part disposed while its
 * mount is still waiting (its stylesheet text is still on its way) cancels the mount: nothing is installed and nothing drawn.
 */
import { installBlocksStylesheet } from './stylesheet.ts';
import type { StylesheetMode } from './stylesheet.ts';

/** Attributes the page sets on its root that the sheets read, copied onto a shadow part's host when the host has none. */
export const MIRRORED_ATTRIBUTES = ['data-brand', 'data-color-scheme'] as const;

export interface PartOptions {
  /** Draw inside the part's own shadow root. Left out, the part draws in the page. */
  readonly shadow?: boolean;
  /** The text of the release's `web/ir-atoms.css`, or a promise of it. Left out, the sheet already installed or linked. */
  readonly css?: string | Promise<string>;
  /** The text of the site's brand stylesheet, or a promise of it. Left out, as for `css`. */
  readonly brands?: string | Promise<string>;
  readonly mode?: StylesheetMode;
  /**
   * Draws the part into its root, once the stylesheet is installed. May give back a function that takes down what it drew,
   * which dispose calls. Listeners should use `signal`, which aborts on dispose.
   */
  readonly draw?: (root: HTMLElement, signal: AbortSignal) => void | (() => void);
}

export interface Part {
  /** The element the part draws into: the host itself, or an element inside the host's shadow root. */
  readonly root: HTMLElement;
  /** Aborts when the part is disposed. */
  readonly signal: AbortSignal;
  /** Settles once the stylesheet is installed and the part drawn, or at once when the mount was cancelled. */
  readonly ready: Promise<void>;
  /** Takes the part off its host: what `draw` drew, what the mount put on the host, and its listeners. Safe to call twice. */
  dispose(): void;
}

const mounted = new WeakMap<HTMLElement, Part>();

function partRoot(host: HTMLElement, shadow: boolean): HTMLElement {
  if (!shadow) return host;
  // A part drawn on the server arrives with its shadow root already there (declarative shadow DOM). It is taken over.
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  // The server's `<link>` to the release sheet gives way to the shared adopted sheet.
  for (const link of Array.from(root.querySelectorAll('link[rel="stylesheet"]'))) link.remove();
  const drawn = Array.from(root.children).find(child => child.hasAttribute('data-ir-part-root'));
  if (drawn instanceof HTMLElement) return drawn;
  const inner = document.createElement('div');
  inner.setAttribute('data-ir-part-root', '');
  // What the server drew is the part as it first looks; the part's own drawing replaces it, in the same task.
  root.replaceChildren(inner);
  return inner;
}

/** Copies the page's brand onto a shadow part's host while the host carries none, and keeps it in step. */
function mirror(host: HTMLElement, signal: AbortSignal): () => void {
  const page = document.documentElement;
  const owned = MIRRORED_ATTRIBUTES.filter(name => !host.hasAttribute(name));
  const copy = (): void => {
    for (const name of owned) {
      const value = page.getAttribute(name);
      if (value === null) host.removeAttribute(name);
      else host.setAttribute(name, value);
    }
  };
  copy();
  if (owned.length === 0 || typeof MutationObserver === 'undefined') return () => undefined;
  const watch = new MutationObserver(copy);
  watch.observe(page, { attributes: true, attributeFilter: [...owned] });
  signal.addEventListener('abort', () => watch.disconnect(), { once: true });
  return () => {
    for (const name of owned) host.removeAttribute(name);
  };
}

/**
 * Mounts a part on `host`. Throws when the host already holds a part: dispose that one first. With stylesheet texts that are
 * already strings, the sheet is installed before this returns, so nothing the part draws is ever shown without it.
 */
export function mountPart(host: HTMLElement, options: PartOptions = {}): Part {
  if (mounted.has(host)) throw new Error('InRegisterAi: this element already holds a part. Call dispose() on that part before mounting another on it.');
  const controller = new AbortController();
  const shadow = options.shadow === true;
  const root = partRoot(host, shadow);
  const unmirror = shadow ? mirror(host, controller.signal) : () => undefined;
  let uninstall: (() => void) | undefined;
  let undraw: (() => void) | undefined;
  let disposed = false;

  const start = (css: string | undefined, brands: string | undefined): void => {
    if (disposed) return;
    const shadowRoot = shadow ? host.shadowRoot : null;
    uninstall = installBlocksStylesheet({
      ...(shadowRoot === null ? {} : { root: shadowRoot }),
      ...(css === undefined ? {} : { css }),
      ...(brands === undefined ? {} : { brands }),
      ...(options.mode === undefined ? {} : { mode: options.mode }),
    });
    const drawn = options.draw?.(root, controller.signal);
    if (typeof drawn === 'function') undraw = drawn;
  };

  const part: Part = {
    root,
    signal: controller.signal,
    ready: Promise.resolve(),
    dispose() {
      if (disposed) return;
      disposed = true;
      mounted.delete(host);
      controller.abort();
      undraw?.();
      if (options.draw !== undefined) root.replaceChildren();
      uninstall?.();
      unmirror();
      if (shadow) root.remove();
    },
  };
  mounted.set(host, part);

  const { css, brands } = options;
  if (typeof css === 'object' || typeof brands === 'object') {
    const ready = Promise.all([css, brands]).then(([one, two]) => start(one, two));
    // A mount that fails takes itself down, so the host can be mounted again.
    ready.catch(() => part.dispose());
    return { ...part, ready, dispose: part.dispose };
  }
  try {
    start(css, brands);
  } catch (problem) {
    part.dispose();
    throw problem;
  }
  return part;
}
