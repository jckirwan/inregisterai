// A company would import this from the product's package ("@inregister/web/block"). This folder sits beside the product in one repository, so it reaches the same file by path.
import { IrBlock, reflect } from '../../packages/web/src/blocks/base.ts';

/**
 * `ir-wordmark`: the product's name drawn as a mark.
 * Text slots: `name` (required), `stress` (the last part of the name, in the highlight colour) and `line` (the tagline).
 *
 * This block is registered from outside the product, the way a company registers its own.
 *
 * The mark is a printer's register mark: a ring and two crossing lines, drawn from plain boxes in the text colour with
 * the ring in the brand's highlight. It is a picture only, so a screen reader skips it and reads the name and the tagline as one line.
 * Every colour and typeface is a brand setting, so the wordmark follows a brand switch like everything else.
 */
export class IrWordmark extends IrBlock {
  static readonly observedAttributes = ['name', 'stress', 'line'] as const;

  declare name: string;
  declare stress: string;
  declare line: string;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const name = this.getAttribute('name') ?? '';
    if (name === '') this.dataset.irMissing = 'name';
    else delete this.dataset.irMissing;

    const whole = this.wrap('div');
    whole.className = 'ir:flex ir:items-center ir:gap-ir-3 ir:text-ir-ink';
    whole.replaceChildren(this.#mark(), this.#words(name, this.getAttribute('stress') ?? '', this.getAttribute('line') ?? ''));
  }

  /** The register mark, drawn from plain boxes: a ring, and two lines that cross at its centre. */
  #mark(): HTMLSpanElement {
    const mark = document.createElement('span');
    mark.setAttribute('aria-hidden', 'true');
    mark.className = 'ir:relative ir:size-9 ir:flex-none';
    const ring = document.createElement('span');
    ring.className = 'ir:absolute ir:inset-[18%] ir:rounded-full ir:border-[length:calc(var(--rule-width)*3)] ir:border-ir-mark-surface';
    const down = document.createElement('span');
    down.className = 'ir:absolute ir:inset-y-0 ir:start-1/2 ir:w-0.5 ir:-translate-x-1/2 ir:bg-current';
    const across = document.createElement('span');
    across.className = 'ir:absolute ir:inset-x-0 ir:top-1/2 ir:h-0.5 ir:-translate-y-1/2 ir:bg-current';
    mark.append(ring, down, across);
    return mark;
  }

  #words(name: string, stress: string, line: string): HTMLSpanElement {
    const words = document.createElement('span');
    words.className = 'ir:flex ir:min-w-0 ir:flex-col ir:gap-1';
    const title = document.createElement('span');
    title.className = 'ir-type-heading ir:text-ir-size-heading ir:leading-none ir:text-ir-ink';
    title.append(name);
    if (stress !== '') {
      const set = document.createElement('span');
      set.className = 'ir:text-ir-mark-surface';
      set.textContent = stress;
      title.append(set);
    }
    words.append(title);
    if (line !== '') {
      const tag = document.createElement('span');
      // A space before the tagline, kept for a screen reader and for copied text. The flex column hides it on screen.
      tag.className = 'ir:font-ir-body ir:text-ir-size-small ir:uppercase ir:tracking-wider ir:text-ir-muted';
      tag.textContent = ` ${line}`;
      words.append(tag);
    }
    return words;
  }
}

reflect(IrWordmark);
