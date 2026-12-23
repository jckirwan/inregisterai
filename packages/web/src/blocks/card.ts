import { IrBlock, reflect } from './base.ts';

const EMPHASES = ['normal', 'picked', 'plain', 'dashed', 'overlay', 'menu', 'tip', 'bare', 'raised'] as const;

const EMPHASIS_CLASSES: Readonly<Record<(typeof EMPHASES)[number], string>> = {
  normal: 'ir:ir-frame-card ir:bg-ir-raised',
  picked: 'ir:ir-frame-pick ir:bg-ir-chosen-surface ir:ir-chosen-card',
  plain: 'ir:ir-frame-tier ir:bg-ir-surface',
  dashed: 'ir:ir-frame-dashed ir:bg-ir-surface',
  // A panel that opens over the page, such as a popover's: the overlay's edge and surface, its motion in the top layer, and the
  // brand's overlay width, never wider than the screen less room on each side.
  overlay: 'ir:ir-frame-overlay ir:ir-motion-overlay ir:bg-ir-overlay ir:w-(--popover-width) ir:max-w-[min(var(--overlay-width-max),calc(100vw-var(--space-4)*2))]',
  // A menu's list: the overlay's edge and surface, as wide as its longest row (never under the brand's menu width), no wider than --overlay-width-max.
  menu: 'ir:ir-frame-overlay ir:ir-motion-overlay ir:bg-ir-overlay ir:w-fit ir:min-w-(--menu-width-min) ir:max-w-[min(var(--overlay-width-max),calc(100vw-var(--space-4)*2))]',
  // A tooltip's note: the brand's tip surface, with its tip words as the colour of every word inside, held readable by their floor.
  // Small room round short words, the control's corners, no edge, and as wide as its words up to the overlay's width.
  tip: 'ir:ir-motion-overlay ir:ir-tip-arrow ir:m-0 ir:w-max ir:max-w-[min(var(--overlay-width-max),calc(100vw-var(--space-4)*2))] ir:border-0 ir:bg-(--tip-surface) ir:text-(--tip-text) ir:[&_*]:text-(--tip-text) ir:text-(length:--tip-size) ir:font-(weight:--tip-weight) ir:leading-(--tip-leading) ir:[&_*]:text-(length:--tip-size)! ir:[&_*]:font-(weight:--tip-weight)! ir:[&_*]:leading-(--tip-leading)! ir:px-(--tip-padding-inline) ir:py-(--tip-padding-block)',
  // No frame, surface or room of its own: the card only groups and names what it holds, such as rows on their way.
  bare: '',
  // The raised surface alone: no edge, shadow or corners, such as a bar across the top of a page.
  raised: 'ir:bg-ir-raised',
};

const REACTS = ['none', 'lift'] as const;

/** How a card answers hover, focus and a press. Every look is a brand setting, in the `ir-card-lift` utility. */
const REACT_CLASSES: Readonly<Record<(typeof REACTS)[number], string>> = {
  none: '',
  lift: 'ir:ir-card-lift',
};

const TONES = ['none', 'info', 'success', 'warning', 'danger'] as const;

/**
 * A card with a tone (0055) is a message in the page: a thin edge in the line colour, a wider one down its start side in the
 * tone's colour, the surface behind it, and room inside of space step 4. The colours are the brand's own settings.
 */
const TONE_FRAME = 'ir:border-(length:--rule-width) ir:border-solid ir:border-ir-line ir:border-s-[length:max(4px,var(--rule-width))] ir:bg-ir-surface ir:p-ir-4 ir:font-ir-body ir:text-ir-size-body';

const TONE_EDGES: Readonly<Record<Exclude<(typeof TONES)[number], 'none'>, string>> = {
  info: 'ir:border-s-ir-muted',
  success: 'ir:border-s-ir-action',
  warning: 'ir:border-s-ir-ink',
  danger: 'ir:border-s-ir-danger',
};

/**
 * `ir-card`: a framed surface that holds other blocks. Props: `emphasis`, `picked`, `react`, `tone`, `labelledby`, `gap`, `padding`,
 * `paddinginline`, `paddingblock`, `shadow` (a step of the shadow scale, issue 235). Slot: `body` (its children).
 *
 * A picked card is the one a person chose. It is drawn with the brand's own pick settings
 * (`--pick-surface` and `--pick-line`), or with the brand's chosen colours where it gives them (issue 360), whatever its emphasis.
 *
 * Its padding is the brand's fifth space, or less in a narrow place: a padding percentage is measured against the box
 * the card sits in, so a card squeezed into a small column keeps room for its words instead of pushing them out.
 *
 * With `padding` 0 it clips what it holds to its corners, so a picture or a band of colour follows them. A card that draws
 * nothing clips nothing (issue 373): a bare one, or a plain one in a brand with no tier edge, with no shadow and no lift.
 *
 * Every card is a group (`ir-group`): a link or an icon inside it set with `cardhover` reacts when the card is hovered or something
 * in it has focus. With `react` set to `lift`, the card itself answers too: its edge, shadow and lift come from the brand's card
 * hover settings, timed by the brand's motion, and it does not move for a person who asked for less motion.
 *
 * With `tone` it is a message in the page, with an edge down its start side in the tone's colour, in place of its emphasis (0055).
 * The tone is never shown by colour alone: what is inside says it, such as an icon with the same tone and the tone in words.
 * With `labelledby`, the id of a part inside it (`@handle.name`), it is a named group, so a screen reader finds it as one thing.
 * With `kind`, it is an article or a status in place of a group, named the same way (issue 356).
 * With a `label` it is a named group by its own words, such as the panel a popover opens. Without either it says nothing of its own.
 */
export class IrCard extends IrBlock {
  static readonly observedAttributes = ['emphasis', 'picked', 'react', 'tone', 'labelledby', 'gap', 'padding', 'paddinginline', 'paddingblock', 'label', 'maxwidth', 'shadow', 'kind'] as const;

  /** Whether the card named itself last time, so the group goes when the name does. */
  #named = false;

  declare emphasis: string;
  declare picked: string;
  declare react: string;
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
    const frame = tone !== 'none' ? `${TONE_FRAME} ${TONE_EDGES[tone]}` : tip ? EMPHASIS_CLASSES.tip : emphasis === 'menu' ? `ir:px-(--menu-padding-inline) ir:py-(--menu-padding-block) ${EMPHASIS_CLASSES[emphasis]}` : emphasis === 'overlay' && !this.hasAttribute('padding') && !this.hasAttribute('paddinginline') && !this.hasAttribute('paddingblock') ? `ir:p-(--popover-padding) ${EMPHASIS_CLASSES[emphasis]}` : `ir:p-[min(var(--space-5),8%)] ${EMPHASIS_CLASSES[emphasis]}`;
    const corners = tip ? 'ir:rounded-(--tip-radius)' : tone === 'none' && (emphasis === 'overlay' || emphasis === 'menu') ? 'ir:rounded-(--panel-radius)' : tone === 'none' && emphasis === 'raised' ? '' : 'ir:rounded-ir-card';
    this.paint(`ir:ir-group ir:flex ir:flex-col ${this.space(['gap']) || (tip ? 'ir:gap-ir-1' : 'ir:gap-ir-3')} ${this.space(['padding', 'paddinginline', 'paddingblock'])} ${corners} ${this.#clip(tone === 'none' && react === 'none' ? emphasis : null)} ir:text-ir-ink ${frame} ${REACT_CLASSES[react]} ${this.space(['maxwidth'])} ${this.space(['shadow'])}`);
    // Named by its own words, or by a part inside it, it is a group a screen reader finds as one thing.
    const label = this.getAttribute('label') ?? '';
    const labelledby = this.getAttribute('labelledby') ?? '';
    const kind = this.choice('kind', ['article', 'status', ''] as const, '');
    const named = label !== '' || labelledby !== '' || kind !== '';
    if (named || this.#named) {
      this.pass(this, 'role', named ? kind || 'group' : null);
      this.pass(this, 'aria-label', label);
      this.pass(this, 'aria-labelledby', labelledby);
    }
    this.#named = named;
  }

  /**
   * A card with no room of its own keeps what it holds to its corners, unless it draws nothing (issue 373): corners nobody sees would
   * cut the first letters of words at its edge. `still` is the emphasis of a card with no tone and no lift, or null. A bare card
   * draws nothing. A plain one draws nothing only where the brand takes its edge away, which `ir-clip-tier` reads. Either keeps
   * `min-w-0`: clipping let it shrink below its longest word, and it still does.
   */
  #clip(still: string | null): string {
    if (this.scaleStep('padding', '') !== '0') return '';
    const shadow = this.space(['shadow']);
    if ((still !== 'bare' && still !== 'plain') || (shadow !== '' && shadow !== 'ir-shadow-none')) return 'ir:overflow-hidden';
    return `ir:min-w-0 ${still === 'plain' ? 'ir:ir-clip-tier' : ''}`;
  }
}

reflect(IrCard);
