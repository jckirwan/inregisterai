import { inline, sizeBox } from './inline.ts';
import { IrBlock, reflect } from './base.ts';
import { HELD_SRC, contentPicture, followBrand, holdOtherBrands, holdPictures, registeredPictures } from './pictures.ts';
import { onceLaidOut, onceWhole } from './once-whole.ts';

export type { ContentPicture } from './pictures.ts';

/** The whole picture at its own size, never cropped, never taller than the screen less a window's room and one row of buttons. */
const FIT_SCREEN = 'ir:mx-auto ir:max-h-[calc(100dvh-var(--space-5)*2-var(--space-3)*3-var(--spacing-ir-tap))] ir:w-auto ir:max-w-full ir:object-contain';

/** A turn and a mirroring move only what is drawn, never the room it keeps. */
const TURNS: Readonly<Record<string, string>> = { quarter: 'ir:rotate-90', half: 'ir:rotate-180', 'three-quarters': 'ir:rotate-270' };
const FLIPS: Readonly<Record<string, string>> = { across: 'ir:-scale-x-100', down: 'ir:-scale-y-100', both: 'ir:-scale-100' };

/** A picture laid on its side stands in the middle of its block, where the turn brings it to fill it. Classes, so saved HTML may hold them. */
const SIDEWAYS = ['ir:absolute', 'ir:start-1/2', 'ir:top-1/2', 'ir:-translate-x-1/2', 'ir:-translate-y-1/2', 'ir:rtl:translate-x-1/2'];

const PLACES = ['center', 'top', 'bottom', 'start', 'end', 'top-start', 'top-end', 'bottom-start', 'bottom-end'] as const;

/**
 * Where a picture sits in its box: a fixed list, not a look. A shaped picture is placed inside its frame (`object-position`);
 * a picture that keeps its own shape and is narrower than its place moves to the start, the middle or the end of the line.
 * Start and end follow the reading direction, so they swap in a language read right to left.
 */
const PLACE_CLASSES: Readonly<Record<(typeof PLACES)[number], { framed: string; line: string }>> = {
  center: { framed: 'ir:object-center', line: 'ir:mx-auto' },
  top: { framed: 'ir:object-top', line: 'ir:mx-auto' },
  bottom: { framed: 'ir:object-bottom', line: 'ir:mx-auto' },
  start: { framed: 'ir:object-left ir:rtl:object-right', line: '' },
  end: { framed: 'ir:object-right ir:rtl:object-left', line: 'ir:ms-auto' },
  'top-start': { framed: 'ir:object-[0%_0%] ir:rtl:object-[100%_0%]', line: '' },
  'top-end': { framed: 'ir:object-[100%_0%] ir:rtl:object-[0%_0%]', line: 'ir:ms-auto' },
  'bottom-start': { framed: 'ir:object-[0%_100%] ir:rtl:object-[100%_100%]', line: '' },
  'bottom-end': { framed: 'ir:object-[100%_100%] ir:rtl:object-[0%_100%]', line: 'ir:ms-auto' },
};

/**
 * `ir-image`: a registered picture or logo, drawn by name, or a picture from content. Props: `name`, `picture`, `fit`,
 * `ratio`, `round`, `width`, `iconsize`, `ring`, `glow`, `backing` (a step of the surface scale) and `padding` (a step of the space scale).
 *
 * The page names the image; the registry says what file it is, how big it is and what it shows. Nothing else about the
 * picture is on the page: no address, no alt text typed in. A brand that has its own picture of the image shows that one:
 * every picture is drawn, and the brand's stylesheet shows the one it has, so a page drawn on a server is right for
 * every brand. Each picture carries its width and height, so the page keeps room for it while it loads. It never grows
 * wider than the space it is in.
 *
 * What a screen reader says is the image's alt text, from the shared words in the page's language. A decorative image has
 * none and is hidden from screen readers. An image that is not registered, or has no alt text in this language, draws nothing.
 * The block raises `load` and `error` when a picture file arrives or fails.
 *
 * In place of `name`, a page may bind `picture` to content: `{ src, alt, width?, height? }` (0031). It is drawn only when its
 * address is `https:` on a host listed in `pictureHosts` in inregister.json and its alt text is not blank. Anything else
 * draws nothing, says why on the console, and marks the block `data-ir-missing`.
 *
 * `maxheight` is a step of the mediaheight scale: a taller picture is cut to it, keeping its width. `place` says where the
 * picture sits in its box (a fixed list), such as `top` for a screenshot cut from the top, or `end` for a logo in a corner.
 *
 * `stretch` lays the picture behind what is beside it or over it, such as the picture side of a card or the back of a layer: it is as
 * tall as that and no taller. `turn` and `flip` turn or mirror what is drawn, and `faded` draws it half seen, such as while it is
 * still being sent; words must say so too.
 *
 * It draws no link of its own (issue 268). A picture that opens its full size is the `linked-image` recipe: an `outside-link`
 * holding an image, pointed at the picture's own file by the `picture-file` helper.
 *
 * `ring` and `glow` draw an edge and a soft light round the picture, each a step the brand sets. With `round: round`
 * they make a round photo with a ring and a glow. They are only looks: what the picture says is in its alt text.
 * `backing` draws one of the brand's surfaces behind the picture, and `padding` leaves room round it, so a dark logo can be read on
 * a dark card (`backing: inverse`). Both sit inside the picture's width and corner.
 * Shaping and these looks work the same for both kinds of picture.
 *
 * With `presses`, a press on the picture raises `press`, and the pointer shows it enlarges; a button beside it does the same for
 * the keyboard. `loads` set to false holds the file back until it turns true, and a picture once loaded stays loaded, so a picture
 * in a shut window costs nothing. With `fitscreen` the whole picture is drawn at its own size, never taller than the screen less
 * the room a window leaves round it and a row of buttons above it.
 */
export class IrImage extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['name', 'picture', 'fit', 'ratio', 'round', 'width', 'maxheight', 'place', 'ring', 'glow', 'backing', 'padding', 'presses', 'loads', 'fitscreen', 'boxwidth', 'boxheight', 'stretch', 'faded', 'turn', 'flip', 'iconsize'] as const;

  declare backing: string;
  declare padding: string;

  declare name: string;
  declare fit: string;
  declare ratio: string;
  declare round: string;
  declare width: string;
  declare ring: string;
  declare glow: string;
  declare maxheight: string;
  declare place: string;
  declare presses: string;
  declare loads: string;
  declare fitscreen: string;
  declare stretch: string;
  declare faded: string;
  declare turn: string;
  declare flip: string;

  #picture: unknown;

  /** A picture from content: `{ src, alt, width?, height? }`, handed in as a property, or as JSON in the attribute (0031). */
  get picture(): unknown {
    if (this.#picture !== undefined) return this.#picture;
    const raw = this.getAttribute('picture');
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return raw;
    }
  }

  set picture(next: unknown) {
    this.#picture = next;
    if (this.isConnected) this.update();
  }

  protected override update(): void {
    // With a shape or a width the picture fills what it is given and is cropped or fitted by `fit`.
    const capped = this.scaleStep('maxheight', '') !== '';
    const boxWidth = this.space(['boxwidth']);
    const boxHeight = this.space(['boxheight']);
    // At a symbol's step the block is a square of that size, and the picture fills it.
    const symbol = this.looks(['iconsize']);
    const shaped = symbol !== '' || this.hasAttribute('ratio') || this.hasAttribute('width') || boxWidth !== '' || boxHeight !== '' || capped;
    const place = this.hasAttribute('place') ? PLACE_CLASSES[this.choice('place', PLACES, 'center')] : { framed: '', line: '' };
    const fit = this.choice('fit', ['cover', 'contain'] as const, 'cover') === 'contain' ? 'ir:object-contain' : 'ir:object-cover';
    // A ring and a glow are drawn together, each read from the brand, so a round photo can have both.
    const halo = this.hasAttribute('ring') || this.hasAttribute('glow') ? 'ir:ir-halo' : '';
    // A backing is one of the brand's surfaces behind the picture, with room round it from the space scale, inside the picture's width.
    const backed = this.hasAttribute('backing') || this.hasAttribute('padding') ? 'ir:box-border' : '';
    const whole = this.flag('fitscreen');
    // Stretched, the picture lies behind what is beside it or over it, and takes that height without giving any of its own.
    const stretched = this.flag('stretch');
    const sized = stretched ? `ir:absolute ir:inset-0 ir:size-full ${fit} ${place.framed}` : whole ? FIT_SCREEN : shaped ? `ir:w-full ${symbol === '' ? '' : 'ir:h-full'} ${fit} ${place.framed}` : `ir:h-auto ${place.line}`;
    const moved = `${TURNS[this.getAttribute('turn') ?? ''] ?? ''} ${FLIPS[this.getAttribute('flip') ?? ''] ?? ''} ${this.flag('faded') ? 'ir:opacity-50' : ''}`;
    // Turned a quarter in a shape, the block keeps the shape and the picture is laid on its side inside it, so a wide picture never
    // turns out over what is beside it.
    const sideways = !stretched && !whole && this.hasAttribute('ratio') && (this.getAttribute('turn') === 'quarter' || this.getAttribute('turn') === 'three-quarters');
    const shape = `${sized} ${this.looks([...(sideways ? [] : ['ratio']), 'round', 'maxheight', 'ring', 'glow', 'backing', 'padding'])} ${halo} ${backed} ${stretched ? '' : boxHeight} ${moved}`.replace(/\s+/g, ' ').trim();
    const raise = (event: 'load' | 'error'): void => this.raise(event, {});
    const fromContent = this.picture !== undefined && !this.hasAttribute('name');
    const drawn = fromContent ? contentPicture(this.picture, shape, raise) : registeredPictures(this.getAttribute('name') ?? '', this.language(), shape, raise);
    if ('missing' in drawn) {
      this.replaceChildren();
      sizeBox(this, false, false);
      this.dataset.irMissing = drawn.missing;
      if ('why' in drawn) console.warn(`InRegisterAi: image left out a picture ${drawn.why}.`);
      return;
    }
    delete this.dataset.irMissing;
    // A stretched picture's host is as tall as its line, and at least a named height where one is given, for a place on its own.
    const behind = stretched ? `ir:relative ir:self-stretch ${boxHeight} ${boxHeight === '' ? '' : 'ir:min-h-(--ir-box-height) ir:!h-auto'}` : '';
    this.paint(`ir:block ir:min-w-0 ${this.looks(['width'])} ${symbol} ${boxWidth} ${behind} ${sideways ? `ir:relative ir:overflow-hidden ${this.looks(['ratio'])}` : ''} ${this.flag('presses') ? 'ir:cursor-zoom-in' : ''}`.replace(/\s+/g, ' ').trim());
    this.#adopt(drawn.pictures.length, raise);
    const shown = this.#keep(drawn.pictures);
    sizeBox(this, boxWidth !== '', false);
    for (const picture of shown) sizeBox(picture, false, boxHeight !== '' && !stretched);
    this.#lay(shown, sideways);
    // The same pictures in the same order are left where they are, so drawing again takes nothing out (issue 184).
    if (shown.length !== this.childNodes.length || shown.some((one, index) => this.childNodes[index] !== one)) this.replaceChildren(...shown);
    if (this.flag('presses') && !this.#pressing) {
      this.#pressing = true;
      this.addEventListener('click', () => {
        if (this.flag('presses')) this.raise('press', {});
      });
    }
    // `loads` false holds the file back. Once it has loaded it stays, so closing the window again changes nothing.
    if (this.hasAttribute('loads')) holdPictures(this, !this.flag('loads'), this.#loaded);
    this.#holdOtherBrands();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // A block drawn off the page could not tell which brand is in force; now it can (issue 134).
    this.#holdOtherBrands();
  }

  disconnectedCallback(): void {
    followBrand(this, undefined);
  }

  /**
   * With a picture for each brand, the pictures the brand in force does not show keep their address back, and follow the brand,
   * so a newly chosen brand's picture loads then (issue 134).
   */
  #holdOtherBrands(): void {
    const branded = this.#pictures.length > 1;
    const again = (): void => holdOtherBrands(this, this.hasAttribute('loads') && !this.flag('loads'));
    // A server's picture that the brand hides asks for no file before the page is laid out (issue 445).
    if (branded && this.isConnected) (this.#served ? onceLaidOut : onceWhole)(this, again);
    followBrand(this, branded ? again : undefined);
  }

  /** Whether the pictures were last laid on their sides. */
  #sideways = false;

  /**
   * Lays each picture on its side, as wide as the block is tall and as tall as it is wide, in the middle, where the turn brings it
   * to fill the block exactly. The block is then measured by its shape alone, so what is inside it does not size it.
   */
  #lay(pictures: readonly HTMLImageElement[], sideways: boolean): void {
    if (!sideways && !this.#sideways) return;
    this.#sideways = sideways;
    const own = !this.hasAttribute('width') && this.space(['boxwidth']) === '';
    // The width it would have taken: the picture's own, where it says one, so a row shares its room as it did before the turn.
    const natural = sideways && own ? (pictures[0]?.getAttribute('width') ?? '') : '';
    inline(this, { 'container-type': sideways ? 'size' : '', 'contain-intrinsic-width': natural === '' ? '' : `${natural}px`, ...(own ? { 'inline-size': sideways && natural === '' ? '100%' : '' } : {}) });
    for (const picture of pictures)
    {
      for (const name of SIDEWAYS) picture.classList.toggle(name, sideways);
      inline(picture, { width: sideways ? '100cqh' : '', height: sideways ? '100cqw' : '', 'max-width': sideways ? 'none' : '' });
    }
  }

  /** Whether the press listener is on. */
  #pressing = false;
  /** The pictures already let load, which are never held again. */
  readonly #loaded = new WeakSet<Element>();

  /** The pictures drawn last time, kept so a redraw changes them and never replaces them (0053). */
  #pictures: HTMLImageElement[] = [];

  /** Whether its pictures are the ones a server drew. */
  #served = false;
  #drew = false;

  /**
   * As it wakes over HTML a server drew, takes the server's pictures as its own, so none is made again and none is asked for twice
   * (issue 443). A picture that came, or failed, before anything could hear it is told of now, once the page hears it.
   */
  #adopt(count: number, raise: (event: 'load' | 'error') => void): void {
    if (this.#drew) return;
    this.#drew = true;
    const there = [...this.childNodes];
    if (there.length !== count || !there.every((one): one is HTMLImageElement => (one as Element).localName === 'img')) return;
    this.#served = true;
    this.#pictures = there;
    for (const picture of there) {
      let told = false;
      for (const event of ['load', 'error'] as const) {
        picture.addEventListener(event, () => {
          told = true;
          raise(event);
        });
      }
      queueMicrotask(() => {
        if (!told && picture.complete && (picture.getAttribute('src') ?? '') !== '') raise(picture.naturalWidth > 0 ? 'load' : 'error');
      });
    }
  }

  /**
   * Gives each kept picture what the fresh one in its place has, and hands back the kept ones. When there are more fresh ones
   * (another picture name, with more brand pictures) the extra fresh ones are added; when fewer, the extra kept ones go. A
   * picture a hidden part is holding (its address in `data-ir-src`) keeps holding it.
   */
  #keep(fresh: HTMLImageElement[]): HTMLImageElement[] {
    const kept = [...this.#pictures.slice(0, fresh.length), ...fresh.slice(this.#pictures.length)];
    this.#pictures = kept;
    kept.forEach((picture, index) => {
      const next = fresh[index];
      if (next === undefined || next === picture) return;
      const held = picture.getAttribute(HELD_SRC);
      for (const name of new Set([...picture.getAttributeNames(), ...next.getAttributeNames()])) {
        if (name === HELD_SRC || (name === 'src' && held !== null && held === next.getAttribute('src') && !picture.hasAttribute('src'))) continue;
        const value = next.getAttribute(name);
        if (value === null) picture.removeAttribute(name);
        else if (picture.getAttribute(name) !== value) picture.setAttribute(name, value);
      }
      const holds = next.getAttribute(HELD_SRC);
      if (held === null || held === next.getAttribute('src') || held === holds) return;
      if (holds === null) picture.removeAttribute(HELD_SRC);
      else picture.setAttribute(HELD_SRC, holds);
    });
    return kept;
  }
}

// `picture` takes an object, so it keeps its own property and is not reflected as a plain attribute.
const ownPicture = Object.getOwnPropertyDescriptor(IrImage.prototype, 'picture');
reflect(IrImage);
if (ownPicture !== undefined) Object.defineProperty(IrImage.prototype, 'picture', ownPicture);
