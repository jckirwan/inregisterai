import { EMBEDDED, ecosystemById, holeEvent } from './ecosystems.ts';
import type { HoleKind } from './ecosystems.ts';
import { skipBraces } from './markup.ts';

/**
 * The tolerant part of the reader. Template syntax is HTML with holes in it. This turns each hole into blank space
 * (or, inside a tag, into a filler the tag reader can step over) and leaves the HTML around it as it was.
 * The text comes back the same length, with every line break where it was, so offsets and line numbers stay true.
 */

export interface Masked {
  readonly text: string;
  /** Holes that were opened and never closed. A file with one was not fully understood. */
  readonly unterminated: number;
}

const WORD = /[\w-]/;
const SPACE = /\s/;

/** Words after `@` that start a directive or a block, and may be followed by a space and then `(`. */
const DIRECTIVE_WORDS = new Set([
  'if', 'else', 'elseif', 'for', 'foreach', 'forelse', 'while', 'switch', 'case', 'default', 'empty', 'defer', 'placeholder', 'loading', 'error',
  'unless', 'isset', 'auth', 'guest', 'can', 'cannot', 'section', 'push', 'lock', 'using', 'try', 'catch', 'finally', 'do', 'for', 'each',
  'once', 'env', 'production', 'hasSection', 'sectionMissing', 'class', 'style', 'checked', 'selected', 'disabled', 'required', 'readonly',
  'include', 'extends', 'yield', 'stack', 'prepend', 'props', 'aware', 'json', 'vite', 'lang', 'let',
]);
/** `@name` alone on a line, with the rest of the line code. */
const LINE_DIRECTIVES = new Set(['model', 'using', 'page', 'inject', 'namespace', 'inherits', 'layout', 'attribute', 'typeparam', 'implements', 'rendermode', 'preservewhitespace', 'addTagHelper', 'removeTagHelper', 'tagHelperPrefix']);
/** A directive that opens a stretch of code to be skipped whole, and the word that ends it. */
const SKIP_TO_END: Readonly<Record<string, string>> = { php: '@endphp', verbatim: '@endverbatim' };
/** A block of code, not markup: `@code { ... }`. */
const CODE_BLOCKS = new Set(['code', 'functions']);

function closeOf(source: string, from: number, open: string, close: string): number {
  let depth = 0;
  for (let i = from; i < source.length; i++) {
    const char = source.charAt(i);
    if (char === '"' || char === "'") {
      const end = source.indexOf(char, i + 1);
      if (end === -1) return -1;
      i = end;
    } else if (char === open) depth += 1;
    else if (char === close) {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

interface Hole {
  /** The index just past the hole. */
  readonly end: number;
  /** Set when the hole opens a block whose `}` must be masked too. */
  readonly block?: boolean;
  readonly unterminated?: boolean;
}

export function maskHoles(source: string, kinds: readonly HoleKind[]): Masked {
  if (kinds.length === 0) return { text: source, unterminated: 0 };
  const use = new Set(kinds);
  const out = source.split('');
  let unterminated = 0;
  let inTag = false;
  let quote: string | null = null;
  let blockDepth = 0;
  let pendingRaw: string | null = null;

  const fill = (from: number, to: number, char: string): void => {
    for (let i = from; i < to && i < out.length; i++) if (out[i] !== '\n' && out[i] !== '\r') out[i] = char;
  };

  /** The fill for a hole: blank in text and in quotes, a name or value character where a tag needs one. */
  const filler = (from: number, to: number): string => {
    if (!inTag || quote !== null) return ' ';
    let back = from - 1;
    while (back >= 0 && source.charAt(back) === ' ') back -= 1;
    if (source.charAt(back) === '=') return '_';
    const before = source.charAt(from - 1);
    const after = source.charAt(to);
    return WORD.test(before) || WORD.test(after) ? '_' : ' ';
  };

  const holeAt = (i: number): Hole | null => {
    const char = source.charAt(i);
    if (char === '{') {
      if (use.has('mustache') && source.startsWith('{{', i)) {
        const rule = source.startsWith('{{{', i) ? '}}}' : source.startsWith('{{--', i) || source.startsWith('{{!--', i) ? '--}}' : '}}';
        const end = source.indexOf(rule, i + 2);
        return end === -1 ? { end: source.length, unterminated: true } : { end: end + rule.length };
      }
      if (use.has('statement') && source.startsWith('{%', i)) {
        const end = source.indexOf('%}', i + 2);
        return end === -1 ? { end: source.length, unterminated: true } : { end: end + 2 };
      }
      if (use.has('comment') && source.startsWith('{#', i)) {
        const end = source.indexOf('#}', i + 2);
        return end === -1 ? { end: source.length, unterminated: true } : { end: end + 2 };
      }
      if (use.has('raw') && source.startsWith('{!!', i)) {
        const end = source.indexOf('!!}', i + 3);
        return end === -1 ? { end: source.length, unterminated: true } : { end: end + 3 };
      }
      return null;
    }
    if (char === '<') {
      if (use.has('php') && source.startsWith('<?', i)) {
        const end = source.indexOf('?>', i + 2);
        // A PHP file may leave its last block open, by habit. That is not a misread.
        return end === -1 ? { end: source.length } : { end: end + 2 };
      }
      if (use.has('percent') && source.startsWith('<%', i)) {
        const end = source.indexOf('%>', i + 2);
        return end === -1 ? { end: source.length, unterminated: true } : { end: end + 2 };
      }
      return null;
    }
    if (char === '$' && use.has('dollar') && source.charAt(i + 1) === '{') {
      const end = skipBraces(source, i + 1);
      return end === -1 ? { end: source.length, unterminated: true } : { end };
    }
    if (char === '@' && use.has('at')) return atHole(i);
    return null;
  };

  const atHole = (i: number): Hole | null => {
    const before = source.charAt(i - 1);
    const next = source.charAt(i + 1);
    const nameStart = inTag && quote === null && (i === 0 || SPACE.test(before));
    if (!nameStart && i > 0 && /[\w.@]/.test(before)) return null;
    if (next === '@') return { end: i + 2 };
    if (next === '*') {
      const end = source.indexOf('*@', i + 2);
      return end === -1 ? { end: source.length, unterminated: true } : { end: end + 2 };
    }
    if (next === '(') {
      const end = closeOf(source, i + 1, '(', ')');
      return end === -1 ? { end: source.length, unterminated: true } : { end };
    }
    if (next === '{') {
      if (inTag) return null;
      const end = skipBraces(source, i + 1);
      return end === -1 ? { end: source.length, unterminated: true } : { end };
    }
    const ident = /^[A-Za-z_]\w*/.exec(source.slice(i + 1, i + 80));
    if (ident === null) return null;
    const name = ident[0];
    let pos = i + 1 + name.length;
    if (nameStart) {
      // In a tag, `@click="..."` is an attribute. `@if($x)` and `@endif` are directives that come and go around attributes.
      if (source.charAt(pos) === '(') {
        const end = closeOf(source, pos, '(', ')');
        return end === -1 ? { end: source.length, unterminated: true } : { end };
      }
      if (/^(?:end\w+|else|elseif)$/.test(name) && !/[=\w.:-]/.test(source.charAt(pos))) return { end: pos };
      return null;
    }
    if (inTag) {
      // Inside a quoted or bare value: `@Model.Label`.
      return { end: expressionEnd(pos) };
    }
    const lower = name.toLowerCase();
    if (SKIP_TO_END[lower] !== undefined && source.charAt(pos) !== '(') {
      const end = source.indexOf(SKIP_TO_END[lower] ?? '', pos);
      return end === -1 ? { end: source.length, unterminated: true } : { end: end + (SKIP_TO_END[lower] ?? '').length };
    }
    if (CODE_BLOCKS.has(lower)) {
      let at = pos;
      while (SPACE.test(source.charAt(at))) at += 1;
      if (source.charAt(at) === '{') {
        const end = skipBraces(source, at);
        return end === -1 ? { end: source.length, unterminated: true } : { end };
      }
    }
    if (LINE_DIRECTIVES.has(lower) || LINE_DIRECTIVES.has(name)) {
      const end = source.indexOf('\n', pos);
      return { end: end === -1 ? source.length : end };
    }
    if (name === 'let') {
      const end = source.indexOf(';', pos);
      return { end: end === -1 ? source.length : end + 1 };
    }
    if (DIRECTIVE_WORDS.has(name) || DIRECTIVE_WORDS.has(lower)) {
      if (name === 'else') {
        const follow = /^\s+if\b/.exec(source.slice(pos, pos + 20));
        if (follow !== null) pos += follow[0].length;
      }
      let at = pos;
      while (SPACE.test(source.charAt(at))) at += 1;
      if (source.charAt(at) === '(') {
        const end = closeOf(source, at, '(', ')');
        if (end === -1) return { end: source.length, unterminated: true };
        pos = end;
      }
      let brace = pos;
      while (SPACE.test(source.charAt(brace))) brace += 1;
      if (source.charAt(brace) === '{' && source.charAt(brace + 1) !== '{') return { end: brace + 1, block: true };
      return { end: pos };
    }
    return { end: expressionEnd(pos) };
  };

  /** The end of `@Model.Items[0].Name(x)`: names joined by dots, with brackets and call parentheses stuck to them. */
  const expressionEnd = (from: number): number => {
    let pos = from;
    for (;;) {
      const char = source.charAt(pos);
      if ((char === '.' || (char === '?' && source.charAt(pos + 1) === '.')) && /[A-Za-z_]/.test(source.charAt(pos + (char === '?' ? 2 : 1)))) {
        pos += char === '?' ? 2 : 1;
        while (/\w/.test(source.charAt(pos))) pos += 1;
      } else if (char === '(' || char === '[') {
        const end = closeOf(source, pos, char, char === '(' ? ')' : ']');
        if (end === -1) return pos;
        pos = end;
      } else return pos;
    }
  };

  let i = 0;
  while (i < source.length) {
    const char = source.charAt(i);

    // `}` that closes a block opened by `@if (...) {`. It is code, and so is a following `else {`.
    if (char === '}' && blockDepth > 0 && !inTag) {
      fill(i, i + 1, ' ');
      blockDepth -= 1;
      i += 1;
      const rest = /^\s*(?:else\s+if|else|catch|finally)\b/.exec(source.slice(i, i + 30));
      if (rest !== null && use.has('at')) {
        let at = i + rest[0].length;
        while (SPACE.test(source.charAt(at))) at += 1;
        if (source.charAt(at) === '(') {
          const end = closeOf(source, at, '(', ')');
          at = end === -1 ? source.length : end;
        }
        while (SPACE.test(source.charAt(at))) at += 1;
        if (source.charAt(at) === '{') {
          fill(i, at + 1, ' ');
          blockDepth += 1;
          i = at + 1;
        }
      }
      continue;
    }

    const hole = holeAt(i);
    if (hole !== null) {
      const text = source.slice(i, hole.end);
      fill(i, hole.end, filler(i, hole.end));
      if (inTag && quote === null) {
        // `{{on "click" this.go}}` in a tag is an event handler. Say so in a name the event table knows.
        const event = holeEvent(text);
        if (event !== null && text.length >= event.length + 2) {
          const name = `on${event}`;
          for (let k = 0; k < name.length; k++) out[i + k] = name.charAt(k);
        }
      }
      if (hole.block === true) blockDepth += 1;
      if (hole.unterminated === true) unterminated += 1;
      i = hole.end;
      continue;
    }

    if (inTag) {
      if (quote !== null) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        let back = i - 1;
        while (back >= 0 && SPACE.test(source.charAt(back))) back -= 1;
        if (source.charAt(back) === '=') quote = char;
      } else if (char === '>') {
        inTag = false;
        if (pendingRaw !== null && source.charAt(i - 1) !== '/') {
          const close = source.toLowerCase().indexOf(`</${pendingRaw}`, i);
          pendingRaw = null;
          if (close === -1) break;
          i = close;
          continue;
        }
        pendingRaw = null;
      } else if (char === '<') {
        inTag = false;
        pendingRaw = null;
        continue;
      }
    } else if (char === '<' && /[A-Za-z]/.test(source.charAt(i + 1))) {
      inTag = true;
      const name = /^[A-Za-z][\w:-]*/.exec(source.slice(i + 1, i + 40))?.[0].toLowerCase() ?? '';
      pendingRaw = name === 'script' || name === 'style' ? name : null;
    } else if (char === '<' && source.charAt(i + 1) === '/' && /[A-Za-z]/.test(source.charAt(i + 2))) {
      inTag = true;
    }
    i += 1;
  }
  return { text: out.join(''), unterminated };
}

/** Blanks a `---` fenced block of code at the top of a file, as Astro has. */
export function blankFrontmatter(source: string): string {
  const open = /^\s*---[ \t]*\r?\n/.exec(source);
  if (open === null) return source;
  const close = /\r?\n---[ \t]*(?:\r?\n|$)/.exec(source.slice(open[0].length - 1));
  if (close === null) return source;
  const end = open[0].length - 1 + close.index + close[0].length;
  return source.slice(0, end).replace(/[^\n]/g, ' ') + source.slice(end);
}

export interface Embedded {
  readonly ecosystem: string;
  /** Where the template text starts, just after its opening quote or backtick, and where it ends. */
  readonly start: number;
  readonly end: number;
}

/** Finds templates held as strings in a script, such as Lit's `html` tag and Angular's `template:`. */
export function findEmbedded(source: string): Embedded[] {
  const found: Embedded[] = [];
  for (const row of EMBEDDED) {
    const open = new RegExp(row.open.source, 'g');
    for (let match = open.exec(source); match !== null; match = open.exec(source)) {
      const quote = match[0].charAt(match[0].length - 1);
      const start = match.index + match[0].length;
      let i = start;
      let end = -1;
      while (i < source.length) {
        const char = source.charAt(i);
        if (char === '\\') {
          i += 2;
          continue;
        }
        if (quote === '`' && char === '$' && source.charAt(i + 1) === '{') {
          const close = skipBraces(source, i + 1);
          if (close === -1) break;
          i = close;
          continue;
        }
        if (char === quote) {
          end = i;
          break;
        }
        if (quote !== '`' && char === '\n') break;
        i += 1;
      }
      // `template: './index.html'` in a build config is a path, not a template. A template has a tag in it.
      if (end !== -1 && /<[A-Za-z]/.test(source.slice(start, end))) found.push({ ecosystem: row.ecosystem, start, end });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** Everything but the templates, blank, and each template with its holes masked. For a script that holds templates. */
export function templatesOnly(source: string, templates: readonly Embedded[]): Masked {
  const out = source.replace(/[^\n]/g, ' ').split('');
  let unterminated = 0;
  for (const template of templates) {
    const kinds = ecosystemById(template.ecosystem)?.holes ?? [];
    const masked = maskHoles(source.slice(template.start, template.end), kinds);
    unterminated += masked.unterminated;
    for (let k = 0; k < masked.text.length; k++) out[template.start + k] = masked.text.charAt(k);
  }
  return { text: out.join(''), unterminated };
}

/** The script with its templates blank, so the script can be read without reading the same markup twice. */
export function withoutTemplates(source: string, templates: readonly Embedded[]): string {
  const out = source.split('');
  for (const template of templates) {
    for (let k = template.start; k < template.end; k++) if (out[k] !== '\n') out[k] = ' ';
  }
  return out.join('');
}
