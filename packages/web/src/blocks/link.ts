import { routeOf } from '../routing.ts';
import { IrBlock, reflect } from './base.ts';

/**
 * `ir-link`: goes to another page. Prop: `to` (a route). Text slot: `label`.
 *
 * It draws a real `<a href>`, so a normal load always works. An app may catch the click and change
 * page without a full reload. A link to the page being shown is marked with `aria-current="page"`.
 */
export class IrLink extends IrBlock {
  static readonly observedAttributes = ['label', 'to'] as const;

  declare label: string;
  declare to: string;

  protected override update(): void {
    this.paint('inline-block');
    const link = this.inner('a');
    const to = this.getAttribute('to');
    if (to === null || to === '') link.removeAttribute('href');
    else link.setAttribute('href', to);
    if (to !== null && to !== '' && routeOf(to) === routeOf(this.ownerDocument.location.pathname)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    link.className =
      'ir-focus inline-flex min-h-ir-tap items-center font-ir-body text-ir-size-body text-ir-ink underline decoration-(length:--rule-width) underline-offset-(--space-1) aria-[current=page]:text-ir-muted aria-[current=page]:no-underline';
    link.textContent = this.getAttribute('label') ?? '';
  }
}

reflect(IrLink);
