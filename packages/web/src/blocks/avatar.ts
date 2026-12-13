import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

/** The shape (round, square) is the brand's `--radius-avatar`. */
const FRAME = 'ir:shrink-0';

/**
 * `ir-avatar`: a person's picture, or their initials. Props: `src`, `fill`, `round`, `width`. Text slots: `name` (required), `initials`.
 *
 * The name is what a screen reader says. With no name nothing is drawn. With no picture, or a picture that
 * does not load, the initials are shown. With no initials either, a person symbol is shown.
 */
export class IrAvatar extends IrBlock {
  static readonly observedAttributes = ['name', 'initials', 'src', 'fill', 'round', 'width'] as const;

  declare name: string;
  declare initials: string;
  declare src: string;
  declare fill: string;
  declare round: string;
  declare width: string;

  /** The size and corner of the picture: the brand's avatar, unless a step of `width` or `round` is given. */
  #frame(): string {
    return `${FRAME} ${this.hasAttribute('width') ? `ir:aspect-square ${this.looks(['width'])}` : 'ir:size-ir-avatar'} ${this.hasAttribute('round') ? this.looks(['round']) : 'ir:rounded-ir-avatar'}`;
  }

  #standIn(name: string): void {
    const box = document.createElement('span');
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', name);
    box.className = `${this.#frame()} ir:inline-flex ir:items-center ir:justify-center ir:select-none ir:bg-ir-avatar-surface ir:font-ir-body ir:text-ir-size-small ir:font-medium ir:leading-none ir:text-ir-avatar-ink ${this.looks(['fill'])}`;
    const initials = this.getAttribute('initials') ?? '';
    if (initials === '') box.append(drawIcon('person'));
    else box.textContent = initials;
    this.replaceChildren(box);
  }

  protected override update(): void {
    const name = this.getAttribute('name') ?? '';
    if (name === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'name';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('ir:inline-block ir:align-middle');
    const src = this.getAttribute('src') ?? '';
    if (src === '') {
      this.#standIn(name);
      return;
    }
    const picture = document.createElement('img');
    picture.alt = name;
    picture.className = `${this.#frame()} ir:block ir:object-cover`;
    picture.addEventListener('error', () => this.#standIn(name));
    picture.src = src;
    this.replaceChildren(picture);
  }
}

reflect(IrAvatar);
