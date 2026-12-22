/** The spinner a working button shows. It has the look of the `busy` block's ring, drawn in the button's own text colour. */
const RING = 'ir:ir-ring-current ir:pointer-events-none ir:absolute ir:inset-0 ir:m-auto ir:block ir:size-ir-icon ir:motion-safe:animate-spin';

/** What the brand's wait looks like when it is not set, in milliseconds. */
const FALLBACK_WAIT = 150;

/** Reads a CSS time such as `150ms` or `0.15s` as milliseconds. Anything else gives `undefined`. */
export function readTime(text: string): number | undefined {
  const match = /^\s*(-?\d*\.?\d+)(ms|s)\s*$/.exec(text);
  if (match === null) return undefined;
  const value = Number(match[1]);
  return match[2] === 's' ? value * 1000 : value;
}

/** The parts of a button that the working state changes. */
export interface HoldParts {
  /** The real button. */
  readonly button: HTMLButtonElement | undefined;
  /** What is hidden to the eye while the spinner shows. It stays in the page, so a screen reader still reads it. */
  readonly hide: readonly Element[];
  /** False for a button whose own state already shows the press, such as a toggle button: it draws no spinner. */
  readonly spinner?: boolean;
}

/**
 * The working state of a button while the action it started is still running.
 *
 * From the moment an action starts, further presses are ignored. After the brand's short wait (`--motion-wait`) the
 * button also shows a spinner in place of its words, keeps its width, and says `aria-busy` and `aria-disabled`. An action
 * that ends at once never shows the spinner. When the last run ends, whether it worked or failed, the button is as it was.
 */
export class Hold {
  readonly #host: HTMLElement;
  readonly #parts: () => HoldParts;
  #runs = 0;
  #showing = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(host: HTMLElement, parts: () => HoldParts) {
    this.#host = host;
    this.#parts = parts;
  }

  /** Whether an action is running now. A press while this is true is ignored. */
  get active(): boolean {
    return this.#runs > 0;
  }

  /** Starts holding until the run ends. Several runs at once hold until the last one ends. */
  start(run: Promise<unknown>): void {
    this.#runs += 1;
    if (this.#runs === 1) this.#timer = setTimeout(() => this.#show(), this.#wait());
    const end = (): void => this.#end();
    run.then(end, end);
  }

  /** Draws the working state again. A block calls this after it has redrawn its content. */
  paint(): void {
    const { button, hide, spinner = true } = this.#parts();
    if (button === undefined) return;
    for (const part of hide) part.classList.toggle('ir:opacity-0', this.#showing);
    const ring = button.querySelector('[data-ir-ring]');
    if (!this.#showing) {
      ring?.remove();
      button.removeAttribute('aria-busy');
      // A button disabled while the run was under way still says so.
      if (this.#host.getAttribute('disabled') !== 'true') button.removeAttribute('aria-disabled');
      return;
    }
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
    if (ring === null && spinner) {
      const made = button.ownerDocument.createElement('span');
      made.setAttribute('aria-hidden', 'true');
      made.dataset.irRing = '';
      made.className = RING;
      button.append(made);
    }
  }

  /** The brand's wait, read from the page as drawn. Without one the default is used. */
  #wait(): number {
    const set = typeof getComputedStyle === 'function' ? getComputedStyle(this.#host).getPropertyValue('--motion-wait') : '';
    return readTime(set) ?? FALLBACK_WAIT;
  }

  #show(): void {
    this.#timer = undefined;
    if (this.#runs === 0) return;
    this.#showing = true;
    this.paint();
  }

  #end(): void {
    this.#runs = Math.max(0, this.#runs - 1);
    if (this.#runs > 0) return;
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#showing = false;
    this.paint();
  }
}
