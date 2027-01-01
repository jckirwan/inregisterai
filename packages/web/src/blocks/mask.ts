/**
 * Shapes what a person types into a field, as they type (0171): a declared mask, or a named format. The field shows the shaped
 * words and gives the plain value, so nothing else has to take the marks out again. A shape is data from a card, never code.
 */
export interface Shape {
  /** The shape is put on as the field is left, not as it is typed, such as a date read from words. */
  readonly later?: boolean;
  /** The plain value of what is in the box. What does not fit is left out. */
  read(shown: string): string;
  /** How a plain value is shown. */
  write(plain: string): string;
  /** How many of the plain value's characters are shown before this place in `shown`, and the place just after that many. */
  before(shown: string, at: number): number;
  after(shown: string, count: number): number;
  /** Whether a plain value fills the shape. */
  complete(plain: string): boolean;
  /** A plain value once nobody is typing it, such as with its fixed decimals filled in. */
  settle?(plain: string): string;
}

/** What each place in a mask takes. Any other character stands as it is. */
const PLACES: Readonly<Record<string, RegExp>> = { '#': /[0-9]/, A: /\p{L}/u, '*': /[0-9\p{L}]/u };

/**
 * A declared mask: `#` is a digit, `A` a letter, `*` either, and everything else is a mark that stands as it is, as is what
 * a pair of apostrophes holds when that is `#`, `A` or `*`, such as the `'#'` before a colour. A mark is put in
 * only once something follows it, so deleting is never stuck on one. `letters`, where given, are the only letters that `A` and
 * `*` take, in either case.
 */
export function maskShape(mask: string, letters = ''): Shape {
  // Each place, and whether it stands as it is.
  const marks = (mask.match(/'[#A*]'|./gu) ?? []).map(one => (one.length === 3 ? { mark: one[1]!, fits: undefined } : { mark: one, fits: PLACES[one] }));
  const room = marks.filter(one => one.fits !== undefined).length;
  const allowed = new Set([...letters.toLocaleLowerCase()]);
  const place = ({ mark, fits }: (typeof marks)[number]): { test(character: string): boolean } | undefined => {
    if (fits === undefined || allowed.size === 0 || mark === '#') return fits;
    return { test: character => fits.test(character) && (/[0-9]/.test(character) || allowed.has(character.toLocaleLowerCase())) };
  };
  /** Takes the characters that fit, and says where each stood. A mark typed as it stands in the mask is passed over. */
  const take = (text: string): { plain: string; at: number[] } => {
    let plain = '';
    const at: number[] = [];
    let index = 0;
    for (const one of marks) {
      const fits = place(one);
      if (fits === undefined) {
        if (text[index] === one.mark) index += 1;
        continue;
      }
      while (index < text.length && !fits.test(text[index] as string)) index += 1;
      if (index >= text.length) break;
      plain += text[index];
      at.push((index += 1));
    }
    return { plain, at };
  };
  /** The shown words of a plain value, and where each of its characters ends in them. */
  const fill = (plain: string): { shown: string; ends: number[] } => {
    let shown = '';
    let waiting = '';
    let index = 0;
    const ends: number[] = [];
    for (const one of marks) {
      const fits = place(one);
      if (fits === undefined) {
        waiting += one.mark;
        continue;
      }
      while (index < plain.length && !fits.test(plain[index] as string)) index += 1;
      if (index >= plain.length) break;
      shown += waiting + plain[index];
      waiting = '';
      index += 1;
      ends.push(shown.length);
    }
    return { shown, ends };
  };
  return {
    read: shown => take(shown).plain,
    write: plain => fill(plain).shown,
    before: (shown, at) => take(shown).at.filter(end => end <= at).length,
    after: (shown, count) => {
      const { ends } = fill(take(shown).plain);
      return count === 0 ? Math.max(0, (ends[0] ?? 1) - 1) : (ends[count - 1] ?? ends.at(-1) ?? 0);
    },
    complete: plain => plain.length === room,
  };
}

/**
 * A number with its thousands grouped as the language writes them, such as 1,234,567.5 or 1.234.567,5. The plain value has no
 * grouping, a point for the decimals and a leading minus sign. Digits are 0 to 9 in every language. With `decimals` no more
 * than that many are typed, and `settle` fills them in once the person leaves.
 */
export function thousandsShape(locale: string, decimals?: number): Shape {
  const parts = new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(-1234567.5);
  const part = (type: string, otherwise: string): string => parts.find(one => one.type === type)?.value ?? otherwise;
  const [group, point] = [part('group', ','), part('decimal', '.')];
  const whole = new Intl.NumberFormat(locale, { numberingSystem: 'latn', maximumFractionDigits: 0 });
  const counts = (character: string): boolean => /[0-9]/.test(character) || character === point || character === '-';
  const read = (shown: string): string => {
    let plain = '';
    for (const character of shown) {
      if (/[0-9]/.test(character)) {
        if (decimals === undefined || !plain.includes('.') || plain.length - plain.indexOf('.') <= decimals) plain += character;
      } else if (character === point && decimals !== 0 && !plain.includes('.')) plain += '.';
      else if ((character === '-' || character === '−') && plain === '') plain = '-';
    }
    return plain;
  };
  const write = (plain: string): string => {
    const found = /^(-?)([0-9]*)(\.[0-9]*)?$/.exec(plain);
    if (found === null) return plain;
    const [, minus = '', digits = '', rest] = found;
    // A leading zero is kept as typed: it may be on its way to being something else.
    const grouped = digits.length > 1 && digits.startsWith('0') ? digits : digits === '' ? '' : whole.format(BigInt(digits));
    return `${minus}${grouped}${rest === undefined ? '' : `${point}${rest.slice(1)}`}`;
  };
  return {
    read,
    write,
    before: (shown, at) => read(shown.slice(0, at)).length,
    after: (shown, count) => {
      const written = write(read(shown));
      let seen = 0;
      for (let at = 0; at < written.length; at += 1) {
        if (seen === count) return at;
        if (counts(written[at] as string) && written[at] !== group) seen += 1;
      }
      return written.length;
    },
    complete: plain => plain !== '-' && plain !== '.',
    ...(decimals === undefined ? {} : { settle: (plain: string) => fixed(plain, decimals) }),
  };
}

/**
 * A grouped number written as money in `currency`, or as a percent, with the sign where the language puts it: `$1,234.50`,
 * `1 234,50 €`, `45 %`. The plain value is the number alone, so 45 percent is 45. Money has the currency's own decimals.
 */
export function signedShape(locale: string, currency: string | undefined, decimals?: number): Shape {
  const asked: Intl.NumberFormatOptions = currency === undefined ? { style: 'unit', unit: 'percent' } : { style: 'currency', currency };
  let format: Intl.NumberFormat;
  try {
    format = new Intl.NumberFormat(locale, { numberingSystem: 'latn', ...asked });
  } catch {
    // Not a currency code: the number alone.
    return thousandsShape(locale, decimals);
  }
  const own = currency === undefined ? decimals : (decimals ?? format.resolvedOptions().maximumFractionDigits);
  const base = thousandsShape(locale, own);
  const parts = format.formatToParts(1);
  const first = parts.findIndex(one => one.type === 'integer');
  const last = parts.findLastIndex(one => one.type === 'integer' || one.type === 'decimal' || one.type === 'fraction');
  const words = (from: number, to?: number): string => parts.slice(from, to).map(one => one.value).join('');
  const [before, after] = [words(0, first), words(last + 1)];
  /** The words without the sign, and how much of the sign stood before a place in them. */
  const bare = (shown: string): [string, number] => {
    const minus = /^[-−]/.test(shown) ? 1 : 0;
    let [head, rest] = [shown.slice(0, minus), shown.slice(minus)];
    const cut = before !== '' && rest.startsWith(before) ? before.length : 0;
    rest = rest.slice(cut);
    // A sign may hold a point of its own, so it is taken off before the digits are read.
    for (const sign of [after, after.trim(), before.trim()]) if (sign !== '') rest = rest.split(sign).join('');
    return [head + rest, cut];
  };
  const write = (plain: string): string => {
    const written = base.write(plain);
    if (!/[0-9]/.test(written)) return written;
    const minus = written.startsWith('-') ? 1 : 0;
    return `${written.slice(0, minus)}${before}${written.slice(minus)}${after}`;
  };
  return {
    ...base,
    read: shown => base.read(bare(shown)[0]),
    write,
    before: (shown, at) => {
      const [kept, cut] = bare(shown);
      return base.before(kept, Math.max(0, at - cut));
    },
    after: (shown, count) => {
      const kept = base.write(base.read(bare(shown)[0]));
      const at = base.after(kept, count);
      return at + (/[0-9]/.test(kept) && (!kept.startsWith('-') || at > 0) ? before.length : 0);
    },
  };
}

/** A plain number with this many decimals: filled with noughts, or rounded where it holds more. */
function fixed(plain: string, decimals: number): string {
  const found = /^(-?)([0-9]*)(?:\.([0-9]*))?$/.exec(plain);
  if (found === null) return plain;
  const [, minus = '', whole = '', part = ''] = found;
  if (whole === '' && part === '') return plain;
  if (part.length > decimals) return Number(plain).toFixed(decimals);
  return `${minus}${whole === '' ? '0' : whole}${decimals === 0 ? '' : `.${part.padEnd(decimals, '0')}`}`;
}

/** A plain number moved by a step and held between its ends, with no more decimals than it or the step has. */
export function stepped(plain: string, by: number, min: number | undefined, max: number | undefined): string {
  const places = (value: string): number => value.split('.')[1]?.length ?? 0;
  const moved = (Number(plain) || 0) + by;
  const held = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, moved));
  return held.toFixed(Math.min(20, Math.max(places(plain), places(String(by)))));
}

/** A control whose shown words are not its value says its value here. */
interface Plain {
  irPlain?: () => string;
}

/** The value of a control: what was typed, without the marks a mask or a format puts in. */
export const plainOf = (control: { readonly value: string }): string => (control as Plain).irPlain?.() ?? control.value;

/**
 * Puts a shape on an input. The words are shaped as they are typed, pasted or composed, and the caret stays beside what it was
 * beside. A form's data holds the plain value. `shape` is asked each time, so a changed setting or language is followed.
 */
export function shaped(input: HTMLInputElement, shape: () => Shape | undefined): void {
  let plain = '';
  const reshape = (event?: Event): void => {
    const now = shape();
    // An input method is still putting a character together.
    if (now === undefined || (event as InputEvent | undefined)?.isComposing === true) return;
    if (now.later === true) {
      plain = now.read(input.value);
      return;
    }
    const shown = input.value;
    const caret = input.selectionStart ?? shown.length;
    let next = now.read(shown);
    let count = now.before(shown, caret);
    // A mark was deleted: the character beside it goes in its place, or the key would seem to do nothing.
    const kind = (event as InputEvent | undefined)?.inputType ?? '';
    if (next === plain && kind.startsWith('delete')) {
      if (kind === 'deleteContentBackward' && count > 0) next = next.slice(0, (count -= 1)) + next.slice(count + 1);
      else if (kind === 'deleteContentForward') next = next.slice(0, count) + next.slice(count + 1);
    }
    plain = next;
    const written = now.write(next);
    if (written === shown) return;
    input.value = written;
    if (event !== undefined) {
      const at = caret >= shown.length ? written.length : now.after(written, count);
      input.setSelectionRange(at, at);
    }
  };
  input.addEventListener('input', reshape);
  input.addEventListener('compositionend', reshape);
  // Words put in by a script, such as a behaviour that keeps the box and the page in step.
  input.addEventListener('irshape', () => {
    const now = shape();
    if (now !== undefined) input.value = now.write((plain = input.value));
  });
  (input as Plain).irPlain = () => shape()?.read(input.value) ?? input.value;
}

/** The forms already asked to hold plain values. */
const sending = new WeakSet<HTMLFormElement>();

/**
 * A form's data holds the plain value of each shaped field in it, under its name. The browser has already chosen what is sent,
 * so a disabled field stays out, and fields that share a name each keep a value of their own, in their order.
 */
export function sendPlain(input: HTMLInputElement): void {
  const form = input.form;
  if (form === null || sending.has(form)) return;
  sending.add(form);
  form.addEventListener('formdata', event => {
    const { formData } = event;
    const sent = new Map<string, FormDataEntryValue[]>();
    for (const one of form.elements) {
      if (!(one instanceof HTMLInputElement) || (one as Plain).irPlain === undefined || one.name === '' || one.matches(':disabled')) continue;
      const values = sent.get(one.name) ?? formData.getAll(one.name);
      sent.set(one.name, values);
      const plain = plainOf(one);
      const at = values.indexOf(one.value);
      if (at >= 0) values[at] = plain;
    }
    for (const [name, [first, ...rest]] of sent) {
      // `set` keeps the field's place among the others.
      if (first !== undefined) formData.set(name, first);
      for (const value of rest) formData.append(name, value);
    }
  });
}
