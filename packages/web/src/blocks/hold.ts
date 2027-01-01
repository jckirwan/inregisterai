/** The spinner a working button shows. It has the look of the `busy` block's ring, drawn in the button's own text colour. */
export const RING = 'ir:ir-ring-current ir:pointer-events-none ir:absolute ir:inset-0 ir:m-auto ir:block ir:size-ir-icon ir:motion-safe:ir-turning';

/** The same spinner in the line, after the words, for a button that keeps them in sight while it waits. */
const RING_BESIDE = 'ir:ir-ring-current ir:pointer-events-none ir:block ir:shrink-0 ir:size-ir-icon ir:motion-safe:ir-turning';

/**
 * What a block raises on itself as it starts to wait for its own run. It is not an event of any card: only the
 * `hold-together` behaviour hears it, to hold the other buttons of its group until the same run ends (0093).
 */
export const HOLD_STARTED = 'ir-hold';

/** What `HOLD_STARTED` carries. */
export interface HoldStarted {
  readonly run: Promise<unknown>;
}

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
  /** True where the spinner stands beside the words, which then stay in sight. */
  readonly beside?: boolean;
}

/**
 * The working state of a button while the action it started is still running.
 *
 * From the moment an action starts, further presses are ignored. After the brand's short wait (`--motion-wait`) the
 * button also shows a spinner in place of its words, keeps its width, and says `aria-busy` and `aria-disabled`. An action
 * that ends at once never shows the spinner. When the last run ends, whether it worked or failed, the button is as it was.
 *
 * A button can also be held for a run another button of its group started (`share`, 0093). It is held the same way, with no
 * spinner: the spinner stays on the button that was pressed.
 */
export class Hold {
  readonly #host: HTMLElement;
  readonly #parts: () => HoldParts;
  /** Every run it is held for, its own and those of its group. */
  #runs = 0;
  /** The runs it started itself. Only these draw the spinner. */
  #own = 0;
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
    this.#own += 1;
    this.#take();
    // A block already held for its group shows its own spinner from now.
    if (this.#showing) this.paint();
    const end = (): void => {
      this.#own -= 1;
      this.#end();
    };
    run.then(end, end);
    this.#host.dispatchEvent(new CustomEvent<HoldStarted>(HOLD_STARTED, { bubbles: true, composed: true, detail: { run } }));
  }

  /** Lets go of the run a `waiting` setting holds. */
  #outside: (() => void) | undefined;

  /**
   * Put into the working state from outside, and taken out of it (0173): as for a run of its own, with its spinner. With `now`
   * the spinner is there at once, for one that takes room beside the words and was waiting from its first draw: a server, which
   * runs no timer, then draws it too, and nothing moves as the page wakes.
   */
  outside(on: boolean, now = false): void {
    if (on === (this.#outside !== undefined)) return;
    if (!on) {
      this.#outside?.();
      this.#outside = undefined;
      return;
    }
    this.start(new Promise<void>(done => (this.#outside = done)));
    if (now && !this.#showing) {
      clearTimeout(this.#timer);
      this.#show();
    }
  }

  /** Holds for a run another button of the group started. Hands back the way to let go, which works once. */
  share(): () => void {
    this.#take();
    let over = false;
    return () => {
      if (over) return;
      over = true;
      this.#end();
    };
  }

  #take(): void {
    this.#runs += 1;
    if (this.#runs === 1) this.#timer = setTimeout(() => this.#show(), this.#wait());
  }

  /** Draws the working state again. A block calls this after it has redrawn its content. */
  paint(): void {
    const { button, hide, spinner = true, beside = false } = this.#parts();
    if (button === undefined) return;
    const spinning = this.#showing && spinner && this.#own > 0;
    for (const part of hide) part.classList.toggle('ir:opacity-0', !beside && this.#showing && this.#own > 0);
    const ring = button.querySelector('[data-ir-ring]');
    if (!spinning) ring?.remove();
    if (!this.#showing) {
      button.removeAttribute('aria-busy');
      // A button disabled while the run was under way still says so.
      if (this.#host.getAttribute('disabled') !== 'true') button.removeAttribute('aria-disabled');
      return;
    }
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
    if (ring === null && spinning) {
      const made = button.ownerDocument.createElement('span');
      made.setAttribute('aria-hidden', 'true');
      made.dataset.irRing = '';
      made.className = beside ? RING_BESIDE : RING;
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
    if (this.#runs > 0) {
      // Its own run may be over while its group's is not: the spinner goes, the hold stays.
      if (this.#showing) this.paint();
      return;
    }
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#showing = false;
    this.paint();
  }
}
