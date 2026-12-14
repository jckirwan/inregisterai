/**
 * A small hand-written reader for tags in JSX, HTML and Vue templates.
 * It is not a full parser. It finds tags, their attributes and the text between them,
 * which is all the scanner needs.
 */

export interface Attr {
  readonly name: string;
  /** The value without its quotes or braces. `null` for an attribute with no value. */
  readonly value: string | null;
  /** `text` for a quoted value, `code` for a `{...}` value, `none` when there is no value. */
  readonly kind: 'text' | 'code' | 'none';
}

export interface Tag {
  readonly name: string;
  readonly closing: boolean;
  readonly selfClosing: boolean;
  readonly attrs: readonly Attr[];
  readonly start: number;
  readonly end: number;
}

export interface MarkupHandlers {
  readonly tag: (tag: Tag) => void;
  /** Called with the raw source between two tags. */
  readonly text: (raw: string, offset: number) => void;
  /** Called at a `<` and a name that could not be read as a tag. Left out where a `<` may be a comparison. */
  readonly unreadable?: (offset: number) => void;
}

const MAX_TAG_LENGTH = 6000;

/** Replaces comments with spaces and keeps every line break, so offsets and line numbers stay true. */
export function blankComments(source: string, style: 'script' | 'css' | 'html'): string {
  const out = source.split('');
  const blank = (from: number, to: number): void => {
    for (let i = from; i < to && i < out.length; i++) if (out[i] !== '\n') out[i] = ' ';
  };
  let i = 0;
  while (i < source.length) {
    const two = source.slice(i, i + 2);
    const char = source.charAt(i);
    if (two === '/*') {
      const close = source.indexOf('*/', i + 2);
      const end = close === -1 ? source.length : close + 2;
      blank(i, end);
      i = end;
    } else if (style === 'html' && source.startsWith('<!--', i)) {
      const close = source.indexOf('-->', i + 4);
      const end = close === -1 ? source.length : close + 3;
      blank(i, end);
      i = end;
    } else if (style === 'script' && two === '//' && source.charAt(i - 1) !== ':') {
      const close = source.indexOf('\n', i);
      const end = close === -1 ? source.length : close;
      blank(i, end);
      i = end;
    } else if (style === 'script' && (char === '"' || char === "'")) {
      // A string ends at its closing quote or at the end of the line, whichever comes first.
      // The line limit keeps an apostrophe in on-screen text from swallowing the rest of the file.
      let j = i + 1;
      while (j < source.length && source.charAt(j) !== char && source.charAt(j) !== '\n') j += source.charAt(j) === '\\' ? 2 : 1;
      i = j + 1;
    } else {
      i += 1;
    }
  }
  return out.join('');
}

/** Given the index of a `{`, returns the index just past its matching `}`, or -1. */
export function skipBraces(source: string, open: number): number {
  let depth = 0;
  let i = open;
  while (i < source.length) {
    const char = source.charAt(i);
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    } else if (char === '"' || char === "'" || char === '`') {
      let j = i + 1;
      while (j < source.length && source.charAt(j) !== char) {
        if (char !== '`' && source.charAt(j) === '\n') break;
        j += source.charAt(j) === '\\' ? 2 : 1;
      }
      i = j;
    }
    i += 1;
  }
  return -1;
}

function matchAt(pattern: RegExp, source: string, at: number): string | null {
  pattern.lastIndex = at;
  const match = pattern.exec(source);
  return match === null ? null : match[0];
}

const TAG_NAME = /[A-Za-z][\w.:-]*/y;
const ATTR_NAME = /[@:#A-Za-z_][\w:.@|-]*/y;
/** In a template, an attribute name is anything up to a space, an `=` or the end of the tag: `(click)`, `[attr.x]`, `*ngIf`. */
const TEMPLATE_ATTR_NAME = /[^\s"'<>\/={}`][^\s"'<>\/={}`]*/y;
const SPACE = /\s*/y;
const BARE_VALUE = /[^\s>"'=`]+/y;

/** Tries to read one tag starting at a `<`. Gives `null` when the text there is not a tag. */
export function readTag(source: string, start: number, jsx: boolean): Tag | null {
  let i = start + 1;
  const closing = source.charAt(i) === '/';
  if (closing) i += 1;
  let name = matchAt(TAG_NAME, source, i);
  if (name === null) {
    // `<>` and `</>` group things in JSX without drawing anything.
    if (jsx && source.charAt(i) === '>') return { name: '', closing, selfClosing: false, attrs: [], start, end: i + 1 };
    return null;
  }
  if (name.endsWith('-') || name.endsWith('.') || name.endsWith(':')) name = name.slice(0, -1);
  i += name.length;
  const attrs: Attr[] = [];
  for (;;) {
    if (i - start > MAX_TAG_LENGTH) return null;
    const space = matchAt(SPACE, source, i) ?? '';
    i += space.length;
    const char = source.charAt(i);
    if (char === '>') return { name, closing, selfClosing: false, attrs, start, end: i + 1 };
    if (char === '/' && source.charAt(i + 1) === '>') return { name, closing, selfClosing: true, attrs, start, end: i + 2 };
    if (closing || char === '') return null;
    if (attrs.length > 0 || name.length > 0) {
      // An attribute must be set apart from what came before it.
      if (space.length === 0) return null;
    }
    if (jsx && char === '{') {
      const end = skipBraces(source, i);
      if (end === -1) return null;
      i = end;
      continue;
    }
    const attrName = matchAt(jsx ? ATTR_NAME : TEMPLATE_ATTR_NAME, source, i);
    if (attrName === null) return null;
    i += attrName.length;
    const afterName = i + (matchAt(SPACE, source, i) ?? '').length;
    if (source.charAt(afterName) !== '=') {
      attrs.push({ name: attrName, value: null, kind: 'none' });
      continue;
    }
    i = afterName + 1;
    i += (matchAt(SPACE, source, i) ?? '').length;
    const quote = source.charAt(i);
    if (quote === '"' || quote === "'") {
      const close = source.indexOf(quote, i + 1);
      if (close === -1) return null;
      attrs.push({ name: attrName, value: source.slice(i + 1, close), kind: 'text' });
      i = close + 1;
    } else if (quote === '{') {
      if (!jsx) return null;
      const end = skipBraces(source, i);
      if (end === -1) return null;
      const inner = source.slice(i + 1, end - 1).trim();
      const literal = /^(['"`])([^'"`$\\]*)\1$/.exec(inner);
      attrs.push(literal === null ? { name: attrName, value: inner, kind: 'code' } : { name: attrName, value: literal[2] ?? '', kind: 'text' });
      i = end;
    } else {
      if (jsx) return null;
      const bare = matchAt(BARE_VALUE, source, i);
      if (bare === null) return null;
      attrs.push({ name: attrName, value: bare, kind: 'text' });
      i += bare.length;
    }
  }
}

const RAW_TEXT = new Set(['script', 'style']);

/**
 * Walks a source text and reports each tag and each stretch of source between tags.
 * With `jsx` set, a `<` that follows a name (as in `useState<string>`) is read as a type, not a tag.
 */
export function walkMarkup(source: string, jsx: boolean, handlers: MarkupHandlers): void {
  let position = 0;
  let textStart = -1;
  while (position < source.length) {
    const open = source.indexOf('<', position);
    if (open === -1) break;
    position = open + 1;
    if (jsx && source.charAt(open + 1) !== '/' && /[\w$.)\]]/.test(source.charAt(open - 1))) continue;
    const tag = readTag(source, open, jsx);
    if (tag === null) {
      if (handlers.unreadable !== undefined && /[A-Za-z]/.test(source.charAt(open + 1))) handlers.unreadable(open);
      continue;
    }
    if (textStart !== -1 && open > textStart) handlers.text(source.slice(textStart, open), textStart);
    handlers.tag(tag);
    position = tag.end;
    textStart = tag.end;
    if (!tag.closing && !tag.selfClosing && RAW_TEXT.has(tag.name.toLowerCase())) {
      const close = source.toLowerCase().indexOf(`</${tag.name.toLowerCase()}`, tag.end);
      if (close === -1) break;
      position = close;
      textStart = close;
    }
  }
}
