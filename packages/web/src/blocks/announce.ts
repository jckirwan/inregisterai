import { IrBlock, reflect } from './base.ts';

const URGENCIES = ['polite', 'now'] as const;

/**
 * `ir-announce`: tells a screen reader about a change it cannot see. Prop: `urgency`. Text slot: `text`.
 *
 * It draws a real `<output>` that is not shown. A screen reader reads the words each time they change.
 * Keep the block on the page and change its words: a screen reader only hears a change to something already there.
 */
export class IrAnnounce extends IrBlock {
  static readonly observedAttributes = ['text', 'urgency'] as const;

  declare text: string;
  declare urgency: string;

  protected override update(): void {
    this.paint('ir:contents');
    const output = this.inner('output');
    output.className = 'ir:sr-only';
    output.setAttribute('aria-live', this.choice('urgency', URGENCIES, 'polite') === 'now' ? 'assertive' : 'polite');
    const words = this.getAttribute('text') ?? '';
    if (output.textContent !== words) output.textContent = words;
  }
}

reflect(IrAnnounce);
