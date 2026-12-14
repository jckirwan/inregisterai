import { IrBlock, reflect } from './base.ts';

/** Where each slot puts its blocks. Start and end follow the reading direction. The classes are written out whole so the stylesheet builder can see them. */
const PLACES: Readonly<Record<string, string>> = {
  fill: 'ir:self-stretch ir:justify-self-stretch',
  'top-start': 'ir:self-start ir:justify-self-start ir:m-(--ir-inset)',
  top: 'ir:self-start ir:justify-self-center ir:m-(--ir-inset)',
  'top-end': 'ir:self-start ir:justify-self-end ir:m-(--ir-inset)',
  start: 'ir:self-center ir:justify-self-start ir:m-(--ir-inset)',
  center: 'ir:self-center ir:justify-self-center ir:m-(--ir-inset)',
  end: 'ir:self-center ir:justify-self-end ir:m-(--ir-inset)',
  'bottom-start': 'ir:self-end ir:justify-self-start ir:m-(--ir-inset)',
  bottom: 'ir:self-end ir:justify-self-center ir:m-(--ir-inset)',
  'bottom-end': 'ir:self-end ir:justify-self-end ir:m-(--ir-inset)',
};

/**
 * `ir-layer`: draws blocks on top of each other in one place. Slots: `fill`, `top-start`, `top`, `top-end`, `start`, `center`,
 * `end`, `bottom-start`, `bottom`, `bottom-end`. The first block sets the size of the place, and the others sit over it at the
 * spot their slot names. Blocks drawn later are on top. Reading order is the order the blocks were given. With `hug` it is as wide as what it holds, and with `width` as wide as a step of the media scale, never wider than its place; with `inset`, every block but the fill stands back from the edge by that step.
 */
export class IrLayer extends IrBlock {
  static readonly observedAttributes = ['hug', 'width', 'inset'] as const;

  declare hug: string;
  declare inset: string;
  declare width: string;

  #watch: MutationObserver | undefined;

  protected override update(): void {
    // `hug` makes it as wide as what it holds. `inset` (`--ir-inset`, set by `ir-inset-<step>`) stands what sits at a spot back from the edge.
    this.paint(`ir:relative ir:grid ir:min-w-0 ir:*:col-start-1 ir:*:row-start-1 ${this.hasAttribute('width') ? `${this.space(['width'])} ir:max-w-full` : this.flag('hug') ? 'ir:w-fit ir:max-w-full' : ''} ${this.space(['inset'])}`.trim());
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
