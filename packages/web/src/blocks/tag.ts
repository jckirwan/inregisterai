import { IrBlock, reflect } from './base.ts';
import { BADGE_LOOK, badgeSteps } from './badge.ts';
import { drawIcon } from './icons.ts';

/** A tag in a step of the brand's tones: the badge's shape and type, with its words and edge in the tone and no fill. */
const TONE_LOOK = 'ir:ir-frame-badge-tone ir:ir-type-badge ir:leading-none';

/**
 * `ir-tag`: a label, which may be removed. Settings: `fill`, `wash`, `outline`, `tone`, `size`, `tracking`, `leading`, `face`, `weight`, `round`, `edge`, `paddinginline`, `paddingblock`, `tap`.
 * With `fill` it is filled with a data colour and its own words colour. With `tone` and no fill, its words and edge are drawn
 * in that step of the brand's tones on the surface behind it, where every tone is held readable.
 * With `edge: none` a filled tag has no edge: its data fill is held at 3:1 against the page, so the fill marks it. The check
 * allows it only with a fill (IR136), and the block keeps the edge without one.
 * Text slots: `label`, `removelabel`. Event: `remove`.
 *
 * With `removelabel` the tag draws a remove button. The button shows only a symbol, so `removelabel` is what a screen
 * reader says for it. Without it the tag is a plain filled label, with even room at both ends. The tag does not take
 * itself away: the page ties `remove` to a named action, and then the check asks for `removelabel` (IR216).
 *
 * The button is 1.5rem square, so a tag with one is a little taller than a badge. That keeps the target at the size
 * WCAG 2.5.8 asks for. With `tap`, a step of the tap scale, the button is at least that step's size each way instead.
 */
export class IrTag extends IrBlock {
  static readonly observedAttributes = ['label', 'removelabel', 'fill', 'wash', 'outline', 'tone', 'size', 'face', 'weight', 'round', 'edge', 'paddinginline', 'paddingblock', 'tap', 'tracking', 'leading'] as const;

  declare label: string;
  declare removelabel: string;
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
  declare tap: string;
  declare tracking: string;
  declare leading: string;

  protected override update(): void {
    this.paint('ir:inline-block ir:align-middle');
    const tag = this.inner('span');
    const spoken = this.getAttribute('removelabel') ?? '';
    // Room at the ends: a step when the page gives one, else step 2 at the start, and at the end too when there is no button.
    // A step of room at the ends counts the edge as part of it, so a tag with an edge and one without are as wide.
    const side = this.scaleStep('paddinginline', '') === '' ? '' : `ir-tagpadding-${this.scaleStep('paddinginline', '')} ir:px-[calc(var(--ir-tag-padding)-var(--badge-border-width))]`;
    const inline = this.scaleStep('paddinginline', '') !== '' ? '' : spoken === '' ? 'ir:px-ir-2' : 'ir:ps-ir-2';
    // A fill brings its own words colour, so a tone counts only with no fill.
    const tone = this.scaleStep('fill', '') === '' ? this.looks(['tone']) : '';
    const filled = this.scaleStep('fill', '') !== '';
    // No edge only where a data fill, held at 3:1 against the page, still marks the tag.
    const edgeless = filled && this.choice('edge', ['line', 'none'] as const, 'line') === 'none';
    const frame = edgeless ? BADGE_LOOK.replace('ir:ir-frame-badge ', '') : BADGE_LOOK;
    const tight = this.scaleStep('leading', '') === '' ? '' : this.looks(['leading']);
    const look = tone === '' ? `${(tight === '' ? frame : frame.replace('ir:leading-none', ''))} ${this.looks(['fill', 'wash', 'outline'])}` : `${TONE_LOOK} ${tone}`;
    tag.className = `${look} ${badgeSteps(name => (name === 'paddinginline' ? '' : this.scaleStep(name, '')), 'ir:min-h-(--tag-height)')} ${side} ${this.looks(['tracking'])} ${tight} ir:inline-flex ir:items-center ir:gap-ir-1 ir:whitespace-nowrap ${inline}`.replace(/\s+/g, ' ').trim();
    const words = document.createElement('span');
    this.setText(words, this.getAttribute('label') ?? '');
    tag.replaceChildren(words);
    if (spoken === '') return;
    // The remove button is a control, so it is not on paper (0032); the tag's words are.
    const button = document.createElement('button');
    button.type = 'button';
    button.className =
      `ir:ir-focus ir:ir-motion-colour ir:inline-flex ir:print:hidden ${this.scaleStep('tap', '') === '' ? 'ir:size-6' : 'ir:min-h-ir-tap ir:min-w-ir-tap'} ir:shrink-0 ir:cursor-pointer ir:items-center ir:justify-center ir:rounded-ir-control ${tone === '' ? 'ir:text-ir-badge-ink' : 'ir:text-current'} ir:hover:bg-[color-mix(in_oklab,currentColor_16%,transparent)] ir:[&_[data-ir-icon]]:size-(--badge-icon-size)`;
    button.setAttribute('aria-label', spoken);
    button.append(drawIcon('close'));
    button.addEventListener('click', () => this.raise('remove', {}));
    tag.append(button);
  }
}

reflect(IrTag);
