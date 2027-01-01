import { CODE_CLASSES, held, isCodeLanguage, loadColour, type CodePart } from '../code-colour-load.ts';
import { compareText, type ChangedPart } from '../compare-text.ts';
import { IrBlock, reflect } from './base.ts';

type LineKind = 'marked' | 'added' | 'removed';

interface Line {
  readonly parts: readonly (CodePart & { readonly changed?: boolean })[];
  readonly kind?: LineKind;
}

/** The sign at the start of a line that says what changed, so it is never told by colour alone. */
/** Written out whole, so the stylesheet's build finds it. */
const LINE_ROW = 'ir:ir-code-line';
const SIGNS: Readonly<Record<LineKind, string>> = { marked: '', added: '+', removed: '-' };

/** The most line numbers one setting is read to. */
const MOST_NUMBERED = 10_000;

/** The line numbers a setting names, such as "2,4-6". Anything else in it names none. */
function numbered(written: string | null): Set<number> {
  const found = new Set<number>();
  // One budget for all the pieces, so many ranges cost no more than one.
  let left = MOST_NUMBERED;
  for (const piece of (written ?? '').split(',')) {
    const match = /^\s*(\d{1,6})\s*(?:-\s*(\d{1,6})\s*)?$/.exec(piece);
    if (match === null) continue;
    const from = Number(match[1]);
    const to = Number(match[2] ?? match[1]);
    for (let at = from; at <= to && left > 0; at += 1, left -= 1) found.add(at);
  }
  return found;
}

/** Coloured parts cut at each new line. */
function inLines(parts: readonly CodePart[]): CodePart[][] {
  const lines: CodePart[][] = [[]];
  for (const part of parts) {
    part.text.split('\n').forEach((text, index) => {
      if (index > 0) lines.push([]);
      if (text !== '') lines[lines.length - 1]!.push(part.kind === undefined ? { text } : { text, kind: part.kind });
    });
  }
  return lines;
}

/** Coloured parts of one line, cut again where what changed in it starts and ends. */
function withChanges(parts: readonly CodePart[], changes: readonly ChangedPart[]): (CodePart & { changed: boolean })[] {
  const out: (CodePart & { changed: boolean })[] = [];
  let change = 0;
  let used = 0;
  for (const part of parts) {
    let rest = part.text;
    while (rest !== '') {
      const now = changes[change];
      const room = now === undefined ? rest.length : now.text.length - used;
      const text = rest.slice(0, room);
      out.push({ ...part, text, changed: now?.changed === true });
      rest = rest.slice(text.length);
      used += text.length;
      if (now !== undefined && used >= now.text.length) {
        change += 1;
        used = 0;
      }
    }
  }
  return out;
}

/**
 * `ir-code-sample`: shows a piece of code exactly as written. Text slots: `code`, and `markedlabel`, `addedlabel` and
 * `removedlabel`, what a screen reader hears before such a line. Props: `language` (colours it), `linenumbers` with
 * `firstline`, `wraplines`, `marked`, `added` and `removed` (line numbers, such as "2,4-6"), `was` (the code as it was, so
 * the changes are worked out), `look`, `size`, `tone`, `padding` and `round`.
 *
 * It draws `<pre><code>` and sets every word with textContent, so it is never read as markup.
 * A line that is too wide scrolls inside the block and never widens the page.
 * Code reads left to right in every language, so the block says so itself.
 */
export class IrCodeSample extends IrBlock {
  static readonly observedAttributes = ['code', 'language', 'linenumbers', 'firstline', 'wraplines', 'marked', 'added', 'removed', 'was', 'look', 'size', 'tone', 'padding', 'round', 'markedlabel', 'addedlabel', 'removedlabel'] as const;

  declare code: string;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0 ir:max-w-full');
    const frame = this.inner('pre');
    frame.dir = 'ltr';
    // A box that scrolls must be reachable from the keyboard.
    frame.tabIndex = 0;
    const bare = this.getAttribute('look') === 'bare';
    const size = this.looks(['size']);
    const tone = this.scaleStep('tone', '');
    const rounded = this.looks(['round']);
    const padded = this.space(['padding']);
    const look = [
      bare ? '' : 'ir:ir-frame-rule ir:bg-ir-highlight',
      rounded === '' ? (bare ? '' : 'ir:rounded-ir-card') : rounded,
      padded === '' ? (bare ? '' : 'ir:p-ir-4') : padded,
      size === '' ? (bare ? 'ir:text-ir-size-body' : 'ir:text-ir-size-small') : size,
      tone === '' ? 'ir:text-ir-ink' : `ir-tone-${tone} ir:ir-code-toned`,
      this.flag('wraplines') ? 'ir:whitespace-pre-wrap ir:wrap-anywhere' : '',
    ];
    frame.className = `ir:ir-focus ir:relative ir:max-w-full ir:overflow-x-auto ir:text-start ir:font-ir-code ir:leading-relaxed ir:[scrollbar-color:var(--color-muted)_transparent] ir:[scrollbar-width:thin] ${look.filter(one => one !== '').join(' ')}`;
    let code = frame.firstElementChild;
    if (code === null || code.localName !== 'code' || frame.childElementCount !== 1) {
      code = document.createElement('code');
      frame.replaceChildren(code);
    }
    code.className = 'ir:font-ir-code';
    const written = this.getAttribute('code') ?? '';
    const language = this.getAttribute('language');
    const coloured = isCodeLanguage(language) ? held.colour : undefined;
    // Plain until the colouring is here, then drawn again.
    if (isCodeLanguage(language) && coloured === undefined) loadColour(() => this.redraw());
    const colour = coloured !== undefined && isCodeLanguage(language) ? (text: string) => coloured.colourCode(text, language) : (text: string): CodePart[] => [{ text }];
    const before = this.getAttribute('was');
    const lined = before !== null || ['linenumbers', 'marked', 'added', 'removed'].some(name => this.hasAttribute(name));
    if (!lined) {
      if (coloured !== undefined) this.fillWith(code, colour(written).map(part => this.#part(part)));
      else this.setText(code, written);
      return;
    }
    this.fillWith(code, this.#lines(written, before, colour));
  }

  #lines(written: string, before: string | null, colour: (text: string) => CodePart[]): Node[] {
    let lines: Line[];
    if (before === null) {
      const marked = numbered(this.getAttribute('marked'));
      const added = numbered(this.getAttribute('added'));
      const removed = numbered(this.getAttribute('removed'));
      lines = inLines(colour(written)).map((parts, index) => {
        const at = index + 1;
        const kind: LineKind | undefined = removed.has(at) ? 'removed' : added.has(at) ? 'added' : marked.has(at) ? 'marked' : undefined;
        return kind === undefined ? { parts } : { parts, kind };
      });
    } else {
      lines = compareText(before, written).map(line => {
        const parts = withChanges(colour(line.text), line.parts);
        return line.kind === 'same' ? { parts } : { parts, kind: line.kind };
      });
    }
    const first = this.count('firstline') ?? 1;
    const numbers = this.flag('linenumbers');
    // The sign has its column only when some line has one, so plain numbered code is not pushed in.
    const signed = lines.some(line => line.kind === 'added' || line.kind === 'removed');
    const widest = String(first + lines.length - 1).length;
    return lines.map((line, index) => {
      const row = document.createElement('span');
      row.className = `${LINE_ROW}${line.kind === undefined ? '' : ` ir-code-line-${line.kind}`}`;
      if (numbers) {
        // The number is drawn from an attribute, so selecting the code does not take it.
        const gutter = document.createElement('span');
        gutter.className = 'ir:ir-code-gutter';
        gutter.dataset['irLine'] = String(first + index).padStart(widest, ' ');
        row.append(gutter);
      }
      if (signed) {
        const sign = document.createElement('span');
        sign.className = 'ir:ir-code-gutter';
        sign.setAttribute('aria-hidden', 'true');
        sign.dataset['irLine'] = line.kind === undefined ? ' ' : SIGNS[line.kind] || ' ';
        row.append(sign);
      }
      const said = line.kind === undefined ? '' : (this.getAttribute(`${line.kind}label`) ?? '');
      if (said !== '') {
        const label = document.createElement('span');
        label.className = 'ir:sr-only ir:select-none';
        label.textContent = `${said}: `;
        row.append(label);
      }
      row.append(...line.parts.map(part => this.#part(part)));
      return row;
    });
  }

  #part(part: CodePart & { readonly changed?: boolean }): Node {
    if (part.kind === undefined && part.changed !== true) return document.createTextNode(part.text);
    const span = document.createElement('span');
    span.className = `${part.kind === undefined ? '' : CODE_CLASSES[part.kind]}${part.changed === true ? ' ir-code-changed' : ''}`.trim();
    span.textContent = part.text;
    return span;
  }
}

reflect(IrCodeSample);
