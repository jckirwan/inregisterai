import { inline } from './inline.ts';
import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { fileAddress, registeredPictures } from './pictures.ts';

/** The first letter of the first and of the last word of a name, as a person writes their initials. */
export function initialsOf(name: string, language: string): string {
  const all = name.trim().split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word));
  const picked = all.length > 1 ? [all[0], all[all.length - 1]] : all;
  return picked.map(word => letters(/[\p{L}\p{N}].*/u.exec(word ?? '')?.[0] ?? '', language)[0] ?? '').join('').toLocaleUpperCase(language || undefined);
}

/** The letters of a word as a person counts them: an accent stays with its letter. */
function letters(word: string, language: string): string[] {
  return typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter(language || undefined).segment(word)].map(one => one.segment) : [...word];
}

/** The shape (round, square) is the brand's `--radius-avatar`. */
const FRAME = 'ir:shrink-0';

/**
 * The brand's own size, or with a `size` step and `--avatar-fit` so many times that step's letters, so the circle follows the step
 * (0328). Unset, `--ir-avatar-fit` is invalid and the fallback stands.
 */
const FITTED = 'ir:[--ir-avatar-fit:calc(var(--avatar-fit)*1em)] ir:size-[var(--ir-avatar-fit,var(--avatar-size))]';

/**
 * `ir-avatar`: a person's picture, or their initials. Props: `src`, `fill`, `round`, `width`, `size`, `weight`, `outline`, `ring`, `icon`, `fromname`, `late`, `image`, a registered picture. Text slots: `name` (required), `initials`.
 *
 * The name is what a screen reader says. With no name nothing is drawn. With no picture, or a picture that
 * does not load or whose address may not be drawn (0031), the initials are shown, and they stand there while it loads, unless `late`
 * holds them back. With `image` a registered picture is drawn in it, so the person is named once. With `fromname` they are taken from the name. With no initials, `icon` or a person symbol is shown. It raises
 * `loading`, `load` and `error` for a picture at an address.
 */
export class IrAvatar extends IrBlock {
  static readonly observedAttributes = ['name', 'initials', 'src', 'fill', 'round', 'width', 'size', 'weight', 'outline', 'boxwidth', 'icon', 'fromname', 'late', 'ring', 'image'] as const;

  declare name: string;
  declare initials: string;
  declare src: string;
  declare fill: string;
  declare round: string;
  declare width: string;
  declare size: string;
  declare weight: string;
  declare outline: string;
  declare icon: string;
  declare fromname: string;
  declare late: string;
  declare ring: string;
  declare image: string;

  /** The address whose loading was last said. */
  #asked = '';

  /** The wait before the stand-in of a late avatar, let go when the picture comes or the block is drawn again. */
  #wait: ReturnType<typeof setTimeout> | undefined;

  /** The size and corner of the picture: the brand's avatar, or one fitted to its `size` step, unless a step of `width`, `boxwidth` or `round` says. */
  #frame(): string {
    const own = this.space(['boxwidth']);
    return `${FRAME} ${own !== '' ? `ir:aspect-square ${own}` : this.hasAttribute('width') ? `ir:aspect-square ${this.looks(['width'])}` : this.hasAttribute('size') ? `${FITTED} ${this.looks(['size'])}` : 'ir:size-ir-avatar'} ${this.hasAttribute('round') ? this.looks(['round']) : 'ir:rounded-ir-avatar'}`;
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
    if (this.hasAttribute('ring')) box.className += ` ${this.looks(['ring'])} ir:ir-halo`;
    const initials = this.getAttribute('initials') || (this.flag('fromname') ? initialsOf(this.getAttribute('name') ?? '', this.language()) : '');
    const count = letters(initials, this.language()).length;
    // More than two letters shrink to the circle's width: the box is then the measure they are sized by.
    inline(box, { 'container-type': count > 2 ? 'inline-size' : '' });
    if (initials === '') box.replaceChildren(drawIcon(this.getAttribute('icon') || 'person'));
    else if (count > 2) {
      const fitted = document.createElement('span');
      fitted.style.fontSize = `min(1em, ${Math.floor(120 / count)}cqi)`;
      fitted.textContent = initials;
      box.replaceChildren(fitted);
    } else box.textContent = initials;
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
    clearTimeout(this.#wait);
    const src = fileAddress('avatar', 'src', this.getAttribute('src'), 'picture');
    if (src === '') {
      this.#standIn(box);
      const named = this.getAttribute('image') ?? '';
      const drawn = named === '' ? undefined : registeredPictures(named, this.language(), `${this.#frame()} ir:object-cover`);
      if (drawn === undefined || !('pictures' in drawn)) return;
      // The box carries the person's name, so the registered picture's own words are left out.
      for (const one of drawn.pictures) {
        one.alt = '';
        this.#size(one);
      }
      box.className = `${this.#frame()} ir:inline-flex ir:overflow-hidden ${this.hasAttribute('ring') ? `${this.looks(['ring'])} ir:ir-halo` : ''}`.trim();
      box.replaceChildren(...drawn.pictures);
      return;
    }
    // The box carries the name, so the picture inside it says nothing of its own.
    const shown = `${this.#frame()} ir:inline-flex ir:overflow-hidden ${this.hasAttribute('ring') ? `${this.looks(['ring'])} ir:ir-halo` : ''}`.trim();
    const picture = document.createElement('img');
    picture.alt = '';
    const drawn = `${this.#frame()} ir:block ir:object-cover`;
    this.#size(picture);
    picture.addEventListener('load', () => {
      if (picture.parentElement !== box) return;
      clearTimeout(this.#wait);
      box.className = shown;
      inline(box, { 'container-type': '' });
      picture.className = drawn;
      box.replaceChildren(picture);
      this.raise('load', {});
    });
    picture.addEventListener('error', () => {
      if (picture.parentElement !== box) return;
      clearTimeout(this.#wait);
      this.#standIn(box);
      this.raise('error', {});
    });
    picture.src = src;
    // Said once for each address, after the page has had its chance to listen.
    if (this.#asked !== src) {
      this.#asked = src;
      if (!picture.complete) queueMicrotask(() => this.raise('loading', {}));
    }
    // Until it comes, the initials stand under it, so the circle is never empty.
    const waiting = (): void => {
      this.#standIn(box);
      box.className += ' ir:relative ir:overflow-hidden';
      picture.className = `${drawn} ir:absolute ir:inset-0`;
      box.append(picture);
    };
    if (picture.complete && picture.naturalWidth > 0) {
      box.className = shown;
      picture.className = drawn;
      box.replaceChildren(picture);
    } else if (this.flag('late')) {
      // A quick connection shows no stand-in at all: it is held back for the brand's `--motion-wait`.
      box.className = shown;
      picture.className = drawn;
      box.replaceChildren(picture);
      const arm = (): void => {
        const wait = Number.parseFloat(getComputedStyle(this).getPropertyValue('--motion-wait')) || 150;
        this.#wait = setTimeout(() => {
          if (picture.parentElement === box && !picture.complete) waiting();
        }, wait);
      };
      // Drawn before it is on the page, it has no brand to read yet, so the wait is read a turn later.
      if (this.isConnected) arm();
      else this.#wait = setTimeout(arm, 0);
    } else waiting();
  }

  disconnectedCallback(): void {
    clearTimeout(this.#wait);
  }
}

reflect(IrAvatar);
