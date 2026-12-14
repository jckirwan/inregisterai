import { IrBlock, reflect } from './base.ts';
import { PILL_LINKS } from './nav-look.ts';

const KINDS = ['header', 'navigation', 'main', 'side', 'footer', 'search'] as const;

const KIND_TAGS = { header: 'header', navigation: 'nav', main: 'main', side: 'aside', footer: 'footer', search: 'search' } as const;

const LOOKS = ['none', 'bar'] as const;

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
 */
const BAR = [
  'ir:order-last ir:basis-full ir:@2xl:order-none ir:@2xl:basis-auto ir:@2xl:grow',
  PILL_LINKS,
  "ir:@max-2xl:[&_ir-row]:flex-col ir:@max-2xl:[&_ir-row]:items-stretch ir:@max-2xl:[&_ir-row]:gap-y-ir-1 ir:@max-2xl:[&_ir-link]:block ir:@max-2xl:[&_a]:flex ir:@max-2xl:[&_a]:justify-start ir:@max-2xl:[&_a]:px-ir-2 ir:@max-2xl:[&_a[aria-current=page]]:after:hidden ir:@max-2xl:[&_a[aria-current=page]]:bg-ir-highlight ir:@max-2xl:[&_a[aria-current=page]]:shadow-[inset_3px_0_0_var(--color-action)] ir:@max-2xl:rtl:[&_a[aria-current=page]]:shadow-[inset_-3px_0_0_var(--color-action)]",
  'ir:@2xl:[&_ir-divider]:mx-ir-2 ir:@2xl:[&_ir-divider]:self-center ir:@2xl:[&_ir-divider_hr]:h-5 ir:@2xl:[&_ir-divider_hr]:w-px ir:@2xl:[&_ir-divider_hr]:border-0 ir:@2xl:[&_ir-divider_hr]:bg-ir-line ir:@max-2xl:[&_ir-divider]:my-ir-1',
].join(' ');

const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = { none: '', bar: BAR };

/**
 * `ir-region`: a named part of a page. Props: `kind`, `anchor`, `look`. Text slot: `label`. Slot: `body` (its children).
 *
 * It draws the real element for its kind, such as `<nav>` or `<main>`, so a screen reader can list the parts of the page and jump between them.
 * `anchor` is a name a `skip-link` can jump to. `label` tells two regions of the same kind apart.
 * `look` gives a look to the blocks placed in it, from a closed list (0055): `bar` draws links as a site's top bar does.
 */
export class IrRegion extends IrBlock {
  static readonly observedAttributes = ['label', 'kind', 'anchor', 'look', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare label: string;
  declare kind: string;
  declare anchor: string;
  declare look: string;

  protected override update(): void {
    this.paint(`ir:block ir:min-w-0 ${this.space(['padding', 'paddinginline', 'paddingblock'])} ${LOOK_CLASSES[this.choice('look', LOOKS, 'none')]}`);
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
