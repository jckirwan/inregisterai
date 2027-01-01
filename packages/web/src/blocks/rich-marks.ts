/**
 * The marks on words inside rich text, drawn the same way by `rich-text` and by its editor: a mark, strong words, emphasis,
 * a line under, a line through, code and a key. Every word is set as plain text, so nothing in a value can become markup.
 */
export interface Marks {
  readonly bold?: boolean;
  readonly emphasis?: boolean;
  /** A line under the words. */
  readonly underline?: boolean;
  /** Struck through: words that no longer hold, drawn as removed. */
  readonly strike?: boolean;
  /** A word or two of code. */
  readonly code?: boolean;
  /** A key to press. */
  readonly key?: boolean;
  /** Marked as found or important. */
  readonly mark?: boolean;
  /** The mark's own colour: a step of the wash scale. */
  readonly wash?: string;
  /** The words' colour: a step of the tone scale. */
  readonly tone?: string;
}

export const MARK_NAMES = ['code', 'key', 'strike', 'underline', 'emphasis', 'bold', 'mark'] as const;
export type MarkName = (typeof MARK_NAMES)[number];

/** A step of a scale as content writes it. Anything else makes no class. */
export const isStep = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);

function wrap<K extends keyof HTMLElementTagNameMap>(element: HTMLElementTagNameMap[K], node: Node, classes = ''): HTMLElementTagNameMap[K] {
  if (classes !== '') element.className = classes;
  element.append(node);
  return element;
}

/** The words in their marks, the innermost first. `struck` is what a screen reader hears before struck words. */
export function markedWords(words: string, marks: Marks, struck = ''): Node {
  let node: Node = document.createTextNode(words);
  if (marks.code === true) node = wrap(document.createElement('code'), node, 'ir:font-ir-code');
  if (marks.key === true) node = wrap(document.createElement('kbd'), node, 'ir:ir-frame-rule ir:rounded-ir-control ir:px-ir-1 ir:font-ir-code');
  if (marks.strike === true) {
    const removed = wrap(document.createElement('del'), node);
    if (struck !== '') {
      const label = document.createElement('span');
      label.className = 'ir:sr-only';
      label.textContent = `${struck}: `;
      removed.prepend(label);
    }
    node = removed;
  }
  if (marks.underline === true) node = wrap(document.createElement('u'), node);
  if (marks.emphasis === true) node = wrap(document.createElement('em'), node);
  if (marks.bold === true) node = wrap(document.createElement('strong'), node, 'ir:font-(weight:--weight-bold)');
  if (marks.mark === true) node = wrap(document.createElement('mark'), node, isStep(marks.wash) ? `ir-wash-${marks.wash}` : 'ir:bg-ir-mark-surface ir:text-ir-mark-ink');
  if (isStep(marks.tone)) node = wrap(document.createElement('span'), node, `ir-tone-${marks.tone}`);
  return node;
}
