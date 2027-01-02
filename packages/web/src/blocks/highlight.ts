import { IrBlock, reflect } from './base.ts';
import { isStep } from './rich-marks.ts';

/** A text without its accents, and for each place in it, the place in the text it came from. */
function folded(text: string): { readonly plain: string; readonly from: readonly number[] } {
  let plain = '';
  const from: number[] = [];
  let at = 0;
  for (const letter of text) {
    for (const part of letter.normalize('NFD').replace(/\p{M}/gu, '')) {
      for (let unit = 0; unit < part.length; unit += 1) from.push(at);
      plain += part;
    }
    at += letter.length;
  }
  from.push(text.length);
  return { plain, from };
}

/**
 * Where each of the words looked for stands in the text, without regard to capitals, in order, none over another, and which
 * of the words it is. With `noaccents` an accent is not regarded either.
 */
export function foundIn(text: string, wanted: readonly string[], noaccents = false): (readonly [from: number, to: number, term: number])[] {
  const read = (words: string): string => (noaccents ? folded(words).plain : words);
  const terms = wanted.map((term, index) => [read(term), index] as const).filter(([term]) => term.trim() !== '').sort((a, b) => b[0].length - a[0].length);
  if (terms.length === 0) return [];
  // Each term is a group of its own, so a match says which term it is.
  const pattern = new RegExp(terms.map(([term]) => `(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`).join('|'), 'giu');
  const plain = noaccents ? folded(text) : undefined;
  return [...(plain?.plain ?? text).matchAll(pattern)].map(match => {
    const group = match.findIndex((one, index) => index > 0 && one !== undefined) - 1;
    const [start, end] = [match.index, match.index + match[0].length];
    // The end of a letter is where the next one starts, so an accent written on its own goes with its letter.
    let stop = end;
    if (plain !== undefined) while (stop < plain.plain.length && plain.from[stop] === plain.from[end - 1]) stop += 1;
    return [plain === undefined ? start : plain.from[start]!, plain === undefined ? end : plain.from[stop]!, terms[group]![1]] as const;
  });
}

/**
 * `ir-highlight`: marks words as found or important. Text slot: `text`. Props: `size`, `leading`, `wash` (the mark's own colour), and
 * `find` or `terms` (with `washes`, a colour for each in order, and `noaccents`): with either, the whole text is drawn as running words and only what is found in it is marked.
 */
export class IrHighlight extends IrBlock {
  static readonly observedAttributes = ['text', 'size', 'wash', 'find', 'terms', 'washes', 'noaccents', 'leading'] as const;

  declare text: string;

  /** A list handed in as a property, or JSON in the attribute. */
  declare terms: unknown;

  /** As `terms`, a list handed in. */
  declare washes: unknown;

  #listed(value: unknown): string[] {
    let given = value;
    if (typeof given === 'string') {
      try {
        given = JSON.parse(given || 'null') as unknown;
      } catch {
        return [];
      }
    }
    return Array.isArray(given) ? given.filter((one): one is string => typeof one === 'string') : [];
  }

  protected override update(): void {
    this.paint('ir:inline');
    const text = this.getAttribute('text') ?? '';
    const size = this.looks(['size']);
    const sized = `${size === '' ? 'ir:text-ir-size-body' : size} ${this.looks(['leading'])}`.trim();
    const wash = this.scaleStep('wash', '');
    const fill = wash === '' ? 'ir:bg-ir-mark-surface ir:text-ir-mark-ink' : `ir-wash-${wash}`;
    const terms = this.#listed(this.terms);
    const washes = this.#listed(this.washes);
    const find = this.getAttribute('find');
    if (find === null && !this.hasAttribute('terms') && terms.length === 0) {
      // What a server drew from terms, which are a list, is left until they are handed over here.
      if (this.terms === '' && this.querySelector(':scope > span > mark') !== null && this.leftToDrawer()) return;
      const mark = this.inner('mark');
      mark.className = `${fill} ir:px-ir-1 ir:font-ir-body ${sized}`;
      this.setText(mark, text);
      return;
    }
    const wanted = [find ?? '', ...terms];
    const line = this.inner('span');
    line.className = `ir:font-ir-body ${sized}`;
    const nodes: Node[] = [];
    let at = 0;
    for (const [from, to, term] of foundIn(text, wanted, this.flag('noaccents'))) {
      if (from > at) nodes.push(document.createTextNode(text.slice(at, from)));
      // No room at its sides: a mark inside a word must not push its letters apart.
      const mark = document.createElement('mark');
      // `wanted` starts with `find`, and the washes are the terms' in their order.
      const own = washes[term - 1];
      // A list may come from data, so a value that is not a step makes no class.
      mark.className = isStep(own) ? `ir-wash-${own}` : fill;
      mark.textContent = text.slice(from, to);
      nodes.push(mark);
      at = to;
    }
    if (at < text.length || nodes.length === 0) nodes.push(document.createTextNode(text.slice(at)));
    this.fillWith(line, nodes);
  }
}

reflect(IrHighlight);
