// A company would import this from the product's package ("@inregister/web/block"). This folder sits beside the product in one repository, so it reaches the same file by path.
import { IrBlock, reflect } from '../../packages/web/src/blocks/base.ts';

const KINDS = ['architecture', 'design', 'contract'] as const;

/** A value that is `from` when the picture is out of line and `to` when it is in register. */
const mix = (from: string, to: string): string => `calc(${from} * (1 - var(--ir-m)) + ${to} * var(--ir-m))`;
/** Shown when out of line, gone when in register. And the other way round. */
const WAS = 'calc(1 - var(--ir-m) * 2.2)';
const NOW = 'calc(var(--ir-m) * 2.2 - 1.2)';

/** A plain box with classes. */
function box(tag: 'div' | 'span', classes: string): HTMLElement {
  const made = tag === 'div' ? document.createElement('div') : document.createElement('span');
  made.className = classes;
  return made;
}

/**
 * Twelve buttons as twelve screens drew them. Corner radius, a turn of the brand's button colour, size of the words,
 * weight, width of the padding and spacing of the letters. In register, every one is the first.
 */
const PILLS: readonly (readonly [number, number, number, number, number, number])[] = [
  [4, 0, 17, 600, 20, 0],
  [999, 18, 14, 800, 16, 0.04],
  [0, 300, 18, 500, 26, 0],
  [6, 0, 15, 600, 14, 0],
  [999, 200, 17, 700, 22, 0],
  [2, 0, 13, 700, 12, 0],
  [10, 340, 19, 900, 22, 0],
  [3, 30, 16, 400, 16, 0],
  [9, 350, 15, 700, 18, 0],
  [3, 150, 17, 600, 20, 0],
  [999, 0, 17, 700, 30, 0.08],
  [5, 60, 17, 700, 20, 0],
];

/** One pricing section, built three ways. Each part: left, top, width and height, in hundredths of its frame. */
const REBUILDS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[6, 8, 50, 9], [6, 24, 26, 46], [36, 24, 26, 46], [66, 24, 28, 46], [6, 78, 30, 12]],
  [[18, 6, 64, 12], [8, 26, 84, 14], [8, 44, 84, 14], [8, 62, 84, 14], [56, 82, 36, 11]],
  [[6, 10, 34, 9], [6, 26, 40, 24], [50, 26, 44, 52], [6, 54, 40, 24], [50, 82, 44, 10]],
];
/** The same section as the shared block draws it. */
const AGREED: readonly (readonly [number, number, number, number])[] = [[8, 8, 44, 10], [8, 26, 26, 44], [37, 26, 26, 44], [66, 26, 26, 44], [8, 78, 26, 12]];

/**
 * `ir-drift-picture`: a picture of one kind of drift going from out of line to in register, as it is scrolled into view.
 * Prop: `kind` (architecture, design or contract).
 * Text slots: `label` (what the picture shows, for a screen reader), `was` and `now` (its two captions: out of line, and in register), and
 * `words` (the words inside the picture, separated by upright bars).
 *
 * This block is registered from outside the product, the way a company registers its own.
 *
 * It is a picture, not a control. Everything in it is a plain box filled with the brand's settings. One number, from
 * 0 to 1, drives every part that moves. A person who asked for less motion sees the picture as it ends.
 */
export class IrDriftPicture extends IrBlock {
  static readonly observedAttributes = ['kind', 'label', 'was', 'now', 'words'] as const;

  declare kind: string;
  declare label: string;
  declare was: string;
  declare now: string;
  declare words: string;

  #watch: IntersectionObserver | undefined;

  disconnectedCallback(): void {
    this.#watch?.disconnect();
    this.#watch = undefined;
  }

  protected override update(): void {
    const kind = this.choice('kind', KINDS, 'design');
    this.paint('ir:block ir:min-w-0');
    this.setAttribute('role', 'img');
    this.pass(this, 'aria-label', this.getAttribute('label'));
    const words = (this.getAttribute('words') ?? '').split('|').map(word => word.trim());

    const stage = box('div', 'ir:relative');
    if (kind === 'design') this.#design(stage, words);
    else if (kind === 'architecture') this.#architecture(stage);
    else this.#contract(stage, words);

    // The two captions share one line. One fades as the other arrives.
    const captions = box('div', 'ir:relative ir:mt-ir-3 ir:font-ir-code ir:text-ir-size-small ir:text-ir-muted');
    const before = box('span', 'ir:block');
    before.textContent = this.getAttribute('was') ?? '';
    before.style.opacity = WAS;
    const after = box('span', 'ir:absolute ir:inset-0 ir:block');
    after.textContent = this.getAttribute('now') ?? '';
    after.style.opacity = NOW;
    captions.append(before, after);
    this.replaceChildren(stage, captions);
    this.#move();
  }

  /** Ties the one number to how far the picture has been scrolled into view. */
  #move(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (CSS.supports('animation-timeline', 'view()')) {
      this.style.animation = 'ir-morph linear both';
      this.style.setProperty('animation-timeline', 'view()');
      this.style.setProperty('animation-range', 'entry 55% cover 52%');
      return;
    }
    // A browser that cannot follow scrolling plays it once, when the picture comes into view.
    // A page drawn ahead holds the way for a browser that can.
    this.style.removeProperty('animation');
    this.style.setProperty('--ir-m', '0');
    this.#watch?.disconnect();
    this.#watch = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        this.style.animation = 'ir-morph 1.6s var(--ir-spring) both';
        this.#watch?.disconnect();
      },
      { threshold: 0.5 },
    );
    this.#watch.observe(this);
  }

  #design(stage: HTMLElement, words: readonly string[]): void {
    stage.className = 'ir:grid ir:grid-cols-3 ir:items-center ir:justify-items-center ir:gap-ir-4 ir:bg-ir-surface ir:p-ir-5 ir:ir-frame-card ir:@md:grid-cols-4';
    const agreed = PILLS[0] ?? [4, 0, 17, 600, 20, 0];
    PILLS.forEach(([radius, turn, size, weight, pad, spacing], index) => {
      const pill = box('span', 'ir:relative ir:inline-grid ir:max-w-full ir:place-items-center ir:whitespace-nowrap ir:bg-ir-button-surface ir:font-ir-body ir:text-ir-button-ink');
      pill.style.borderRadius = mix(`${radius}px`, `${agreed[0]}px`);
      pill.style.filter = `hue-rotate(${mix(`${turn}deg`, '0deg')})`;
      pill.style.fontSize = mix(`${size}px`, `${agreed[2]}px`);
      pill.style.fontWeight = mix(String(weight), String(agreed[3]));
      pill.style.paddingInline = mix(`${pad}px`, `${agreed[4]}px`);
      pill.style.paddingBlock = 'var(--button-padding-block)';
      pill.style.letterSpacing = mix(`${spacing}em`, '0em');
      // The words a screen wrote for itself, and the one word they all become.
      const own = box('span', 'ir:col-start-1 ir:row-start-1 ir:overflow-hidden ir:text-ellipsis');
      own.textContent = words[index] ?? words[0] ?? '';
      own.style.opacity = WAS;
      // A screen's own word gives way as the picture settles, so in register every button is only as wide as the shared word.
      own.style.maxWidth = `min(100%, ${mix('16em', '0em')})`;
      const shared = box('span', 'ir:col-start-1 ir:row-start-1');
      shared.textContent = words[0] ?? '';
      shared.style.opacity = NOW;
      pill.append(own, shared);
      stage.append(pill);
    });
  }

  #architecture(stage: HTMLElement): void {
    stage.className = 'ir:grid ir:grid-cols-3 ir:gap-ir-3';
    for (const rebuild of REBUILDS) {
      const frame = box('div', 'ir:relative ir:aspect-[4/3] ir:bg-ir-surface ir:ir-frame-card');
      rebuild.forEach(([left, top, width, height], index) => {
        const to = AGREED[index] ?? [0, 0, 0, 0];
        const part = box('span', `ir:absolute ${index === 0 ? 'ir:bg-ir-ink' : index === 4 ? 'ir:bg-ir-button-surface' : 'ir:bg-ir-line'}`);
        part.style.left = mix(`${left}%`, `${to[0]}%`);
        part.style.top = mix(`${top}%`, `${to[1]}%`);
        part.style.width = mix(`${width}%`, `${to[2]}%`);
        part.style.height = mix(`${height}%`, `${to[3]}%`);
        frame.append(part);
      });
      stage.append(frame);
    }
  }

  /** Words: three names a page asks for, the name the backend changed one to, and the doorway's own name. */
  #contract(stage: HTMLElement, words: readonly string[]): void {
    stage.className = 'ir:relative ir:grid ir:grid-cols-[1fr_1.1fr_1fr] ir:items-center ir:gap-y-ir-4 ir:bg-ir-surface ir:p-ir-5 ir:ir-frame-card';
    const chip = (text: string): HTMLElement => {
      const made = box('span', 'ir:relative ir:z-10 ir:block ir:bg-ir-surface ir:px-ir-3 ir:py-ir-2 ir:font-ir-code ir:text-ir-size-small ir:text-ir-ink ir:ir-frame-tier');
      made.textContent = text;
      return made;
    };
    for (let row = 0; row < 3; row += 1) {
      const broken = row === 2;
      const link = box('span', `ir:relative ir:block ir:h-[calc(var(--rule-width)*3)] ir:origin-left ${broken ? 'ir:bg-ir-danger' : 'ir:bg-ir-ink'}`);
      if (broken) {
        // The renamed field: its link stops short until the doorway catches it.
        link.style.scale = `${mix('0.42', '1')} 1`;
        link.style.filter = `grayscale(var(--ir-m))`;
      }
      const returned = chip(words[row] ?? '');
      if (broken) {
        const renamed = box('span', 'ir:absolute ir:inset-0 ir:grid ir:place-items-center ir:bg-ir-surface ir:text-ir-danger');
        renamed.textContent = words[3] ?? '';
        renamed.style.opacity = WAS;
        returned.append(renamed);
      }
      stage.append(chip(words[row] ?? ''), link, returned);
    }
    // The one doorway every call goes through. It arrives as the picture comes into register.
    const door = box('span', 'ir:absolute ir:inset-y-ir-3 ir:left-1/2 ir:z-20 ir:grid ir:w-[18%] ir:-translate-x-1/2 ir:place-items-center ir:bg-ir-button-surface ir:font-ir-code ir:text-ir-size-small ir:text-ir-button-ink ir:[writing-mode:vertical-rl]');
    door.textContent = words[4] ?? '';
    door.style.opacity = NOW;
    stage.append(door);
  }
}

reflect(IrDriftPicture);
