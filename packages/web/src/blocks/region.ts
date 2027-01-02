import { IrBlock, reflect } from './base.ts';
import { PILL_LINKS } from './nav-look.ts';

const KINDS = ['header', 'navigation', 'main', 'side', 'footer', 'search', 'section'] as const;

const KIND_TAGS = { header: 'header', navigation: 'nav', main: 'main', side: 'aside', footer: 'footer', search: 'search', section: 'section' } as const;

const LOOKS = ['none', 'bar', 'side'] as const;

/**
 * The `bar` look (0055): what a region gives the links placed in it, as a site's top bar draws them. It reads the width of the
 * size container around it at the `2xl` container size (42rem), the size a bar folds at.
 *
 * - Wide, the region grows to fill the line, and its links are quiet pills in one line (`PILL_LINKS`). A `divider` among them
 *   is a short upright line between two groups.
 * - Narrower, the region takes a line of its own under the rest, and its links are full rows, the page being shown marked down
 *   the start edge. A `divider` is the usual line across.
 *
 * Every value is a brand setting. It styles the elements the placed blocks draw, and never moves one.
 *
 * The region's own line is marked important. A row around it gives every child `basis-auto` from its `narrow` setting, a rule
 * as strong as the region's own and later in the sheet, so without the mark the region would keep its first-line place. Its
 * links sit in a size container, which counts as no width there, so the open links would be squeezed to nothing at the end of
 * the bar and spill past the screen.
 */
const BAR = `ir:ir-region-bar ir:basis-full! ir:@2xl:basis-auto! ${PILL_LINKS}`;

/**
 * The `side` look: what a navigation down the side of a page gives what is placed in it, as the sidebar draws it. The groups
 * sit one under another. A group's heading is small and quiet, its links are full rows in a bare list, and the page being shown
 * is filled with the highlight surface, in the brand's --nav-current-weight (semibold unless it says), and marked down its start edge.
 * At rest a link takes the brand's --side-link-text. One with a `tone`, a `size` or a `tap` of its own keeps it (issue 375). Every value is a brand setting.
 */
const SIDE = [
  // Newly shown, it fades in and slides down a little, as the brand's motion says, and not at all for a person who asked for less.
  'ir:ir-motion-reveal ir:ir-region-side ir:[&_[role=listitem]]:list-none!',
  // Beside wide content in a row, a side column keeps its width (issue 375).
  'ir:[ir-row>&]:shrink-0',
  // A link drawn as a button (an outside-link with look button) is a button here too, not a row of the list (issue 375).
  'ir:ir-side-links',
].join(' ');

const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = { none: '', bar: BAR, side: SIDE };

/**
 * `ir-region`: a named part of a page. Props: `kind`, `anchor`, `look`. Text slot: `label`. Slot: `body` (its children).
 *
 * It draws the real element for its kind, such as `<nav>` or `<main>`, so a screen reader can list the parts of the page and jump between them.
 * `anchor` is a name a `skip-link` can jump to. `label` tells two regions of the same kind apart. A `section` is a part with a
 * name of its own, such as a panel a button opens (the button uses `disclose`), and is a landmark only with its `label`.
 * `look` gives a look to the blocks placed in it, from a closed list (0055): `bar` draws links as a site's top bar does, and
 * `side` as a navigation down the side of a page does.
 */
export class IrRegion extends IrBlock {
  static readonly observedAttributes = ['label', 'kind', 'anchor', 'look', 'padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend', 'currentmark'] as const;

  declare label: string;
  declare kind: string;
  declare anchor: string;
  declare look: string;
  declare currentmark: string;

  protected override update(): void {
    this.paint(`ir:block ir:min-w-0 ${this.space(['padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'])} ${LOOK_CLASSES[this.choice('look', LOOKS, 'none')]} ${this.getAttribute('currentmark') === 'bar' && this.getAttribute('look') === 'side' ? 'ir-current-apart' : ''}`);
    const region = this.wrap(KIND_TAGS[this.choice('kind', KINDS, 'main')]);
    region.className = 'ir:block ir:min-w-0';
    this.pass(region, 'aria-label', this.getAttribute('label'));
    const anchor = this.getAttribute('anchor') ?? '';
    this.pass(region, 'id', anchor);
    // A place a skip-link jumps to must be able to take the keyboard's place on the page.
    this.pass(region, 'tabindex', anchor === '' ? null : -1);
  }
}

reflect(IrRegion);
