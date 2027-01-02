import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { registeredPictures } from './pictures.ts';
import { paint, shape } from './svg.ts';

/** How far the mark leans, in degrees, by name. */
const ANGLES = { rising: -22, steep: -45, level: 0, falling: 22 } as const;

/** The room round each mark, in ems: across beside its words, and down for each line. */
const SPACINGS = { close: [2, 5], normal: [4, 8], wide: [10, 13] } as const;

/**
 * `ir-watermark`: words tilted and repeated over all the room it is given, such as "Draft" behind a page. Props: `angle`, `spacing`,
 * `size`, `weight`, `face`, `picture`. Text slots: `words` (required) and `more`, a second line. Put it first in a layer, behind
 * what it marks.
 *
 * It is decoration: a screen reader passes over it, a pointer goes through it, and it cannot be selected. What the mark means
 * is said in text too. Its ink is the brand's `--watermark-ink`, which is held faint enough for the words over it to be read.
 * `--watermark-picture-strength` says how strongly its picture is drawn.
 * One pattern fills any height, so nothing is measured.
 */
export class IrWatermark extends IrBlock {
  static readonly observedAttributes = ['words', 'more', 'angle', 'spacing', 'size', 'weight', 'face', 'picture'] as const;

  declare words: string;
  declare more: string;
  declare angle: string;
  declare spacing: string;
  declare picture: string;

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
    const size = this.space(['size']) || 'ir:text-ir-size-body';
    svg.setAttribute('class', `ir:absolute ir:inset-0 ir:w-full ir:h-full ir:font-ir-body ${size} ${this.space(['weight'])} ${this.space(['face'])}`.trim());
    const lines = [words, this.getAttribute('more') ?? ''].filter(line => line !== '');
    // A registered picture is drawn above the words, as faint as they are.
    const named = this.getAttribute('picture') ?? '';
    const drawn = named === '' ? undefined : registeredPictures(named, this.language(), '');
    const source = drawn !== undefined && 'pictures' in drawn ? (drawn.pictures[0]?.getAttribute('src') ?? '') : '';
    const [across, down] = SPACINGS[this.choice('spacing', ['close', 'normal', 'wide'] as const, 'normal')];
    const tall = source === '' ? 0 : 4;
    // A tile is as wide as its words ask, in the letters' own size, so longer words do not run into each other.
    const longest = Math.max(...lines.map(line => line.length));
    const tile = shape('pattern', { id: this.#id, width: `${Math.round(longest * 0.6 + across)}em`, height: `${down + (lines.length - 1) * 1.25 + tall}em`, patternUnits: 'userSpaceOnUse' });
    const middle = shape('svg', { x: '50%', y: '50%' });
    middle.style.setProperty('overflow', 'visible');
    const turned = shape('g', { transform: `rotate(${ANGLES[this.choice('angle', ['rising', 'steep', 'level', 'falling'] as const, 'rising')]})` });
    if (source !== '') {
      const image = shape('image', { href: source, x: '-2em', y: `-${tall + 0.5}em`, width: '4em', height: `${tall}em` });
      image.style.setProperty('opacity', 'var(--watermark-picture-strength)');
      turned.append(image);
    }
    lines.forEach((line, index) => {
      const text = paint(shape('text', { 'text-anchor': 'middle', 'dominant-baseline': 'middle', y: `${(index - (lines.length - 1) / 2) * 1.25}em` }), 'var(--watermark-ink)');
      text.textContent = line;
      turned.append(text);
    });
    middle.append(turned);
    tile.append(middle);
    const defs = shape('defs');
    defs.append(tile);
    svg.append(defs, shape('rect', { width: '100%', height: '100%', fill: `url(#${this.#id})` }));
    this.replaceChildren(svg);
  }
}

reflect(IrWatermark);
