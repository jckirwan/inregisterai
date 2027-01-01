import { IrBlock, reflect } from './base.ts';
import { inline, sizeBox } from './inline.ts';
import { toneColour } from './bar-look.ts';
import { LEVELS, qrModules } from './qr-encode.ts';
import { paint, shape } from './svg.ts';

/** The light margin round the code, in modules, which a camera needs to find it. */
const QUIET = 4;

/**
 * `ir-qr-code`: a QR code drawn from a value. Props: `value`, `boxwidth`, `faded`, `correction`, `tone`, `ground`. Text slot: `label` (required).
 *
 * It draws one `<svg>` that a screen reader hears as a picture named by the label. The dark and light are the brand's
 * `--qr-ink` and `--qr-paper`, or a `tone` for the dark and one for the `ground`. A named tone is mixed into
 * the brand's code colour or its paper, so it stays dark or pale, in a dark mode too, since a camera reads dark on light. With no label, no value, or a value
 * too long for any code, nothing is drawn.
 */
export class IrQrCode extends IrBlock {
  static readonly observedAttributes = ['label', 'value', 'boxwidth', 'faded', 'correction', 'tone', 'ground'] as const;

  declare label: string;
  declare value: string;
  declare faded: string;
  declare correction: string;
  declare tone: string;
  declare ground: string;

  /** The value last encoded and its path, so a redraw for anything else encodes nothing again. */
  #made: { key: string; size: number; path: string } | undefined;

  #svg: SVGElement | undefined;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    const value = this.getAttribute('value') ?? '';
    const level = this.choice('correction', LEVELS, 'medium');
    const key = `${level} ${value}`;
    if (this.#made?.key !== key) {
      const grid = value === '' ? undefined : qrModules(value, level);
      this.#made = grid === undefined ? undefined : { key, size: grid.length + QUIET * 2, path: pathOf(grid) };
    }
    const made = this.#made;
    if (label === '' || made === undefined) {
      this.replaceChildren();
      sizeBox(this, false, false);
      this.dataset.irMissing = label === '' ? 'label' : 'value';
      return;
    }
    delete this.dataset.irMissing;
    const width = this.space(['boxwidth']);
    this.paint(`ir:block ir:min-w-0 ir:max-w-full ${width}`);
    sizeBox(this, width !== '', false);
    if (width === '') inline(this, { 'inline-size': 'var(--media-thumb)', 'max-inline-size': '' });
    // The drawing a screen reader reads is made once and kept; one a server drew is made anew.
    const svg = (this.#svg ??= shape('svg', { 'shape-rendering': 'crispEdges' }));
    svg.setAttribute('viewBox', `0 0 ${made.size} ${made.size}`);
    for (const name of ['aria-hidden', 'opacity', 'role', 'aria-label']) svg.removeAttribute(name);
    // A faded code is not for reading: it stands behind what says why.
    if (this.flag('faded')) {
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('opacity', '0.12');
    } else {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    }
    svg.setAttribute('class', 'ir:block ir:w-full');
    // A tone is mixed into the brand's own dark or pale, so the two stay far apart and the code reads in every brand.
    const tone = this.scaleStep('tone', '');
    const ground = this.scaleStep('ground', '');
    const ink = tone === '' ? 'var(--qr-ink)' : `color-mix(in oklab, ${toneColour(tone)} 55%, var(--qr-ink))`;
    const paper = ground === '' ? 'var(--qr-paper)' : `color-mix(in oklab, ${toneColour(ground)} 12%, var(--qr-paper))`;
    svg.replaceChildren(paint(shape('rect', { width: made.size, height: made.size }), paper), paint(shape('path', { d: made.path }), ink));
    if (this.firstChild !== svg || this.childNodes.length !== 1) this.replaceChildren(svg);
  }
}

/** One path for every dark module, a run along a row drawn as one piece. */
function pathOf(grid: readonly (readonly boolean[])[]): string {
  let path = '';
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (!row[x]) continue;
      let end = x + 1;
      while (row[end]) end += 1;
      path += `M${x + QUIET} ${y + QUIET}h${end - x}v1h${x - end}z`;
      x = end;
    }
  });
  return path;
}

reflect(IrQrCode);
