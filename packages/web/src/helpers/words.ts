/** The helpers that read what a person typed, and compare words (0284). */
import { compareText } from '../compare-text.ts';
import { spend } from '../work.ts';
import { keptIn, letters, nameOf, type HelperCode } from './parts.ts';

/** A number typed by a person: digits, commas only between groups of three, a full stop, and k or m at the end. */
const TYPED_NUMBER = /^(-?)(\d{1,3}(?:,\d{3})+|\d*)(\.\d+)?([km]?)$/i;

function typedNumber(value: unknown, signs?: (sign: string) => boolean): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const found = typeof value === 'string' ? TYPED_NUMBER.exec(signs === undefined ? letters(value).trim() : unsigned(letters(value).trim(), signs)) : null;
  if (found === null) return null;
  const [, sign = '', whole = '', part = '', suffix = ''] = found;
  if (whole === '' && part === '') return null;
  // Read as one number with its power of ten, so 1.005k is 1005 and not 1004.9999.
  const power = suffix === '' ? '' : suffix.toLowerCase() === 'k' ? 'e3' : 'e6';
  const number = Number(`${sign}${whole.replaceAll(',', '')}${part}${power}`);
  return Number.isFinite(number) ? number : null;
}

/** A money sign before the number, with a minus on either side of it: letters with a currency symbol, or letters alone (CHF). */
const LEADING_SIGN = /^(-?)\s*([\p{L}.]*\p{Sc}|\p{L}{2,}\.?)\s*/u;

/** The words without a leading money sign the given test allows. Anything else is left as typed, so it does not read. */
function unsigned(text: string, allowed: (sign: string) => boolean): string {
  return text.replace(LEADING_SIGN, (all: string, minus: string, sign: string) => (allowed(sign) ? minus : all));
}

/** The signs each language writes for a currency, made once: asking for them is slow. */
const signsOf = new Map<string, readonly (string | undefined)[]>();

/** Which money signs a currency arg allows (#355): `any` currency symbol, or those the page's language writes for one currency. */
function moneySigns(currency: unknown, language: string): ((sign: string) => boolean) | undefined {
  if (typeof currency !== 'string' || currency === '') return undefined;
  if (currency === 'any') return sign => /\p{Sc}$/u.test(sign);
  try {
    const written = keptIn(signsOf, `${language} ${currency}`, () =>
      (['symbol', 'narrowSymbol'] as const).map(currencyDisplay => new Intl.NumberFormat(language, { style: 'currency', currency, currencyDisplay }).formatToParts(0).find(part => part.type === 'currency')?.value),
    );
    return sign => written.includes(sign);
  } catch {
    // Not a currency code: no sign is read.
    return undefined;
  }
}

/** The scripts written from right to left. */
const RIGHT_TO_LEFT: ReadonlySet<string> = new Set(['Adlm', 'Arab', 'Hebr', 'Nkoo', 'Rohg', 'Syrc', 'Thaa']);


/** Each by its name. */
export const HELPERS = {
  'read-number': (value, args, language) => {
    const number = typedNumber(value, moneySigns(args['currency'], language));
    if (args['part'] !== 'unreadable') return number;
    return number === null && value !== undefined && value !== null && nameOf(value).trim() !== '';
  },
  'text-direction': (value, _args, language) => {
    const tag = typeof value === 'string' && value !== '' ? value : language;
    try {
      return RIGHT_TO_LEFT.has(new Intl.Locale(tag).maximize().script ?? '') ? 'rtl' : 'ltr';
    } catch {
      return 'ltr';
    }
  },
  // Words or nothing on each side; a number or a group has no lines to compare.
  'text-changes': (value, args) => compareText(typeof value === 'string' ? letters(value) : '', typeof args['with'] === 'string' ? letters(args['with']) : '', spend),
} as const satisfies Readonly<Record<string, HelperCode>>;
