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
    this.paint('ir:block');
    const link = this.inner('a');
    const to = this.getAttribute('to') ?? '';
    if (to === '') link.removeAttribute('href');
    else link.setAttribute('href', `#${to}`);
    link.className =
      'ir:ir-focus ir:sr-only ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:underline ir:focus:not-sr-only ir:focus:inline-flex ir:focus:min-h-ir-tap ir:focus:items-center ir:focus:bg-ir-surface ir:focus:px-ir-3';
    this.setText(link, this.getAttribute('label') ?? '');
  }
}

reflect(IrSkipLink);
