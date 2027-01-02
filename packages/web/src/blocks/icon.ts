import { inline } from './inline.ts';
import { ownValue } from '../own.ts';
import { IrBlock, reflect } from './base.ts';
import { CARD_HOVERS, CARD_HOVER_CLASSES } from './card-hover.ts';
import { drawIcon, stepIcon } from './icons.ts';
import { ownToneClass } from './panel.ts';

const TONES = ['none', 'info', 'success', 'warning', 'danger'] as const;

/**
 * What each tone looks like (0055): the product's symbol for it, drawn from the brand's set, and its colour, a brand setting.
 * A tone is never shown by colour alone, so each has its own symbol.
 */
const TONE_LOOK: Readonly<Record<Exclude<(typeof TONES)[number], 'none'>, { readonly icon: string; readonly colour: string }>> = {
  info: { icon: 'info', colour: 'ir:text-ir-muted' },
  success: { icon: 'check', colour: 'ir:text-(--color-success)' },
  warning: { icon: 'warning', colour: 'ir:text-(--color-warning)' },
  danger: { icon: 'close', colour: 'ir:text-ir-danger' },
};

const TURNS: Readonly<Record<string, string>> = { quarter: 'ir:rotate-90', half: 'ir:rotate-180', 'three-quarters': 'ir:rotate-270' };
/** The thickness steps, each a share of the brand's --icon-line. A step a site added is a length, and is the line itself. */
const LINES: Readonly<Record<string, string>> = { hairline: 'ir-icon-line-hairline', thin: 'ir-icon-line-thin', regular: '', thick: 'ir-icon-line-thick', heavy: 'ir-icon-line-heavy' };

/**
 * `ir-icon`: a small symbol. Props: `name`, `tone`, `iconsize`, `icontone`, `framed`, `wash`, `fill`, `cardhover`. Text slot: `label`, for an icon that carries meaning.
 *
 * With a label, a screen reader says the label. Without one the icon is decoration and is hidden from screen readers.
 * The symbol is drawn in the colour of the text around it. With `framed`, it sits in a soft square or circle.
 * With `tone` it is drawn in that tone's colour, and with no `name` it draws the tone's own symbol, as an alert leads with one.
 * `iconsize` and `icontone` are steps of the icon and tone scales for this one use: a smaller symbol, or one in a quieter colour such as the muted tone. A step of the tone scale is held readable on the brand's surfaces.
 */
export class IrIcon extends IrBlock {
  static readonly observedAttributes = ['label', 'name', 'tone', 'iconsize', 'icontone', 'framed', 'wash', 'fill', 'cardhover', 'washedge', 'boxwidth', 'round', 'motion', 'turn', 'thickness'] as const;

  declare label: string;
  declare name: string;
  declare tone: string;
  declare iconsize: string;
  declare icontone: string;
  declare framed: string;
  declare fill: string;
  declare cardhover: string;
  declare motion: string;
  declare turn: string;
  declare line: string;

  /** The symbol last drawn, so one that changes can turn in. */
  #drawn: string | undefined;

  protected override update(): void {
    const tone = this.choice('tone', TONES, 'none');
    const look = tone === 'none' ? undefined : TONE_LOOK[tone];
    // With cardhover the icon reacts when the card it sits in is hovered or has focus inside it.
    this.paint(`ir:inline-block ir:shrink-0 ir:leading-none ${CARD_HOVER_CLASSES[this.choice('cardhover', CARD_HOVERS, 'none')]} ${look?.colour ?? ''}`);
    const box = this.inner('span');
    // A framed icon sits in a soft square or circle (the brand's avatar shape), the way a feature or an empty page shows its symbol.
    // `wash` is a soft or an action fill and `fill` a full data colour, each with a colour of its own for the symbol.
    const filled = this.looks(['wash', 'fill']);
    const edge = this.flag('washedge') ? 'ir-washedge ir:box-border' : '';
    // The corner of the frame for this one use, else the avatar shape. Its size is the brand's frame size, or boxwidth below.
    const corner = this.space(['round']) || 'ir:rounded-ir-avatar';
    box.className = this.getAttribute('framed') === 'true' ? `ir:inline-flex ir:size-(--icon-frame-size) ir:items-center ir:justify-center ${corner} ir:align-middle ${filled === '' ? 'ir:bg-ir-highlight ir:text-ir-ink' : `${filled} ${ownToneClass(this.scaleStep('wash', ''))} ${edge} ir:[print-color-adjust:exact]`}` : 'ir:inline-flex ir:align-middle';
    // A step of the extent scale is the frame's size for this one use (0206), in place of the brand's --icon-frame-size.
    const own = this.getAttribute('framed') === 'true' ? this.space(['boxwidth']) : '';
    if (own !== '') box.classList.add(own);
    if (own !== '' || box.hasAttribute('style')) inline(box, { 'inline-size': own === '' ? '' : 'var(--ir-box-width)', 'block-size': own === '' ? '' : 'var(--ir-box-width)' });
    const label = this.getAttribute('label') ?? '';
    this.pass(box, 'role', label === '' ? null : 'img');
    this.pass(box, 'aria-label', label);
    // What moves, how far it is turned and how thick its lines are, each a named step (0201).
    const motion = this.getAttribute('motion') ?? '';
    const turned = TURNS[this.getAttribute('turn') ?? ''] ?? '';
    const step = this.scaleStep('thickness', '');
    const line = step === '' ? '' : (ownValue(LINES, step) ?? `ir-icon-line-own ${this.space(['thickness'])}`);
    const name = this.getAttribute('name') || look?.icon || 'info';
    const swapped = motion === 'swap' && this.#drawn !== undefined && this.#drawn !== name;
    this.#drawn = name;
    box.className += `${motion === 'spin' ? ' ir:motion-safe:ir-turning' : motion === 'pulse' ? ' ir:ir-beating' : swapped ? ' ir:ir-swap-in' : ''}${turned === '' ? '' : ` ${turned}`}${line === '' ? '' : ` ${line}`}`;
    this.fillWith(box, [stepIcon(drawIcon(name), this.scaleStep('iconsize', ''), this.scaleStep('icontone', ''))]);
  }
}

reflect(IrIcon);
