import { inline, sizeBox } from './inline.ts';
import { IrBlock, reflect } from './base.ts';
import { TIP_LOOK } from './floating.ts';
import { FILLED, FILLING_WASHES, groundClass, tintWords } from './panel.ts';

const EMPHASES = ['normal', 'picked', 'plain', 'dashed', 'overlay', 'menu', 'tip', 'bare', 'raised'] as const;

const EMPHASIS_CLASSES: Readonly<Record<(typeof EMPHASES)[number], string>> = {
  normal: 'ir:ir-frame-card ir:bg-ir-raised',
  picked: 'ir:ir-frame-pick ir:bg-ir-chosen-surface ir:ir-chosen-words ir:ir-chosen-card',
  plain: 'ir:ir-frame-tier ir:bg-ir-surface',
  dashed: 'ir:ir-frame-dashed ir:bg-ir-surface',
  // A panel that opens over the page, such as a popover's: the overlay's edge and surface, its motion in the top layer, and the
  // brand's overlay width, never wider than the screen less room on each side.
  overlay: 'ir:ir-frame-overlay ir:ir-motion-overlay ir:bg-ir-overlay ir:w-(--popover-width) ir:max-w-[min(var(--overlay-width-max),calc(100vw-var(--space-4)*2))]',
  // A menu's list: the overlay's edge and surface, as wide as its longest row (never under the brand's menu width), no wider than --overlay-width-max.
  menu: 'ir:ir-frame-overlay ir:ir-motion-overlay ir:bg-ir-overlay ir:w-fit ir:min-w-(--menu-width-min)! ir:max-w-[min(var(--overlay-width-max),calc(100vw-var(--space-4)*2))]',
  // A tooltip's note: the brand's tip surface, with its tip words as the colour of every word inside, held readable by their floor.
  // Small room round short words, the control's corners, no edge, and as wide as its words up to the overlay's width.
  tip: TIP_LOOK,
  // No frame, surface or room of its own: the card only groups and names what it holds, such as rows on their way.
  bare: '',
  // The raised surface alone: no edge, shadow or corners, such as a bar across the top of a page.
  raised: 'ir:bg-ir-raised',
};

const REACTS = ['none', 'lift', 'ring'] as const;

/** How a card answers hover, focus and a press. Every look is a brand setting, in the `ir-card-lift` utility. */
const REACT_CLASSES: Readonly<Record<(typeof REACTS)[number], string>> = {
  none: '',
  lift: 'ir:ir-card-lift',
  ring: 'ir:ir-card-ring',
};

const TONES = ['none', 'info', 'success', 'warning', 'danger', 'action'] as const;

/**
 * A card with a tone (0055) is a message in the page: a thin edge in the line colour, a wider one down its start side in the
 * tone's colour, the surface behind it, and room inside of space step 4. The colours are the brand's own settings.
 */
const TONE_FRAME = 'ir:border-(length:--rule-width) ir:border-solid ir:border-ir-line ir:border-s-[length:max(4px,var(--rule-width))] ir:bg-ir-surface ir:p-ir-4 ir:font-ir-body ir:text-ir-size-body';

const TONE_EDGES: Readonly<Record<Exclude<(typeof TONES)[number], 'none'>, string>> = {
  info: 'ir:border-s-ir-muted',
  success: 'ir:border-s-(--color-success)',
  warning: 'ir:border-s-(--color-warning)',
  danger: 'ir:border-s-ir-danger',
  action: 'ir:border-s-ir-action',
};

const TONE_LINES: typeof TONE_EDGES = {
  info: 'ir:border-ir-muted',
  success: 'ir:border-(--color-success)',
  warning: 'ir:border-(--color-warning)',
  danger: 'ir:border-ir-danger',
  action: 'ir:border-ir-action',
};

/**
 * `ir-card`: a framed surface that holds other blocks. Props: `emphasis`, `picked`, `react`, `tone`, `labelledby`, `gap`, `padding`,
 * `paddinginline`, `paddingblock`, `shadow` (a step of the shadow scale, issue 235), `round` (a step of the radius scale, in place of the brand's own corner). Slot: `body` (its children).
 *
 * A picked card is the one a person chose. It is drawn with the brand's own pick settings
 * (`--pick-surface` and `--pick-line`), or with the brand's chosen colours where it gives them (issue 360), whatever its emphasis.
 *
 * Its padding is the brand's fifth space, or less in a narrow place: a padding percentage is measured against the box
 * the card sits in, so a card squeezed into a small column keeps room for its words instead of pushing them out.
 *
 * With `padding` 0 it clips what it holds to its corners, so a picture or a band of colour follows them. A bare card
 * draws nothing, so it clips nothing (issue 373), unless it has a shadow or a lift.
 *
 * Every card is a group (`ir-group`): a link or an icon inside it set with `cardhover` reacts when the card is hovered or something
 * in it has focus. With `react` set to `lift`, the card itself answers too: its edge, shadow and lift come from the brand's card
 * hover settings, timed by the brand's motion, and it does not move for a person who asked for less motion.
 *
 * With `tone` it is a message in the page, with an edge down its start side in the tone's colour, in place of its emphasis (0055).
 * The tone is never shown by colour alone: what is inside says it, such as an icon with the same tone and the tone in words.
 * With `labelledby`, the id of a part inside it (`@handle.name`), it is a named group, so a screen reader finds it as one thing.
 * With `kind`, it is an article, a status, an alert or a log in place of a group, named the same way (issue 356).
 * With a `label` it is a named group by its own words, such as the panel a popover opens. Without either it says nothing of its own.
 */
export class IrCard extends IrBlock {
  static readonly observedAttributes = ['emphasis', 'picked', 'react', 'tone', 'labelledby', 'gap', 'padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend', 'label', 'maxwidth', 'shadow', 'round', 'kind', 'boxwidth', 'boxheight', 'leastwidth', 'wash', 'washedge', 'fill', 'toneedge', 'motion', 'joinedabove'] as const;

  /** Whether the card named itself last time, so the group goes when the name does. */
  #named = false;

  declare emphasis: string;
  declare picked: string;
  declare react: string;
  declare motion: string;
  declare tone: string;
  declare labelledby: string;
  declare kind: string;
  declare gap: string;

  protected override update(): void {
    const picked = this.getAttribute('picked') === 'true';
    const emphasis = picked ? 'picked' : this.choice('emphasis', EMPHASES, 'normal');
    const react = this.choice('react', REACTS, 'none');
    const tone = this.choice('tone', TONES, 'none');
    const tip = tone === 'none' && emphasis === 'tip';
    const frame = tone !== 'none' ? this.#message(tone) : tip ? EMPHASIS_CLASSES.tip : emphasis === 'menu' ? `ir:px-(--menu-padding-inline) ir:py-(--menu-padding-block) ${EMPHASIS_CLASSES[emphasis]}` : emphasis === 'overlay' && !this.hasAttribute('padding') && !this.hasAttribute('paddinginline') && !this.hasAttribute('paddingblock') ? `ir:p-(--popover-padding) ${EMPHASIS_CLASSES[emphasis]}` : `ir:p-[min(var(--space-5),8%)] ${EMPHASIS_CLASSES[emphasis]}`;
    const corners = this.space(['round']) || (tip ? 'ir:rounded-(--tip-radius)' : tone === 'none' && (emphasis === 'overlay' || emphasis === 'menu') ? 'ir:rounded-(--panel-radius)' : tone === 'none' && emphasis === 'raised' ? '' : 'ir:rounded-ir-card');
    this.paint(`ir:ir-group ir:flex ir:flex-col ${this.space(['gap']) || (tip ? 'ir:gap-ir-1' : 'ir:gap-ir-3')} ${this.space(['padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'])} ${corners} ${this.#clip(emphasis === 'bare' && tone === 'none' && react === 'none')} ir:text-ir-ink ${frame} ${REACT_CLASSES[react]} ${this.space(['maxwidth'])} ${this.#shadow(tone === 'none' && (emphasis === 'normal' || emphasis === 'overlay' || emphasis === 'menu'))} ${this.#box(tone === 'none' && (emphasis === 'overlay' || emphasis === 'menu'))} ${this.#tint(tone === 'none' && (emphasis === 'bare' || emphasis === 'raised'))} ${this.#filled()}${this.getAttribute('motion') === 'beam' ? ' ir:ir-beam' : ''}`);
    // Named by its own words, or by a part inside it, it is a group a screen reader finds as one thing.
    const label = this.getAttribute('label') ?? '';
    const labelledby = this.getAttribute('labelledby') ?? '';
    const kind = this.choice('kind', ['article', 'status', 'alert', 'log', ''] as const, '');
    const named = label !== '' || labelledby !== '' || kind !== '';
    if (named || this.#named) {
      this.pass(this, 'role', named ? kind || 'group' : null);
      this.pass(this, 'aria-label', label);
      this.pass(this, 'aria-labelledby', labelledby);
    }
    this.#named = named;
  }

  /** A message's frame: a wide start edge in the tone's colour, or a thin edge all round in it, solid or dashed. */
  #message(tone: Exclude<(typeof TONES)[number], 'none'>): string {
    const edge = this.choice('toneedge', ['start', 'around', 'dashed'] as const, 'start');
    if (edge === 'start') return `${TONE_FRAME} ${TONE_EDGES[tone]}`;
    return `${TONE_FRAME.replace(' ir:border-s-[length:max(4px,var(--rule-width))]', '').replace('ir:border-ir-line', TONE_LINES[tone])} ${edge === 'dashed' ? 'ir:border-dashed!' : ''}`;
  }

  /** A wash in place of the card's surface, and the edge that matches it, drawn round a card with none of its own. */
  #tint(edgeless: boolean): string {
    const wash = this.scaleStep('wash', '');
    if (wash === '') return '';
    const edge = this.flag('washedge') ? (edgeless ? 'ir-washedge' : 'ir-washline') : '';
    return `ir-wash-${wash} ${FILLING_WASHES.includes(wash) ? FILLED : groundClass(wash)} ${tintWords(wash)} ${edge}`;
  }

  /** A full data colour in place of the card's surface, with its words for everything inside. */
  #filled(): string {
    const fill = this.scaleStep('fill', '');
    return fill === '' ? '' : `ir-fill-${fill} ${FILLED} ir:[print-color-adjust:exact]`;
  }

  /** The width and height one use names. Its height is the least it is, so what it holds is never cut. */
  #box(floating: boolean): string {
    const width = this.space(['boxwidth']);
    const height = this.space(['boxheight']);
    sizeBox(this, width !== '', height !== '', true);
    // A floating card stays on the screen, whatever width it names.
    if (floating && width !== '') inline(this, { 'max-inline-size': 'calc(100vw - var(--space-4) * 2)' });
    const least = this.space(['leastwidth']);
    inline(this, { 'min-inline-size': least === '' ? '' : 'min(var(--ir-least-width), 100%)' });
    return `${width} ${height} ${least}`;
  }

  /**
   * A shadow step draws on every card. The card, overlay and menu frames draw it themselves; any other card is told to here.
   */
  #shadow(framed: boolean): string {
    const step = this.space(['shadow']);
    return step === '' || framed ? step : `ir:[box-shadow:var(--ir-shadow)] ${step}`;
  }

  /**
   * A card with no room of its own keeps what it holds to its corners, unless it is bare and draws nothing (issue 373): corners nobody
   * sees would cut the first letters of words at its edge. `bare` is false for a card with a tone or a lift, which a person can see.
   * It keeps `min-w-0`: clipping let it shrink below its longest word, and it still does.
   */
  #clip(bare: boolean): string {
    if (this.scaleStep('padding', '') !== '0') return '';
    const shadow = this.space(['shadow']);
    return bare && (shadow === '' || shadow === 'ir-shadow-none') ? 'ir:min-w-0' : 'ir:overflow-hidden';
  }
}

reflect(IrCard);
