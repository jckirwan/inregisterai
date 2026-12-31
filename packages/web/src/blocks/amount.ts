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
  static readonly observedAttributes = ['value', 'kind', 'currency', 'size', 'weight', 'face', 'tone', 'align', 'numbers', 'motion', 'decimals', 'signed', 'marks'] as const;

  declare value: string;
  declare kind: string;
  declare currency: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare tone: string;
  declare align: string;
  declare numbers: string;
  declare motion: string;

  #said: string | undefined;
  #settle: ReturnType<typeof setTimeout> | undefined;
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
      this.#said = undefined;
      return;
    }
    data.value = String(value);
    const next = this.#format(value);
    const before = this.#said;
    this.#said = next;
    if (this.getAttribute('motion') !== 'roll' || before === undefined || before === next) {
      // Words that have not changed are left, so a roll under way is not cut short.
      if (data.textContent !== next) data.textContent = next;
      return;
    }
    clearTimeout(this.#settle);
    data.replaceChildren(...rolled(before, next));
    // At rest it is plain words again, as it is with no roll.
    this.#settle = setTimeout(() => void (data.textContent = next), 800);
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

/** Right to left letters, whose order spans of their own would disturb, so such words roll whole. */
const RIGHT_TO_LEFT = /[\u0590-\u08ff\ufb1d-\ufefc]/;

/** The words with each digit that changed, counted from the end, in a span of its own that rolls into place (0201). */
function rolled(before: string, next: string): Node[] {
  const roll = (words: string): HTMLElement => {
    const span = document.createElement('span');
    span.className = 'ir-roll';
    span.textContent = words;
    return span;
  };
  if (RIGHT_TO_LEFT.test(next)) return [roll(next)];
  const out: Node[] = [];
  let kept = '';
  [...next].forEach((one, index) => {
    if (before[before.length - next.length + index] === one) {
      kept += one;
      return;
    }
    if (kept !== '') out.push(document.createTextNode(kept));
    kept = '';
    out.push(roll(one));
  });
  if (kept !== '') out.push(document.createTextNode(kept));
  return out;
}
