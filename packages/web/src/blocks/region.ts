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
const BAR = [
  'ir:order-last ir:basis-full! ir:@2xl:order-none ir:@2xl:basis-auto! ir:@2xl:grow',
  PILL_LINKS,
  "ir:@max-2xl:[&_ir-row]:flex-col ir:@max-2xl:[&_ir-row]:items-stretch ir:@max-2xl:[&_ir-row]:gap-y-ir-1 ir:@max-2xl:[&_ir-link]:block ir:@max-2xl:[&_a]:flex ir:@max-2xl:[&_a]:justify-start ir:@max-2xl:[&_a]:px-ir-2 ir:@max-2xl:[&_a[aria-current=page]]:after:hidden ir:@max-2xl:[&_a[aria-current=page]]:ir-nav-current",
  'ir:@2xl:[&_ir-divider]:mx-ir-2 ir:@2xl:[&_ir-divider]:self-center ir:@2xl:[&_ir-divider_hr]:h-5 ir:@2xl:[&_ir-divider_hr]:w-px ir:@2xl:[&_ir-divider_hr]:border-0 ir:@2xl:[&_ir-divider_hr]:bg-ir-line ir:@max-2xl:[&_ir-divider]:my-ir-1',
].join(' ');

/**
 * The `side` look: what a navigation down the side of a page gives what is placed in it, as the sidebar draws it. The groups
 * sit one under another. A group's heading is small and quiet, its links are full rows in a bare list, and the page being shown
 * is filled with the highlight surface, in the brand's --nav-current-weight (semibold unless it says), and marked down its start edge.
 * A link with a `size` or a `tap` of its own keeps it (issue 375). Every value is a brand setting.
 */
const SIDE = [
  // Newly shown, it fades in and slides down a little, as the brand's motion says, and not at all for a person who asked for less.
  'ir:ir-motion-reveal ir:[&>*]:flex ir:[&>*]:flex-col ir:[&>*]:gap-ir-4',
  'ir:[&_:is(h1,h2,h3,h4,h5,h6)]:flex ir:[&_:is(h1,h2,h3,h4,h5,h6)]:min-h-(--group-label-height) ir:[&_:is(h1,h2,h3,h4,h5,h6)]:items-center ir:[&_:is(h1,h2,h3,h4,h5,h6)]:px-(--side-item-room)',
  'ir:[&_:is(h1,h2,h3,h4,h5,h6)]:font-ir-body ir:[&_:is(h1,h2,h3,h4,h5,h6)]:text-ir-size-small ir:[&_:is(h1,h2,h3,h4,h5,h6)]:font-medium',
  'ir:[&_:is(h1,h2,h3,h4,h5,h6)]:text-ir-muted ir:[&_:is(h1,h2,h3,h4,h5,h6)]:normal-case ir:[&_:is(h1,h2,h3,h4,h5,h6)]:tracking-normal',
  'ir:[&_:is(h1,h2,h3,h4,h5,h6)]:not-italic ir:[&_:is(h1,h2,h3,h4,h5,h6)]:[font-stretch:normal] ir:[&_:is(h1,h2,h3,h4,h5,h6)]:leading-normal',
  'ir:[&_[role=list]:not([gap])]:gap-0 ir:[&_[role=list]]:ps-0 ir:[&_[role=listitem]]:list-none!',
  // Beside wide content in a row, a side column keeps its width (issue 375).
  'ir:[ir-row>&]:shrink-0',
  'ir:[&_ir-link]:block',
  'ir:[&_a]:relative ir:[&_a]:flex ir:[&_:not([tap])>a]:min-h-(--row-height) ir:[&_a]:w-full ir:[&_a]:items-center ir:[&_a]:rounded-ir-control ir:[&_a]:px-(--side-item-room)',
  'ir:[&_:not([size])>a]:text-ir-size-small ir:[&_:where(:not([tone]))>a]:text-ir-ink ir:[&_a:where(:hover,:focus-visible):where(:not([aria-current=page]))]:text-ir-ink ir:[&_a]:no-underline ir:[&_a:hover]:bg-ir-highlight ir:[&_a:focus-visible]:bg-ir-highlight',
  'ir:[&_a[aria-current=page]]:font-(weight:--nav-current-weight) ir:[&_a[aria-current=page]]:ir-nav-current',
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
  static readonly observedAttributes = ['label', 'kind', 'anchor', 'look', 'padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'] as const;

  declare label: string;
  declare kind: string;
  declare anchor: string;
  declare look: string;

  protected override update(): void {
    this.paint(`ir:block ir:min-w-0 ${this.space(['padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'])} ${LOOK_CLASSES[this.choice('look', LOOKS, 'none')]}`);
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
