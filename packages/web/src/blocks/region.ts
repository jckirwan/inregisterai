import { IrBlock, reflect } from './base.ts';

const KINDS = ['header', 'navigation', 'main', 'side', 'footer', 'search'] as const;

const KIND_TAGS = { header: 'header', navigation: 'nav', main: 'main', side: 'aside', footer: 'footer', search: 'search' } as const;

/**
 * `ir-region`: a named part of a page. Props: `kind`, `anchor`. Text slot: `label`. Slot: `body` (its children).
 *
 * It draws the real element for its kind, such as `<nav>` or `<main>`, so a screen reader can list the parts of the page and jump between them.
 * `anchor` is a name a `skip-link` can jump to. `label` tells two regions of the same kind apart.
 */
export class IrRegion extends IrBlock {
  static readonly observedAttributes = ['label', 'kind', 'anchor', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare label: string;
  declare kind: string;
  declare anchor: string;

  protected override update(): void {
    this.paint(`ir:block ir:min-w-0 ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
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
