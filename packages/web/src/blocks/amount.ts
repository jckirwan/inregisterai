import { IrBlock, reflect } from './base.ts';

const KINDS = ['number', 'money', 'percent'] as const;

/**
 * `ir-amount`: a number or a sum of money, written the way the page's language writes it.
 * Props: `value`, `kind`, `currency`.
 *
 * It takes a value, never words. The browser's own `Intl` writes it out for the language of the page.
 * It draws a real `<data>` that keeps the plain number for other programs to read.
 * For `percent`, the value is a share of one, so 0.25 is shown as 25%.
 */
export class IrAmount extends IrBlock {
  static readonly observedAttributes = ['value', 'kind', 'currency', 'size', 'weight', 'face', 'tone', 'align', 'numbers'] as const;

  declare value: string;
  declare kind: string;
  declare currency: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare tone: string;
  declare align: string;
  declare numbers: string;

  protected override update(): void {
    this.paint('ir:inline');
    const data = this.inner('data');
    // Numbers line up by default. A page may ask for proportional ones.
    data.className = `ir:font-ir-body ${this.scaleStep('tone', '') === '' ? 'ir:text-ir-ink' : ''} ${this.looks()} ${this.behave({ numbers: 'tabular' })}`;
    const value = this.count('value');
    if (value === undefined) {
      data.removeAttribute('value');
      data.textContent = '';
      return;
    }
    data.value = String(value);
    data.textContent = this.#format(value);
  }

  #format(value: number): string {
    const kind = this.choice('kind', KINDS, 'number');
    const currency = this.getAttribute('currency') ?? '';
    const language = this.language();
    try {
      if (kind === 'money' && currency !== '') return new Intl.NumberFormat(language, { style: 'currency', currency }).format(value);
      if (kind === 'percent') return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 }).format(value);
    } catch {
      // A currency code the browser does not know. Fall through and show the plain number.
    }
    return new Intl.NumberFormat(language).format(value);
  }
}

reflect(IrAmount);
