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
    this.paint('block min-w-0');
    const name = this.getAttribute('name') ?? '';
    if (name === '') this.dataset.irMissing = 'name';
    else delete this.dataset.irMissing;

    const whole = this.wrap('div');
    whole.className = 'flex items-center gap-ir-3 text-ir-ink';
    whole.replaceChildren(this.#mark(), this.#words(name, this.getAttribute('stress') ?? '', this.getAttribute('line') ?? ''));
  }

  /** The register mark, drawn from plain boxes: a ring, and two lines that cross at its centre. */
  #mark(): HTMLSpanElement {
    const mark = document.createElement('span');
    mark.setAttribute('aria-hidden', 'true');
    mark.className = 'relative size-9 flex-none';
    const ring = document.createElement('span');
    ring.className = 'absolute inset-[18%] rounded-full border-[3px] border-ir-mark-surface';
    const down = document.createElement('span');
    down.className = 'absolute inset-y-0 start-1/2 w-0.5 -translate-x-1/2 bg-current';
    const across = document.createElement('span');
    across.className = 'absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-current';
    mark.append(ring, down, across);
    return mark;
  }

  #words(name: string, stress: string, line: string): HTMLSpanElement {
    const words = document.createElement('span');
    words.className = 'flex min-w-0 flex-col gap-1';
    const title = document.createElement('span');
    title.className = 'ir-type-heading text-[1.75rem] leading-none text-ir-ink';
    title.append(name);
    if (stress !== '') {
      const set = document.createElement('span');
      set.className = 'text-ir-mark-surface';
      set.textContent = stress;
      title.append(set);
    }
    words.append(title);
    if (line !== '') {
      const tag = document.createElement('span');
      // A space before the tagline, kept for a screen reader and for copied text. The flex column hides it on screen.
      tag.className = 'font-ir-body text-ir-size-small uppercase tracking-[0.14em] text-ir-muted';
      tag.textContent = ` ${line}`;
      words.append(tag);
    }
    return words;
  }
}

reflect(IrWordmark);
