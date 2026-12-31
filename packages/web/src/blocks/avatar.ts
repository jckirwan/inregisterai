import { inline } from './inline.ts';
import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { fileAddress } from './pictures.ts';

/** The shape (round, square) is the brand's `--radius-avatar`. */
const FRAME = 'ir:shrink-0';

/**
 * `ir-avatar`: a person's picture, or their initials. Props: `src`, `fill`, `round`, `width`, `size`, `weight`, `outline`. Text slots: `name` (required), `initials`.
 *
 * The name is what a screen reader says. With no name nothing is drawn. With no picture, or a picture that
 * does not load or whose address may not be drawn (0031), the initials are shown. With no initials either, a person symbol is shown.
 */
export class IrAvatar extends IrBlock {
  static readonly observedAttributes = ['name', 'initials', 'src', 'fill', 'round', 'width', 'size', 'weight', 'outline', 'boxwidth'] as const;

  declare name: string;
  declare initials: string;
  declare src: string;
  declare fill: string;
  declare round: string;
  declare width: string;
  declare size: string;
  declare weight: string;
  declare outline: string;

  /** The size and corner of the picture: the brand's avatar, unless a step of `width` or `round` is given. */
  #frame(): string {
    const own = this.space(['boxwidth']);
    return `${FRAME} ${own !== '' ? `ir:aspect-square ${own}` : this.hasAttribute('width') ? `ir:aspect-square ${this.looks(['width'])}` : 'ir:size-ir-avatar'} ${this.hasAttribute('round') ? this.looks(['round']) : 'ir:rounded-ir-avatar'}`;
  }

  /** The one element that is the avatar to a screen reader, made once and kept (0053). A picture or the initials go inside it. */
  #box: HTMLSpanElement | undefined;

  /** The width one use names, on each element that is the picture. */
  #size(element: HTMLElement): void {
    // Both ways, not capped by the room: its parent is only as wide as the picture.
    const size = this.space(['boxwidth']) === '' ? '' : 'var(--ir-box-width)';
    inline(element, { 'inline-size': size, 'block-size': size });
  }

  /** Fills the box with the initials, or a person symbol when there are none, on the brand's avatar colours. */
  #standIn(box: HTMLSpanElement): void {
    box.className = `${this.#frame()} ir:inline-flex ir:items-center ir:justify-center ir:select-none ir:border-solid ir:border-(length:--avatar-border-width) ir:border-transparent ir:bg-ir-avatar-surface ir:font-ir-body ${this.hasAttribute('size') ? '' : 'ir:text-ir-size-small'} ${this.hasAttribute('weight') ? '' : 'ir:font-medium'} ir:leading-none ir:text-ir-avatar-ink ${this.looks(['fill', 'size', 'weight', 'outline'])}`;
    const initials = this.getAttribute('initials') ?? '';
    if (initials === '') box.replaceChildren(drawIcon('person'));
    else box.textContent = initials;
  }

  protected override update(): void {
    const name = this.getAttribute('name') ?? '';
    if (name === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'name';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('ir:inline-flex ir:shrink-0 ir:align-middle');
    const box = this.#box ?? document.createElement('span');
    this.#box = box;
    if (box.parentElement !== this) this.replaceChildren(box);
    this.#size(box);
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', name);
    const src = fileAddress('avatar', 'src', this.getAttribute('src'), 'picture');
    if (src === '') {
      this.#standIn(box);
      return;
    }
    // The box carries the name, so the picture inside it says nothing of its own.
    box.className = `${this.#frame()} ir:inline-flex ir:overflow-hidden`;
    const picture = document.createElement('img');
    picture.alt = '';
    picture.className = `${this.#frame()} ir:block ir:object-cover`;
    this.#size(picture);
    picture.addEventListener('error', () => {
      if (picture.parentElement === box) this.#standIn(box);
    });
    picture.src = src;
    box.replaceChildren(picture);
  }
}

reflect(IrAvatar);
