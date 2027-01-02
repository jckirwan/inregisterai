import { inline } from './inline.ts';
import { IrBlock, reflect } from './base.ts';
import { passComing } from './whole-page.ts';
import { FILLED, FILLING_WASHES, groundClass, surfaceClasses, tintWords } from './panel.ts';

const STICKS = ['top', 'bottom'] as const;

const EDGES = ['line', 'none'] as const;

/** The edge the bar holds to, with a rule on the side facing the page. */
const STICK_CLASSES: Readonly<Record<(typeof STICKS)[number], string>> = {
  top: 'ir:[inset-block-start:0] ir:[border-block-end-width:var(--rule-width)]',
  bottom: 'ir:[inset-block-end:0] ir:[border-block-start-width:var(--rule-width)]',
};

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
 *
 * With `fixed` it stays on the screen wherever the page is scrolled to (0199). Across the whole edge it takes its own room in the
 * page and sticks to that edge, so it must stand directly on the page (the check's IR196). With `hug` it is held to the screen
 * itself, may sit anywhere, and makes no room.
 *
 * With `pinpast` it stands where it is written until the page scrolls past that place, then holds to its edge (0243). It raises
 * `pin` with `{ pinned }` each time it takes hold or lets go.
 */
export class IrBar extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['stick', 'hug', 'bare', 'edge', 'surface', 'wash', 'washedge', 'padding', 'paddinginline', 'paddingblock', 'at', 'offset', 'layer', 'fixed', 'pinpast'] as const;

  declare stick: string;

  /** The code of `pinpast`, once it is asked for (0243). */
  #pin: import('./bar-pin.ts').Pin | undefined;
  #pinning = false;

  #holdPast(): void {
    if (!this.flag('pinpast')) {
      this.#pin?.stop();
      this.#pin = undefined;
      return;
    }
    if (this.#pin !== undefined) return this.#pin.refresh(this.#edge);
    if (this.#pinning) return;
    this.#pinning = true;
    void import('./bar-pin.ts').then(({ pinPast }) => {
      this.#pinning = false;
      if (!this.isConnected || !this.flag('pinpast')) return;
      this.#pin = pinPast(this, pinned => this.raise('pin', { pinned }));
      this.#pin.refresh(this.#edge);
    });
  }

  /**
   * One watcher for every bar. Each is measured before any of them writes its room: a write styles the whole page anew, and a bar
   * measured after another one's write had the browser do so twice, about 80 ms each on a slow phone (issue 441).
   */
  static #watch: ResizeObserver | undefined;
  /** What each bar on the page takes, so two hugging bars on one edge ask for the taller room, not the last one's. */
  static readonly #rooms = new Map<IrBar, { edge: string; room: number }>();
  #edge: (typeof STICKS)[number] = 'top';

  protected override update(): void {
    const edge = this.choice('stick', STICKS, 'top');
    if (edge !== this.#edge) this.#release();
    this.#edge = edge;
    const step = this.scaleStep('surface', '');
    const hug = this.flag('hug');
    // Filled buttons bring their own surface, so the page may show round them, and a press beside them reaches it (0122).
    const bare = hug && this.flag('bare');
    const wash = this.scaleStep('wash', '');
    const tinted = wash === '' ? '' : `ir-wash-${wash} ${FILLING_WASHES.includes(wash) ? FILLED : groundClass(wash)} ${tintWords(wash)} ${this.flag('washedge') ? 'ir-washedge' : ''}`;
    const fill = bare ? 'ir:pointer-events-none ir:[&>*]:pointer-events-auto' : tinted || surfaceClasses(step, 'ir:bg-ir-surface');
    // Off a phone's own strips: the one at the side when it hugs a corner, and the one at the bottom when it is there.
    const fixed = this.flag('fixed');
    const placed = hug && (fixed || this.hasAttribute('at') || this.hasAttribute('offset'));
    const offset = hug ? this.space(['offset']) : '';
    // One fixed across the whole edge stays in the flow, so it is its own room from the first paint.
    const over = fixed && hug;
    const corner = !hug ? '' : placed ? `ir:w-fit ir:max-w-full ${offset}` : 'ir:ms-auto ir:w-fit ir:max-w-full ir:ir-off-side';
    const foot = hug && this.#edge === 'bottom';
    const stick = this.choice('edge', EDGES, hug ? 'none' : 'line') === 'none' ? STICK_CLASSES[this.#edge].split(' ')[0] : STICK_CLASSES[this.#edge];
    // Where `at` and `offset` say (0183): its end unless it says another, and its distance from the edge in place of the edge.
    const at = placed ? this.choice('at', ['end', 'center', 'start'] as const, 'end') : '';
    const away = (side: string): string => `calc(var(--ir-offset, 0px) + env(safe-area-inset-${side}, 0px))`;
    // A fixed bar stands against the screen's sides, where a sticky one is pushed along its line by its margins.
    const middle = over && at === 'center';
    inline(this, {
      'margin-inline-start': at === '' ? '' : over ? (middle ? 'auto' : '') : at === 'start' ? away('left') : 'auto',
      'margin-inline-end': at === '' ? '' : over ? (middle ? 'auto' : '') : at === 'end' ? away('right') : 'auto',
      'inset-inline-start': !over || at === 'end' ? '' : at === 'start' ? away('left') : '0',
      'inset-inline-end': !over || at === 'start' ? '' : at === 'end' ? away('right') : '0',
      'inset-block-start': offset !== '' && !foot ? 'var(--ir-offset)' : '',
      'inset-block-end': offset !== '' && foot ? away('bottom') : '',
    });
    const held = `${over ? 'ir:fixed' : 'ir:sticky'} ${fixed ? 'ir:max-h-[70dvh] ir:overflow-y-auto ir:overscroll-contain' : ''}`;
    this.paint(`${held} ${this.choice('layer', ['bar', 'badge'] as const, 'bar') === 'badge' ? 'ir:ir-layer-badge' : 'ir:ir-layer-sticky'} ir:flex ir:min-w-0 ir:flex-wrap ir:items-center ir:border-solid ir:border-ir-line ${fill} ${step === '' ? '' : 'ir:text-ir-ink'} ir-gap-3 ${foot ? stick?.replace('ir:[inset-block-end:0]', 'ir:ir-off-foot') : stick} ${corner} ${this.space(['padding', 'paddinginline', 'paddingblock']) || 'ir:px-ir-4 ir:py-ir-2'}`);
    this.#holdPast();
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
    this.#pin?.stop();
    this.#pin = undefined;
  }

  /** How much room the bar takes on its edge, with the room it stands off that edge. */
  #room(): string {
    const off = this.flag('hug') && (this.#edge === 'bottom' || this.hasAttribute('offset')) ? Number.parseFloat(getComputedStyle(this)[this.#edge]) || 0 : 0;
    return `${Math.ceil(this.getBoundingClientRect().height + off)}px`;
  }

  /** Tells the page that room. */
  #tell(taken: string): void {
    IrBar.#rooms.set(this, { edge: this.#edge, room: Number.parseFloat(taken) });
    this.#share(this.#edge);
  }

  /** Writes the most any bar on an edge takes. */
  #share(edge: string): void {
    const on = [...IrBar.#rooms.values()].filter(one => one.edge === edge);
    const page = document.documentElement.style;
    if (on.length === 0) return void page.removeProperty(`--ir-bar-${edge}`);
    const room = `${Math.max(...on.map(one => one.room))}px`;
    // Every element inherits this, so it is written only when it changes.
    if (page.getPropertyValue(`--ir-bar-${edge}`) === room) return;
    page.setProperty(`--ir-bar-${edge}`, room);
    passComing();
  }

  /** Gives the room back when the bar leaves or moves to the other edge. */
  #release(): void {
    IrBar.#watch?.unobserve(this);
    IrBar.#rooms.delete(this);
    this.#share(this.#edge);
  }
}

reflect(IrBar);
