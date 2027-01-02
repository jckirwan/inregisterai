/**
 * Where a name in a source file is not the import it looks like: inside a comment, inside a template string, or given to
 * something else by the file itself. Read from the text with no parser, in time that grows with the file's size.
 */

export interface NotCode {
  /** Certainly in a comment, so it is no use at all. */
  readonly comment: (at: number) => boolean;
  /** In the words of a template string, or behind a `//` that may be a comment. */
  readonly unsure: (at: number) => boolean;
}

type Range = readonly [number, number];

function scan(text: string, templates: boolean): { comments: Range[]; unsure: Range[] } | undefined {
  const comments: Range[] = [];
  const unsure: Range[] = [];
  /** The brace depth to go back to, for each template string that is open. */
  const open: number[] = [];
  let depth = 0;
  let inside = false;
  let from = 0;
  let line = 0;
  let lineEnd = -1;
  for (let i = 0; i < text.length; i++) {
    if (i > lineEnd) {
      line = lineEnd + 1;
      // A template string or a block comment may have gone past several lines.
      if (line < i) line = text.lastIndexOf('\n', i - 1) + 1;
      lineEnd = text.indexOf('\n', i);
      if (lineEnd < 0) lineEnd = text.length;
    }
    const c = text.charAt(i);
    if (inside) {
      if (c === '\\') i++;
      else if (c === '`') {
        unsure.push([from, i]);
        inside = false;
        depth = open.pop() as number;
      } else if (c === '$' && text.charAt(i + 1) === '{') {
        unsure.push([from, i]);
        inside = false;
        depth = 0;
        i++;
      }
      continue;
    }
    const before = text.charAt(i - 1);
    if (c === '`' && templates) {
      open.push(depth);
      inside = true;
      from = i + 1;
    } else if (c === '{') depth++;
    else if (c === '}') {
      if (depth === 0 && open.length > 0) {
        inside = true;
        from = i + 1;
      } else depth = Math.max(0, depth - 1);
    } else if ((c === '"' || c === "'") && !/\w/.test(before)) {
      // A quote right after a letter is an apostrophe in words, and one with no end on its line starts no string.
      let close = text.indexOf(c, i + 1);
      while (close >= 0 && close < lineEnd && text.charAt(close - 1) === '\\') close = text.indexOf(c, close + 1);
      if (close >= 0 && close < lineEnd) i = close;
    } else if (c === '/' && /^[\s;{}(),[\]=>&|?:]?$/.test(before)) {
      const next = text.charAt(i + 1);
      if (next === '/' && before !== ':') {
        (text.slice(line, i).trim() === '' ? comments : unsure).push([i, lineEnd]);
        i = lineEnd - 1;
      } else if (next === '*') {
        const close = text.indexOf('*/', i + 2);
        if (close < 0) break;
        comments.push([i, close + 2]);
        i = close + 1;
      }
    }
  }
  return inside || open.length > 0 ? undefined : { comments, unsure };
}

export function notCode(text: string): NotCode {
  // A backtick with no partner is a word's, not a string's, so which ones open a string is not known.
  const found = scan(text, true) ?? scan(text, false) ?? { comments: [], unsure: [] };
  const within = (ranges: readonly Range[]) => (at: number): boolean => ranges.some(([from, to]) => at >= from && at < to);
  return { comment: within(found.comments), unsure: within(found.unsure) };
}

const FAR = 400;
const PAIR: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' };

/** The bracket that stands open at `at`, or undefined when none is near. */
function opener(text: string, at: number): number | undefined {
  let depth = 0;
  for (let i = at - 1; i >= Math.max(0, at - FAR); i--) {
    const c = text.charAt(i);
    if (c === ')' || c === ']' || c === '}') depth++;
    else if ((c === '(' || c === '[' || c === '{') && depth-- === 0) return i;
  }
  return undefined;
}

/** Where the bracket open at `at` closes, or undefined when it does not nearby. */
function closer(text: string, at: number, want: string): number | undefined {
  let depth = 0;
  for (let i = at; i < Math.min(text.length, at + FAR); i++) {
    const c = text.charAt(i);
    if (c === '(' || c === '[' || c === '{') depth++;
    else if ((c === ')' || c === ']' || c === '}') && depth-- === 0) return c === want ? i : undefined;
  }
  return undefined;
}

/** Whether the file gives `name` to something of its own: a variable, a function, a parameter, or a name taken out of an object. */
export function givesAway(text: string, name: string, skip: (at: number) => boolean): boolean {
  const escaped = name.replace(/\$/g, '\\$');
  for (const m of text.matchAll(new RegExp(`(?<![\\w$.<]|</)${escaped}(?![\\w$])`, 'g'))) {
    const before = text.slice(Math.max(0, m.index - 40), m.index);
    const end = m.index + name.length;
    const after = text.slice(end, end + 40);
    if (skip(m.index)) continue;
    if (/(?<![\w$.])(?:const|let|var|function|class|function\s*\*)\s+$/.test(before)) return true;
    if (/^\s*=>/.test(after)) return true;
    // A value, or the key of a name that is given another: `a = Button`, `{ Button: B }`.
    if (/=\s*$/.test(before)) continue;
    let at: number | undefined = opener(text, m.index);
    if (at !== undefined && ((text.charAt(at) === '{' && /^\s*:/.test(after)) || (text.charAt(at) === '(' && /:\s*$/.test(before)))) continue;
    for (let step = 0; at !== undefined && step < 6; step++) {
      const close = closer(text, at + 1, PAIR[text.charAt(at)] as string);
      if (close === undefined) break;
      const front = text.slice(Math.max(0, at - 80), at);
      const back = text.slice(close + 1, close + 1 + 120);
      if (text.charAt(at) === '(') {
        if (/^\s*(?::[^=;{}]{0,100})?=>/.test(back) || /(?<![\w$.])(?:function\s*\*?\s*[\w$]*\s*(?:<[^<>()]*>)?|catch)\s*$/.test(front)) return true;
        break;
      }
      if (/(?<![\w$.])(?:const|let|var)\s*$/.test(front)) return true;
      // Only a pattern inside a pattern or a parameter list goes on outwards.
      if (!/[({[,:]\s*$|\.\.\.$/.test(front)) break;
      at = opener(text, at);
    }
  }
  return false;
}
