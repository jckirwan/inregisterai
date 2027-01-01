// The browser-safe entry: the package's main entry also reads files from disk, which a page cannot do.
import { parseResponsive, valueAt } from '@inregister/definition/responsive';
import { screenWidths } from '@inregister/definition/screens';
import type { Breakpoint, Responsive } from '@inregister/definition';
import { currentDefinition, onScreens } from './defaults.ts';

/** The most columns a responsive column count may ask for. The check uses the same limit. */
export const MAX_COLUMNS = 6;

/**
 * Tailwind's own grid column classes at each of its default breakpoints.
 * Every class is written out in full so Tailwind finds it when it reads this file.
 */
const GRID_COLUMNS: Readonly<Record<'base' | Breakpoint, readonly string[]>> = {
  base: ['ir:grid-cols-1', 'ir:grid-cols-2', 'ir:grid-cols-3', 'ir:grid-cols-4', 'ir:grid-cols-5', 'ir:grid-cols-6'],
  sm: ['ir:sm:grid-cols-1', 'ir:sm:grid-cols-2', 'ir:sm:grid-cols-3', 'ir:sm:grid-cols-4', 'ir:sm:grid-cols-5', 'ir:sm:grid-cols-6'],
  md: ['ir:md:grid-cols-1', 'ir:md:grid-cols-2', 'ir:md:grid-cols-3', 'ir:md:grid-cols-4', 'ir:md:grid-cols-5', 'ir:md:grid-cols-6'],
  lg: ['ir:lg:grid-cols-1', 'ir:lg:grid-cols-2', 'ir:lg:grid-cols-3', 'ir:lg:grid-cols-4', 'ir:lg:grid-cols-5', 'ir:lg:grid-cols-6'],
  xl: ['ir:xl:grid-cols-1', 'ir:xl:grid-cols-2', 'ir:xl:grid-cols-3', 'ir:xl:grid-cols-4', 'ir:xl:grid-cols-5', 'ir:xl:grid-cols-6'],
  '2xl': ['ir:2xl:grid-cols-1', 'ir:2xl:grid-cols-2', 'ir:2xl:grid-cols-3', 'ir:2xl:grid-cols-4', 'ir:2xl:grid-cols-5', 'ir:2xl:grid-cols-6'],
};

/** Reads a column count, such as `"1 md:2 xl:3"` or `"1 @3xl/page:2"`. Gives `undefined` when it cannot be read. */
export function readColumns(text: string): Responsive | undefined {
  const read = parseResponsive(text, 1, MAX_COLUMNS, screenWidths(currentDefinition()?.manifest.screens));
  return 'value' in read ? read.value : undefined;
}

/**
 * The Tailwind classes for a column count that follows the screen. A count that follows a container has none:
 * its container's name is only known on the page, so the block measures the container instead (see `SizeWatch`).
 */
export function gridColumnClasses(columns: Responsive): string | undefined {
  if (columns.on.kind !== 'screen') return undefined;
  return [GRID_COLUMNS.base[columns.base - 1], ...columns.steps.map(step => GRID_COLUMNS[step.size as Breakpoint][step.value - 1])].join(' ');
}

/** The attribute the page drawer puts on a node marked as a container. Its value is the container's name, or empty. */
export const CONTAINER_ATTRIBUTE = 'data-ir-container';

/**
 * Follows the width a responsive value depends on, and calls back when it may have changed.
 *
 * For the screen it listens to each breakpoint. For a container it finds the nearest container around the block
 * (the one with the name, when the value names one) and watches its width, measured the way a container query measures it.
 */
export class SizeWatch {
  readonly #element: HTMLElement;
  readonly #changed: () => void;
  #value: Responsive | undefined;
  #lists: MediaQueryList[] = [];
  #observer: ResizeObserver | undefined;
  /** Stops following the site's screen widths, while what is followed is the screen (0220). */
  #offScreens: (() => void) | undefined;
  #host: Element | undefined;
  #warned = false;
  #width = -1;
  #pending = false;
  /**
   * A container's width is all a value follows, so a change to its height alone (often caused by the block itself
   * drawing again) is ignored. The block is told on the next frame, not inside the observer's own turn: a change made
   * there would make the observer fire again in the same frame, which the browser reports as a "ResizeObserver loop".
   */
  readonly #resized = (entries: readonly ResizeObserverEntry[]): void => {
    const width = entries.at(-1)?.contentRect.width ?? 0;
    if (width === this.#width) return;
    this.#width = width;
    if (this.#pending) return;
    this.#pending = true;
    const view = this.#element.ownerDocument.defaultView;
    const later = view?.requestAnimationFrame?.bind(view) ?? ((run: () => void) => setTimeout(run, 0));
    later(() => {
      this.#pending = false;
      this.#changed();
    });
  };

  constructor(element: HTMLElement, changed: () => void) {
    this.#element = element;
    this.#changed = changed;
  }

  /** Starts following what `value` depends on. Stops following anything else. */
  follow(value: Responsive): void {
    this.stop();
    this.#value = value;
    if (value.steps.length === 0) return;
    if (value.on.kind === 'screen') {
      this.#followScreen(value);
      // A live definition may move where the steps start.
      this.#offScreens = onScreens(() => {
        this.#followScreen(value);
        this.#changed();
      });
      return;
    }
    this.#host = this.#container(value.on.name);
    if (this.#host === undefined) return;
    this.#observer = new ResizeObserver(this.#resized);
    this.#observer.observe(this.#host);
  }

  #followScreen(value: Responsive): void {
    for (const list of this.#lists) list.removeEventListener('change', this.#changed);
    const widths = screenWidths(currentDefinition()?.manifest.screens);
    const steps = value.steps.map(step => ({ ...step, rem: widths[step.size as Breakpoint] }));
    this.#value = { ...value, steps };
    this.#lists = steps.map(step => matchMedia(`(min-width: ${step.rem}rem)`));
    for (const list of this.#lists) list.addEventListener('change', this.#changed);
  }

  stop(): void {
    this.#offScreens?.();
    this.#offScreens = undefined;
    for (const list of this.#lists) list.removeEventListener('change', this.#changed);
    this.#lists = [];
    this.#observer?.disconnect();
    this.#observer = undefined;
    this.#host = undefined;
    this.#width = -1;
  }

  /** The value now. */
  current(): number {
    const value = this.#value;
    if (value === undefined) return 1;
    // The element's own window, not a global, so this also works in a document drawn on a server.
    if (value.on.kind === 'screen') return valueAt(value, this.#remOf(this.#element.ownerDocument.defaultView?.innerWidth ?? 0));
    if (this.#host === undefined) return value.base;
    const style = getComputedStyle(this.#host);
    const inline = this.#host.clientWidth - (Number.parseFloat(style.paddingInlineStart) || 0) - (Number.parseFloat(style.paddingInlineEnd) || 0);
    return valueAt(value, this.#remOf(inline));
  }

  #remOf(pixels: number): number {
    return pixels / (Number.parseFloat(getComputedStyle(this.#element.ownerDocument.documentElement).fontSize) || 16);
  }

  #container(name: string | undefined): Element | undefined {
    const selector = name === undefined ? `[${CONTAINER_ATTRIBUTE}]` : `[${CONTAINER_ATTRIBUTE}="${name}"]`;
    const found = this.#element.parentElement?.closest(selector) ?? undefined;
    // Off the page, what is around it is not there yet, and it looks again as it goes on. On a server nothing is laid out to
    // measure, and the page's own stylesheet does the work (issue 409).
    if (found === undefined && !this.#warned && this.#element.isConnected && this.#element.ownerDocument.documentElement.clientWidth > 0) {
      this.#warned = true;
      console.warn(
        `InRegisterAi: ${this.#element.localName} follows ${name === undefined ? 'the nearest container' : `the container "${name}"`}, but none is around it. It uses its smallest value. Mark a node around it with "container"${name === undefined ? '' : `: "${name}"`}.`,
      );
    }
    return found;
  }
}
