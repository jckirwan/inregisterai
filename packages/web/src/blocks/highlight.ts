import { IrBlock, reflect } from './base.ts';

/** Where each of the words looked for stands in the text, without regard to capitals, in order, none over another. */
export function foundIn(text: string, wanted: readonly string[]): (readonly [from: number, to: number])[] {
  const terms = wanted.filter(term => term.trim() !== '').sort((a, b) => b.length - a.length);
  if (terms.length === 0) return [];
  const pattern = new RegExp(terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'giu');
  return [...text.matchAll(pattern)].map(match => [match.index, match.index + match[0].length] as const);
}

/**
 * `ir-highlight`: marks words as found or important. Text slot: `text`. Props: `size`, `wash` (the mark's own colour), and
 * `find` or `terms`: with either, the whole text is drawn as running words and only what is found in it is marked.
 */
export class IrHighlight extends IrBlock {
  static readonly observedAttributes = ['text', 'size', 'wash', 'find', 'terms'] as const;

  declare text: string;

  /** A list handed in as a property, or JSON in the attribute. */
  declare terms: unknown;

  #listed(): string[] {
    let given = this.terms;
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
    const sized = size === '' ? 'ir:text-ir-size-body' : size;
    const wash = this.scaleStep('wash', '');
    const fill = wash === '' ? 'ir:bg-ir-mark-surface ir:text-ir-mark-ink' : `ir-wash-${wash}`;
    const terms = this.#listed();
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
    for (const [from, to] of foundIn(text, wanted)) {
      if (from > at) nodes.push(document.createTextNode(text.slice(at, from)));
      // No room at its sides: a mark inside a word must not push its letters apart.
      const mark = document.createElement('mark');
      mark.className = fill;
      mark.textContent = text.slice(from, to);
      nodes.push(mark);
      at = to;
    }
    if (at < text.length || nodes.length === 0) nodes.push(document.createTextNode(text.slice(at)));
    this.fillWith(line, nodes);
  }
}

reflect(IrHighlight);
