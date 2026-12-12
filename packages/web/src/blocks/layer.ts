import { IrBlock, reflect } from './base.ts';

/** Where each slot puts its blocks. Start and end follow the reading direction. The classes are written out whole so the stylesheet builder can see them. */
const PLACES: Readonly<Record<string, string>> = {
  fill: 'self-stretch justify-self-stretch',
  'top-start': 'self-start justify-self-start',
  top: 'self-start justify-self-center',
  'top-end': 'self-start justify-self-end',
  start: 'self-center justify-self-start',
  center: 'self-center justify-self-center',
  end: 'self-center justify-self-end',
  'bottom-start': 'self-end justify-self-start',
  bottom: 'self-end justify-self-center',
  'bottom-end': 'self-end justify-self-end',
};

/**
 * `ir-layer`: draws blocks on top of each other in one place. Slots: `fill`, `top-start`, `top`, `top-end`, `start`, `center`,
 * `end`, `bottom-start`, `bottom`, `bottom-end`. The first block sets the size of the place, and the others sit over it at the
 * spot their slot names. Blocks drawn later are on top. Reading order is the order the blocks were given.
 */
export class IrLayer extends IrBlock {
  static readonly observedAttributes = [] as const;

  #watch: MutationObserver | undefined;

  protected override update(): void {
    this.paint('relative grid min-w-0 *:col-start-1 *:row-start-1');
    this.#place();
    if (this.#watch === undefined && typeof MutationObserver === 'function') {
      this.#watch = new MutationObserver(() => this.#place());
      this.#watch.observe(this, { childList: true });
    }
  }

  /** Gives each child the spot its slot names. A child with no slot, or an unknown one, fills the place. */
  #place(): void {
    for (const child of [...this.children]) {
      if (!(child instanceof HTMLElement)) continue;
      const classes = (PLACES[child.dataset['irSlot'] ?? ''] ?? PLACES['fill'] ?? '').split(' ');
      const earlier = (child.dataset['irPlace'] ?? '').split(' ').filter(one => one !== '');
      if (earlier.join(' ') === classes.join(' ')) continue;
      child.classList.remove(...earlier);
      child.classList.add(...classes);
      child.dataset['irPlace'] = classes.join(' ');
    }
  }
}

reflect(IrLayer);
