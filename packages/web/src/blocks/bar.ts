import { IrBlock, reflect } from './base.ts';
import { passComing } from './whole-page.ts';
import { paintSurface } from './panel.ts';

const STICKS = ['top', 'bottom'] as const;

const EDGES = ['line', 'none'] as const;

/** The edge the bar holds to, with a rule on the side facing the page. */
const STICK_CLASSES: Readonly<Record<(typeof STICKS)[number], string>> = {
  top: 'ir:[inset-block-start:0] ir:[border-block-end-width:var(--rule-width)]',
  bottom: 'ir:[inset-block-end:0] ir:[border-block-start-width:var(--rule-width)]',
};

/** The room a phone keeps for itself, which a bar at a corner stays clear of. */
const SAFE = {
  'inset-block-end': 'env(safe-area-inset-bottom, 0px)',
  'margin-inline-end': 'max(env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px))',
} as const;

/**
 * `ir-bar`: a bar fixed to the top or the bottom of the page while the rest scrolls. Props: `stick`, `hug`, `bare`, `edge`, `surface`, `padding`, `paddinginline`,
 * `paddingblock`. Slot: `body` (its children).
 *
 * It sits in the product's fixed stacking order: above the page, below badges, drawers, dialogs and toasts. It tells the page how much
 * room it takes (`--ir-bar-top` or `--ir-bar-bottom`, which the page's scroll padding reads), so a control that gets focus is
 * never hidden under it. A page may have one bar on each edge, and the check refuses two on the same edge.
 *
 * With `hug` it is only as wide as what it holds, at the reading end, with no line unless `edge` says one: a button or link
 * that stays at a corner of the screen (0113). It still takes its own room at the end of the page, so it covers nothing there.
 */
export class IrBar extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['stick', 'hug', 'bare', 'edge', 'surface', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare stick: string;

  /**
   * One watcher for every bar. Each is measured before any of them writes its room: a write styles the whole page anew, and a bar
   * measured after another one's write had the browser do so twice, about 80 ms each on a slow phone (issue 441).
   */
  static #watch: ResizeObserver | undefined;
  #edge: (typeof STICKS)[number] = 'top';

  protected override update(): void {
    const edge = this.choice('stick', STICKS, 'top');
    if (edge !== this.#edge) this.#release();
    this.#edge = edge;
    const step = this.scaleStep('surface', '');
    const hug = this.flag('hug');
    // Filled buttons bring their own surface, so the page may show round them, and a press beside them reaches it (0122).
    const bare = hug && this.flag('bare');
    const fill = bare ? 'ir:pointer-events-none ir:[&>*]:pointer-events-auto' : paintSurface(this, step, 'ir:bg-ir-surface');
    const corner = hug ? 'ir:ms-auto ir:w-fit ir:max-w-full' : '';
    // Off a phone's own strips: the one at the bottom, and, held sideways, the one at the side. Elsewhere both are 0. Important,
    // as a release's utilities are.
    for (const [name, room] of Object.entries(SAFE)) {
      if (hug && (name !== 'inset-block-end' || this.#edge === 'bottom')) this.style.setProperty(name, room, 'important');
      else this.style.removeProperty(name);
    }
    const stick = this.choice('edge', EDGES, hug ? 'none' : 'line') === 'none' ? STICK_CLASSES[this.#edge].split(' ')[0] : STICK_CLASSES[this.#edge];
    this.paint(`ir:sticky ir:ir-layer-sticky ir:flex ir:min-w-0 ir:flex-wrap ir:items-center ir:border-solid ir:border-ir-line ${fill} ${step === '' ? '' : 'ir:text-ir-ink'} ir-gap-3 ${stick} ${corner} ${this.space(['padding', 'paddinginline', 'paddingblock']) || 'ir:px-ir-4 ir:py-ir-2'}`);
    if (typeof ResizeObserver === 'function') {
      IrBar.#watch ??= new ResizeObserver(entries => {
        const bars = entries.map(one => one.target as IrBar).filter(bar => bar.isConnected);
        const rooms = bars.map(bar => bar.#room());
        bars.forEach((bar, at) => bar.#tell(rooms[at] as string));
      });
      // It calls once as it starts, when the page is laid out and before it is painted. Measuring here instead would have the
      // browser style the whole page while the page is still being put together (issue 375).
      // Let go first, so it calls again when only the edge or the way it stands off it has changed.
      IrBar.#watch.unobserve(this);
      IrBar.#watch.observe(this);
    } else this.#tell(this.#room());
  }

  disconnectedCallback(): void {
    this.#release();
  }

  /** How much room the bar takes on its edge, with the room it stands off that edge. */
  #room(): string {
    const off = this.flag('hug') && this.#edge === 'bottom' ? Number.parseFloat(getComputedStyle(this).bottom) || 0 : 0;
    return `${Math.ceil(this.getBoundingClientRect().height + off)}px`;
  }

  /** Tells the page that room. */
  #tell(room: string): void {
    const page = document.documentElement.style;
    // Every element inherits this, so it is written only when it changes.
    if (page.getPropertyValue(`--ir-bar-${this.#edge}`) === room) return;
    page.setProperty(`--ir-bar-${this.#edge}`, room);
    passComing();
  }

  /** Gives the room back when the bar leaves or moves to the other edge. */
  #release(): void {
    IrBar.#watch?.unobserve(this);
    document.documentElement.style.removeProperty(`--ir-bar-${this.#edge}`);
  }
}

reflect(IrBar);
