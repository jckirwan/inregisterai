import { IrBlock, reflect } from './base.ts';
import { BADGE_LOOK, TONE_LOOK, badgeSteps } from './badge.ts';

/** How tall a tag is at a density step: a brand setting each. */
const HEIGHTS = {
  compact: 'ir:min-h-[var(--tag-height-compact,1.25rem)]',
  roomy: 'ir:min-h-[var(--tag-height-roomy,2rem)]',
} as const;

/**
 * `ir-tag`: a label. Settings: `fill`, `wash`, `outline`, `tone`, `size`, `tracking`, `leading`, `face`, `weight`, `round`, `edge`, `paddinginline`, `paddingblock`.
 * With `fill` it is filled with a data colour and its own words colour. With `tone` and no fill, its words and edge are drawn
 * in that step of the brand's tones on the surface behind it, where every tone is held readable.
 * With `edge: none` a filled tag has no edge: its data fill is held at 3:1 against the page, so the fill marks it. The check
 * allows it only with a fill (IR136), and the block keeps the edge without one.
 * Text slot: `label`. Slot: `end` (its children), taken once and drawn inside the tag after the words. Children: `stable`.
 *
 * The tag draws no control of its own (0053, 0064). A tag that can be removed is the `removable-tag` recipe: an icon button
 * in the end slot that raises `remove`. With something at the end the room is at the start only, so the button sits close.
 */
export class IrTag extends IrBlock {
  static readonly observedAttributes = ['label', 'fill', 'wash', 'outline', 'tone', 'size', 'face', 'weight', 'round', 'edge', 'paddinginline', 'paddingblock', 'tracking', 'leading', 'washedge', 'density', 'disabled', 'reason', 'case'] as const;

  declare label: string;
  declare density: string;
  declare disabled: string;
  declare reason: string;
  declare case: string;
  declare fill: string;
  declare wash: string;
  declare outline: string;
  declare tone: string;
  declare size: string;
  declare face: string;
  declare weight: string;
  declare round: string;
  declare edge: string;
  declare paddinginline: string;
  declare paddingblock: string;
  declare tracking: string;
  declare leading: string;

  /** What the page put inside the block, taken once: drawn after the words. */
  #extras: ChildNode[] | undefined;

  /** What the page put inside the block. A tag drawn on a server already holds its span: what is after its words there is the page's. */
  #given(): ChildNode[] {
    const drawn = this.querySelector(':scope > span');
    if (drawn === null) return [...this.childNodes];
    return this.pagesOwn([...drawn.childNodes].slice(1));
  }

  protected override update(): void {
    this.paint('ir:inline-block ir:align-middle');
    this.#extras ??= this.#given();
    const tag = this.inner('span');
    const ended = this.#extras.length > 0;
    // Room at the ends: a step when the page gives one, else step 2 at the start, and at the end too when nothing is at the end.
    // A step of room at the ends counts the edge as part of it, so a tag with an edge and one without are as wide.
    const side = this.scaleStep('paddinginline', '') === '' ? '' : `ir-tagpadding-${this.scaleStep('paddinginline', '')} ir:px-[calc(var(--ir-tag-padding)-var(--badge-border-width))]`;
    const inline = this.scaleStep('paddinginline', '') !== '' ? '' : ended ? 'ir:ps-ir-2' : 'ir:px-ir-2';
    // A fill brings its own words colour, so a tone counts only with no fill.
    const tone = this.scaleStep('fill', '') === '' ? this.looks(['tone']) : '';
    const filled = this.scaleStep('fill', '') !== '';
    // No edge only where a data fill, held at 3:1 against the page, still marks the tag.
    const edgeless = filled && this.choice('edge', ['line', 'none'] as const, 'line') === 'none';
    const frame = edgeless ? BADGE_LOOK.replace('ir:ir-frame-badge ', '') : BADGE_LOOK;
    const tight = this.scaleStep('leading', '') === '' ? '' : this.looks(['leading']);
    const look = tone === '' ? `${(tight === '' ? frame : frame.replace('ir:leading-none', ''))} ${this.looks(['fill', 'wash', 'outline'])}${this.flag('washedge') ? ' ir-washedge' : ''}` : `${TONE_LOOK} ${tone} ${this.looks(['outline'])}`;
    tag.className = `${look} ${badgeSteps(name => (name === 'paddinginline' ? '' : this.scaleStep(name, '')), 'ir:min-h-(--tag-height)')} ${side} ${this.looks(['tracking'])} ${this.letterCase()} ${this.flag('disabled') ? 'ir-tag-off' : ''} ${tight} ${ended ? 'ir-tag-ended' : ''} ir:inline-flex ir:items-center ir:gap-ir-1 ir:whitespace-nowrap ${inline}`.replace(/\s+/g, ' ').trim();
    const density = this.choice('density', ['compact', 'regular', 'roomy'] as const, 'regular');
    if (density !== 'regular') tag.className = tag.className.replace('ir:min-h-(--tag-height)', HEIGHTS[density]);
    const words = document.createElement('span');
    this.setText(words, this.getAttribute('label') ?? '');
    this.fillWith(tag, [words, ...this.#extras]);
  }
}

reflect(IrTag);
