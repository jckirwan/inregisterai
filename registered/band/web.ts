// A company would import this from the product's package ("@inregister/web/block"). This folder sits beside the product in one repository, so it reaches the same file by path.
import { IrBlock, reflect } from '../../packages/web/src/blocks/base.ts';

const TONES = ['plain', 'strong', 'inverse'] as const;

/** The settings as they stand outside the band, kept under other names so the band can swap them without a loop. */
const KEPT: Readonly<Record<string, string>> = {
  '--band-surface': 'var(--color-surface)',
  '--band-text': 'var(--color-text)',
  '--band-muted': 'var(--color-muted)',
  '--band-line': 'var(--color-line)',
  '--band-button': 'var(--button-surface)',
  '--band-button-text': 'var(--button-text)',
};

/**
 * A button under a pointer or pressed keeps its look at rest inside a strong or inverse band. The brand's own hover and press
 * colours are held readable on the page, not on the band, and a setting that follows another is worked out where the brand is
 * set, so it would not follow the band's swap on its own.
 */
const BUTTON_STATES_AT_REST: Readonly<Record<string, string>> = Object.fromEntries(
  ['hover', 'press'].flatMap(state => [
    [`--button-${state}-surface`, 'var(--button-surface)'],
    [`--button-${state}-text`, 'var(--button-text)'],
    [`--button-${state}-border-color`, 'var(--button-border-color)'],
  ]),
);

/**
 * What each tone points the settings at, for everything inside the band.
 * Strong is the brand's button colour as a background, with the button's own text colour on it.
 * Inverse swaps the page's surface and its text, and muted words take the surface colour too, because a brand's own
 * line or muted colour is not held readable on its text colour (Brand B's are black on black).
 *
 * The raised and overlay surfaces follow the band's surface, and the secondary, accent, hover and strong edge colours
 * follow its text, so a card or a menu inside the band reads the same pair.
 *
 * Every colour a block draws on the band, or draws its own box in, is pointed at one of those two held pairs (WCAG 1.4.3
 * and 1.4.11): fields, ticks, badges and error words included. A field, tick box or badge takes the band's own colour
 * and is drawn by its edge. Error, success and warning words lose their colour inside a band, so they read.
 * Marks, avatars and tooltips keep their own colours: each is a pair the floors hold, drawn in a box of its own.
 * A button with a fill or an edge is ringed in the band's words (`--ir-area-ring`), so its shape is seen on the band.
 */
const SWAPS: Readonly<Record<(typeof TONES)[number], Readonly<Record<string, string>>>> = {
  plain: {},
  strong: {
    '--color-surface': 'var(--band-button)',
    '--color-text': 'var(--band-button-text)',
    '--color-muted': 'var(--band-button-text)',
    '--color-line': 'var(--band-button-text)',
    '--color-action': 'var(--band-button-text)',
    '--color-danger': 'var(--band-button-text)',
    '--color-success': 'var(--band-button-text)',
    '--color-warning': 'var(--band-button-text)',
    '--color-raised': 'var(--band-button)',
    '--color-overlay': 'var(--band-button)',
    '--color-secondary': 'var(--band-button-text)',
    '--color-accent': 'var(--band-button-text)',
    '--color-action-hover': 'var(--band-button-text)',
    '--color-disabled': 'var(--band-button-text)',
    '--color-line-strong': 'var(--band-button-text)',
    '--highlight-surface': 'var(--band-button)',
    '--card-top-color': 'var(--band-button-text)',
    '--button-surface': 'var(--band-surface)',
    '--button-text': 'var(--band-text)',
    '--button-border-color': 'var(--band-button-text)',
    ...BUTTON_STATES_AT_REST,
    '--field-surface': 'var(--band-button)',
    '--field-line': 'var(--band-button-text)',
    '--pick-surface': 'var(--band-button)',
    '--pick-line': 'var(--band-button-text)',
    '--badge-surface': 'var(--band-button)',
    '--badge-text': 'var(--band-button-text)',
    '--badge-border-color': 'var(--band-button-text)',
    '--tab-selected-text': 'var(--band-button-text)',
    '--tab-selected-surface': 'initial',
    '--pages-current-edge': 'var(--band-button-text)',
    '--pages-current-surface': 'initial',
    '--pages-current-text': 'initial',
    '--table-head-line': 'var(--band-button-text)',
    '--ir-area-ring': 'var(--rule-width) solid var(--band-button-text)',
    '--ir-area-words': 'var(--band-button-text)',
  },
  inverse: {
    '--color-surface': 'var(--band-text)',
    '--color-text': 'var(--band-surface)',
    '--color-muted': 'var(--band-surface)',
    '--color-line': 'var(--band-muted)',
    '--color-action': 'var(--band-surface)',
    '--color-danger': 'var(--band-surface)',
    '--color-success': 'var(--band-surface)',
    '--color-warning': 'var(--band-surface)',
    '--color-raised': 'var(--band-text)',
    '--color-overlay': 'var(--band-text)',
    '--color-secondary': 'var(--band-surface)',
    '--color-accent': 'var(--band-surface)',
    '--color-action-hover': 'var(--band-surface)',
    '--color-line-strong': 'var(--band-surface)',
    '--highlight-surface': 'var(--band-text)',
    '--card-top-color': 'var(--band-surface)',
    '--button-surface': 'var(--band-surface)',
    '--button-text': 'var(--band-text)',
    '--button-border-color': 'var(--band-surface)',
    ...BUTTON_STATES_AT_REST,
    '--field-surface': 'var(--band-text)',
    '--field-line': 'var(--band-surface)',
    '--pick-surface': 'var(--band-text)',
    '--pick-line': 'var(--band-surface)',
    '--badge-surface': 'var(--band-text)',
    '--badge-text': 'var(--band-surface)',
    '--badge-border-color': 'var(--band-surface)',
    '--tab-selected-text': 'var(--band-surface)',
    '--tab-selected-surface': 'initial',
    '--pages-current-edge': 'var(--band-surface)',
    '--pages-current-surface': 'initial',
    '--pages-current-text': 'initial',
    '--table-head-line': 'var(--band-surface)',
    '--ir-area-ring': 'var(--rule-width) solid var(--band-surface)',
    '--ir-area-words': 'var(--band-surface)',
  },
};

/**
 * `ir-band`: a section that runs the full width of the page, in one of the brand's tones.
 * Props: `tone` (plain, strong or inverse) and `anchor` (a name a link on the same page can jump to). Slot: `body` (its children).
 *
 * This block is registered from outside the product, the way a company registers its own.
 *
 * It holds no colour of its own. A tone only points the brand's settings at each other, for everything inside: a heading,
 * a link or a card placed in a strong band reads the same settings it always does and comes out right. The band reaches
 * past the page's own edge spacing, so its colour runs from one side of the screen to the other.
 */
export class IrBand extends IrBlock {
  static readonly observedAttributes = ['tone', 'anchor'] as const;

  declare tone: string;
  declare anchor: string;

  protected override update(): void {
    const tone = this.choice('tone', TONES, 'plain');
    // Two bands in a row meet with no gap between them, whatever spacing the stack around them uses.
    this.paint('ir:block ir:min-w-0 ir:mx-[calc(var(--space-5)*-1)] ir:[ir-band+&]:mt-[calc(var(--space-5)*-1)]');
    for (const [name, value] of Object.entries(KEPT)) this.style.setProperty(name, value);
    this.pass(this, 'id', this.getAttribute('anchor'));
    // A link that jumps here stops with a little room above the band.
    this.style.scrollMarginBlockStart = 'var(--space-4)';
    const inside = this.wrap('div');
    inside.className = 'ir:bg-ir-surface ir:text-ir-ink ir:px-ir-5 ir:py-[calc(var(--space-5)*2.5)]';
    for (const name of new Set(Object.values(SWAPS).flatMap(swap => Object.keys(swap)))) inside.style.removeProperty(name);
    for (const [name, value] of Object.entries(SWAPS[tone])) inside.style.setProperty(name, value);
  }
}

reflect(IrBand);
