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
        if (this.#pieces) mark.dataset['irToken'] = '';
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

  /** Whether each marked word is one piece (`signlook: tokens`). */
  #pieces = false;
  /** Where the word being typed starts: its letters are still deleted one by one. */
  #typing = -1;

  /** Draws with these signs, the copy laid over the box as it is now. With `pieces` each marked word is filled and is one piece. */
  draw(signs: string, pieces = false): void {
    if (pieces !== this.#pieces) {
      this.#pieces = pieces;
      this.#drawn = undefined;
      this.#listen(pieces);
    }
    this.#signs = signs;
    if (this.#copy.parentElement !== this.#field.parentElement) this.#field.after(this.#copy);
    this.#copy.className = `${this.#field.className} ir-marks`;
    this.#draw();
  }

  #listen(on: boolean): void {
    const change = on ? 'addEventListener' : 'removeEventListener';
    const field = this.#field;
    field[change]('keydown', this.#key as EventListener);
    field[change]('input', this.#typed as EventListener);
    field[change]('pointerdown', this.#stop as EventListener);
    field[change]('pointerup', this.#press as EventListener);
  }

  /** The piece that holds a place: `test` says which of its two ends count. */
  #piece(test: (start: number, end: number) => boolean): [number, number] | undefined {
    let start = 0;
    for (const [at, piece] of marked(this.#field.value, this.#signs).entries()) {
      const end = start + piece.length;
      if (at % 2 === 1 && test(start, end)) return [start, end];
      start = end;
    }
    return undefined;
  }

  readonly #typed = (event: Event): void => {
    const caret = this.#field.selectionStart;
    const found = this.#piece((start, end) => start < caret && caret <= end);
    if (found === undefined) this.#typing = -1;
    else if ((event as InputEvent).inputType?.startsWith('insert') === true) this.#typing = found[0];
    else if (found[0] !== this.#typing) this.#typing = -1;
  };

  readonly #stop = (): void => {
    this.#typing = -1;
  };

  /** A press inside a piece takes the whole of it. */
  readonly #press = (): void => {
    const field = this.#field;
    const caret = field.selectionStart;
    if (caret !== field.selectionEnd) return;
    const found = this.#piece((start, end) => start < caret && caret < end);
    if (found !== undefined) field.setSelectionRange(...found);
  };

  /** Backspace, Delete and the arrows take a whole piece at a time. */
  readonly #key = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const field = this.#field;
    const [from, to] = [field.selectionStart, field.selectionEnd];
    if (event.key === 'Backspace' || event.key === 'Delete') {
      if (from !== to || field.readOnly || field.getAttribute('aria-disabled') === 'true') return;
      const back = event.key === 'Backspace';
      const found = this.#piece((start, end) => (back ? start < from && from <= end : start <= from && from < end));
      if (found === undefined || (back && found[0] === this.#typing)) return;
      event.preventDefault();
      field.setSelectionRange(...found);
      // The browser's own delete, so Control with Z brings the piece back.
      if (field.ownerDocument.execCommand?.('delete') !== true) {
        field.setRangeText('', ...found, 'end');
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }
    if (event.key === 'Home' || event.key === 'End') this.#typing = -1;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    this.#typing = -1;
    const forward = (event.key === 'ArrowRight') !== (getComputedStyle(field).direction === 'rtl');
    // The end of the selection that moves: its start where it was drawn backwards.
    const backwards = field.selectionDirection === 'backward';
    const moving = from === to ? from : backwards ? from : to;
    const found = this.#piece((start, end) => (forward ? start <= moving && moving < end : start < moving && moving <= end));
    if (found === undefined) return;
    event.preventDefault();
    const next = forward ? found[1] : found[0];
    if (!event.shiftKey) return field.setSelectionRange(next, next);
    const anchor = from === to ? from : backwards ? to : from;
    field.setSelectionRange(Math.min(anchor, next), Math.max(anchor, next), next < anchor ? 'backward' : 'forward');
  };

  remove(): void {
    this.#listen(false);
    this.#sized?.disconnect();
    this.#field.removeEventListener('input', this.#draw);
    this.#field.removeEventListener('scroll', this.#follow);
    this.#copy.remove();
  }
}
