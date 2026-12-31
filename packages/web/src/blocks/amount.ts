import { IrBlock, reflect } from './base.ts';
import { formatWith } from '../format.ts';

const KINDS = ['number', 'money', 'percent'] as const;
const DECIMALS = ['0', '1', '2', '3', '4'] as const;
// The names of `NUMBER_MARKS`, written here so the runtime takes no code from the definition package.
const NUMBER_MARKS = ['comma-point', 'point-comma', 'space-comma', 'space-point', 'apostrophe-point'] as const;

/**
 * `ir-amount`: a number or a sum of money, written the way the page's language writes it.
 * Props: `value`, `kind`, `currency`.
 *
 * It takes a value, never words. The content layer's formatters (0067) write it out for the language of the page, with `Intl`.
 * It draws a real `<data>` that keeps the plain number for other programs to read.
 * For `percent`, the value is a share of one, so 0.25 is shown as 25%.
 */
export class IrAmount extends IrBlock {
  static readonly observedAttributes = ['value', 'kind', 'currency', 'size', 'weight', 'face', 'tone', 'align', 'numbers', 'decimals', 'signed', 'marks'] as const;

  declare value: string;
  declare kind: string;
  declare currency: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare tone: string;
  declare align: string;
  declare numbers: string;
  declare decimals: string;
  declare signed: boolean;
  declare marks: string;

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

  // The content layer's own code writes it (0067), so an amount reads the same as a value a page shows through a formatter.
  #format(value: number): string {
    const kind = this.choice('kind', KINDS, 'number');
    const currency = this.getAttribute('currency') ?? '';
    const decimals = this.choice('decimals', DECIMALS, '');
    const marks = this.choice('marks', NUMBER_MARKS, '');
    return formatWith(
      {
        kind: kind === 'money' && currency === '' ? 'number' : kind,
        ...(currency === '' ? {} : { currency }),
        ...(decimals === '' ? {} : { precision: Number(decimals) }),
        ...(this.getAttribute('signed') === 'true' ? { sign: 'always' as const } : {}),
        ...(marks === '' ? {} : { marks }),
      },
      value,
      {},
      { locale: this.locale(), words: {} },
    );
  }
}

reflect(IrAmount);
