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

/** With `overhang`, a slot at a corner or the middle of a side is moved so its middle sits on that edge, as a count sits on the corner of an icon, and it adds nothing to the size of the layer. Written out whole for the stylesheet builder. */
const OVERHANG: Readonly<Record<string, string>> = {
  top: 'ir:absolute ir:start-1/2 ir:top-0 ir:-translate-x-1/2 ir:-translate-y-1/2 ir:rtl:translate-x-1/2',
  bottom: 'ir:absolute ir:start-1/2 ir:bottom-0 ir:-translate-x-1/2 ir:translate-y-1/2 ir:rtl:translate-x-1/2',
  start: 'ir:absolute ir:start-0 ir:top-1/2 ir:-translate-x-1/2 ir:-translate-y-1/2 ir:rtl:translate-x-1/2',
  end: 'ir:absolute ir:end-0 ir:top-1/2 ir:translate-x-1/2 ir:-translate-y-1/2 ir:rtl:-translate-x-1/2',
  'top-start': 'ir:absolute ir:start-0 ir:top-0 ir:-translate-x-1/2 ir:-translate-y-1/2 ir:rtl:translate-x-1/2',
  'top-end': 'ir:absolute ir:end-0 ir:top-0 ir:translate-x-1/2 ir:-translate-y-1/2 ir:rtl:-translate-x-1/2',
  'bottom-start': 'ir:absolute ir:start-0 ir:bottom-0 ir:-translate-x-1/2 ir:translate-y-1/2 ir:rtl:translate-x-1/2',
  'bottom-end': 'ir:absolute ir:end-0 ir:bottom-0 ir:translate-x-1/2 ir:translate-y-1/2 ir:rtl:-translate-x-1/2',
};

/**
 * `ir-layer`: draws blocks on top of each other in one place. Slots: `fill`, `top-start`, `top`, `top-end`, `start`, `center`,
 * `end`, `bottom-start`, `bottom`, `bottom-end`. The first block sets the size of the place, and the others sit over it at the
 * spot their slot names. Blocks drawn later are on top. Reading order is the order the blocks were given. With `hug` it is as wide as what it holds, and with `width` as wide as a step of the media scale, never wider than its place; with `inset`, every block but the fill stands back from the edge by that step.
 * With `waiting`, the first block in fill is busy and out of reach; a second one in fill covers it, the whole screen with `wholescreen`.
 */
export class IrLayer extends IrBlock {
  static readonly observedAttributes = ['hug', 'width', 'inset', 'overhang', 'circlemarks', 'stretch', 'waiting', 'wholescreen'] as const;

  declare hug: string;
  declare inset: string;
  declare width: string;
  declare overhang: string;
  declare circlemarks: string;
  declare stretch: string;

  /** What had focus inside the content when it was blocked, to give it back to. */
  #held: HTMLElement | undefined;
  /** The content that is blocked now. */
  #blocked: HTMLElement | undefined;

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

  /**
   * While `waiting`, the first thing in fill is busy and out of reach of a pointer, the keyboard and a screen reader. What
   * covers it is placed over it by the page. Focus that was inside waits on the layer and goes back when the wait ends.
   */
  #block(content: HTMLElement | undefined): void {
    const next = this.flag('waiting') ? content : undefined;
    const before = this.#blocked;
    if (before === next) return;
    this.#blocked = next;
    if (next !== undefined) {
      const at = this.ownerDocument.activeElement;
      if (at instanceof HTMLElement && next.contains(at)) {
        this.#held = at;
        this.tabIndex = -1;
        this.focus({ preventScroll: true });
      }
      next.inert = true;
      next.setAttribute('aria-busy', 'true');
      return;
    }
    if (before !== undefined) {
      before.inert = false;
      before.removeAttribute('aria-busy');
    }
    const held = this.#held;
    this.#held = undefined;
    if (held?.isConnected === true && this.ownerDocument.activeElement === this) held.focus({ preventScroll: true });
    this.removeAttribute('tabindex');
  }

  /** Gives each child the spot its slot names. A child with no slot, or an unknown one, fills the place. */
  #place(): void {
    let content: HTMLElement | undefined;
    for (const child of [...this.children]) {
      if (!(child instanceof HTMLElement)) continue;
      const slot = child.dataset['irSlot'] ?? '';
      const across = this.flag('stretch') && (slot === 'top' || slot === 'bottom');
      const placed = PLACES[slot] ?? PLACES['fill'] ?? '';
      // A picture asked to cover, with no shape of its own, is as tall as the layer when something beside it is taller.
      const covers = placed === PLACES['fill'] && child.matches('ir-image[fit=cover]:not([ratio],[maxheight])');
      let over = '';
      if (placed === PLACES['fill']) {
        // The second thing in fill is what covers the first while it waits, over the whole screen when asked.
        if (content === undefined) content = child;
        else if (this.flag('waiting') && this.flag('wholescreen')) over = 'ir:fixed ir:inset-0 ir:ir-layer-dialog';
      }
      // Later slots are drawn over earlier ones, as the card says, even over one that is positioned, such as a stretched picture.
      const lifted = over === '' && !(this.flag('overhang') && slot in OVERHANG) ? 'ir:relative' : '';
      const classes = `${lifted} ${across ? placed.replace('justify-self-center', 'justify-self-stretch') : placed} ${covers ? 'ir:ir-fill-children' : ''} ${this.flag('overhang') ? (OVERHANG[slot] ?? '') : ''} ${over}`.replace(/\s+/g, ' ').trim().split(' ');
      // Not `data-ir-place`, which marks the site's own content (0106): the page drawer leaves alone all that is inside it (issue 449).
      const earlier = (child.dataset['irSpot'] ?? '').split(' ').filter(one => one !== '');
      if (earlier.join(' ') === classes.join(' ')) continue;
      child.classList.remove(...earlier);
      child.classList.add(...classes);
      child.dataset['irSpot'] = classes.join(' ');
    }
    this.#block(content);
  }
}

reflect(IrLayer);
