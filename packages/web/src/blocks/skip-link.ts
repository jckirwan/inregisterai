import { IrBlock, reflect } from './base.ts';

/**
 * `ir-skip-link`: lets a keyboard user jump past the navigation. Prop: `to`. Text slot: `label`.
 *
 * `to` is the `anchor` of a region. The link is a real `<a>` to that place on the page.
 * It stays out of sight until the keyboard reaches it, and then it shows.
 */
export class IrSkipLink extends IrBlock {
  static readonly observedAttributes = ['label', 'to', 'tap'] as const;

  declare label: string;
  declare to: string;

  protected override update(): void {
    this.paint('block');
    const link = this.inner('a');
    const to = this.getAttribute('to') ?? '';
    if (to === '') link.removeAttribute('href');
    else link.setAttribute('href', `#${to}`);
    link.className =
      'ir-focus sr-only font-ir-body text-ir-size-body text-ir-ink underline focus:not-sr-only focus:inline-flex focus:min-h-ir-tap focus:items-center focus:bg-ir-surface focus:px-ir-3';
    link.textContent = this.getAttribute('label') ?? '';
  }
}

reflect(IrSkipLink);
