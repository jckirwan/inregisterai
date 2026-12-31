import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { paint, shape } from './svg.ts';

/**
 * `ir-watermark`: words tilted and repeated over all the room it is given, such as "Draft" behind a page. Text slot: `words`
 * (required). Put it first in a layer, behind what it marks.
 *
 * It is decoration: a screen reader passes over it, a pointer goes through it, and it cannot be selected. What the mark means
 * is said in text too. Its ink is the brand's `--watermark-ink`, which is held faint enough for the words over it to be read.
 * One pattern fills any height, so nothing is measured.
 */
export class IrWatermark extends IrBlock {
  static readonly observedAttributes = ['words'] as const;

  declare words: string;

  #id: string | undefined;

  protected override update(): void {
    const words = this.getAttribute('words') ?? '';
    if (words === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'words';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('ir:block ir:relative ir:self-stretch ir:overflow-hidden ir:pointer-events-none ir:select-none ir:min-h-ir-area');
    this.#id ??= nextId('ir-watermark');
    const svg = shape('svg', { 'aria-hidden': 'true', focusable: 'false' });
    svg.setAttribute('class', 'ir:absolute ir:inset-0 ir:w-full ir:h-full ir:font-ir-body ir:text-ir-size-body');
    // A tile is as wide as its words ask, in the letters' own size, so longer words do not run into each other.
    const tile = shape('pattern', { id: this.#id, width: `${Math.round(words.length * 0.6 + 4)}em`, height: '8em', patternUnits: 'userSpaceOnUse' });
    const middle = shape('svg', { x: '50%', y: '50%' });
    middle.style.setProperty('overflow', 'visible');
    const text = paint(shape('text', { 'text-anchor': 'middle', 'dominant-baseline': 'middle', transform: 'rotate(-22)' }), 'var(--watermark-ink)');
    text.textContent = words;
    middle.append(text);
    tile.append(middle);
    const defs = shape('defs');
    defs.append(tile);
    svg.append(defs, shape('rect', { width: '100%', height: '100%', fill: `url(#${this.#id})` }));
    this.replaceChildren(svg);
  }
}

reflect(IrWatermark);
