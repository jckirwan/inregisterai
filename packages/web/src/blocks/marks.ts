/**
 * A copy of a text box's words laid where the box is (0194), so a place in them can be measured, or some of them underlined,
 * with the box left as the plain field it is. Nothing here runs for a field that does not ask.
 */

/** The styles that decide where each letter of a text box lands. */
const LAID = ['box-sizing', 'width', 'padding-block-start', 'padding-block-end', 'padding-inline-start', 'padding-inline-end', 'border-block-start-width', 'border-block-end-width', 'border-inline-start-width', 'border-inline-end-width', 'border-style', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'word-spacing', 'line-height', 'text-transform', 'text-indent', 'text-align', 'direction'] as const;

/** Where the caret before `at` is on the screen: its left edge, its top and the height of its line. */
export function caretPoint(field: HTMLInputElement | HTMLTextAreaElement, at: number): { left: number; top: number; height: number } {
  const doc = field.ownerDocument;
  const box = field.getBoundingClientRect();
  const style = getComputedStyle(field);
  const copy = doc.createElement('div');
  for (const name of LAID) copy.style.setProperty(name, style.getPropertyValue(name));
  const lines = field.localName === 'textarea';
  Object.assign(copy.style, { position: 'fixed', top: `${box.top}px`, left: `${box.left}px`, visibility: 'hidden', whiteSpace: lines ? 'pre-wrap' : 'pre', overflowWrap: lines ? 'break-word' : 'normal' });
  copy.textContent = field.value.slice(0, at);
  const mark = doc.createElement('span');
  mark.textContent = field.value.slice(at, at + 1) || '.';
  copy.append(mark);
  doc.body.append(copy);
  const found = mark.getBoundingClientRect();
  copy.remove();
  return { left: found.left - field.scrollLeft, top: found.top - field.scrollTop, height: found.height };
}

/** Words that start with one of the signs, such as `@ada` or `#release`, as pieces of the whole: the odd ones are marked. */
export function marked(words: string, signs: string): string[] {
  const set = signs.replace(/[\\\]^-]/g, '\\$&');
  return set === '' ? [words] : words.split(new RegExp(`(?<=^|\\s)([${set}][^\\s${set}]+)`, 'u'));
}

/**
 * Underlines the words of a text box that start with a sign. The copy lies over the box, takes no press, is hidden from a
 * screen reader, and its letters are not drawn: only the lines under the marked words are.
 */
export class Marks {
  readonly #copy = document.createElement('div');
  readonly #field: HTMLTextAreaElement;
  #signs = '';
  /** The signs and the words the copy was last drawn with. */
  #drawn: string | undefined;
  #sized: ResizeObserver | undefined;

  constructor(field: HTMLTextAreaElement) {
    this.#field = field;
    this.#copy.setAttribute('aria-hidden', 'true');
    field.addEventListener('input', this.#draw);
    field.addEventListener('scroll', this.#follow);
    if (typeof ResizeObserver === 'function') {
      this.#sized = new ResizeObserver(this.#draw);
      this.#sized.observe(field);
    }
  }

  readonly #follow = (): void => {
    this.#copy.scrollTop = this.#field.scrollTop;
  };

  readonly #draw = (): void => {
    const field = this.#field;
    const copy = this.#copy;
    const drawn = `${this.#signs}\n${field.value}`;
    // A box of another size has the same words.
    if (drawn !== this.#drawn) copy.replaceChildren(
      ...marked(field.value, this.#signs).map((piece, at) => {
        if (at % 2 === 0) return document.createTextNode(piece);
        const mark = document.createElement('mark');
        mark.textContent = piece;
        return mark;
      }),
      // A last empty line keeps its height, as it does in the box.
      document.createTextNode('\u200b'),
    );
    this.#drawn = drawn;
    Object.assign(copy.style, { top: `${field.offsetTop}px`, left: `${field.offsetLeft}px`, width: `${field.offsetWidth}px`, height: `${field.offsetHeight}px` });
    this.#follow();
  };

  /** Draws with these signs, the copy laid over the box as it is now. */
  draw(signs: string): void {
    this.#signs = signs;
    if (this.#copy.parentElement !== this.#field.parentElement) this.#field.after(this.#copy);
    this.#copy.className = `${this.#field.className} ir-marks`;
    this.#draw();
  }

  remove(): void {
    this.#sized?.disconnect();
    this.#field.removeEventListener('input', this.#draw);
    this.#field.removeEventListener('scroll', this.#follow);
    this.#copy.remove();
  }
}
