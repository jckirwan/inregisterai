/**
 * What stands around one element in its own file. Read from the text with no parser, so it leans one way: whatever cannot be read
 * counts as something unknown around the element, and a rule that needs to know what is there leaves the use alone.
 */

/** One element around another: its name as written, its attributes, and whether the other stands in an attribute of it. */
export interface Around {
  /** Empty when the opening tag could not be read. */
  readonly name: string;
  readonly attrs: string;
  readonly inAttribute: boolean;
  /** Where its opening tag starts. */
  readonly at: number;
}

/** Past a `{`-expression. A quote right after a letter is an apostrophe in words, not the start of a string. */
function pastBrace(text: string, at: number): number | undefined {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === '`' || ((c === '"' || c === "'") && !/\w/.test(text.charAt(i - 1)))) {
      const close = text.indexOf(c, i + 1);
      if (close < 0) return undefined;
      i = close;
    } else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i + 1;
  }
  return undefined;
}

/** The opening tag at `at`: where its attributes start and end, and whether it closes itself. Undefined when it is not a tag. */
function opening(text: string, at: number, name: string): { from: number; end: number; self: boolean } | undefined {
  const from = at + 1 + name.length;
  for (let i = from; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === '"' || c === "'") {
      const close = text.indexOf(c, i + 1);
      if (close < 0) return undefined;
      i = close;
    } else if (c === '{') {
      const past = pastBrace(text, i);
      if (past === undefined) return undefined;
      i = past - 1;
    } else if (c === '>') return { from, end: i + 1, self: text.charAt(i - 1) === '/' };
    else if (c === '<' || c === ';' || c === '(' || c === ')') return undefined;
  }
  return undefined;
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Where the closing tag of the element opened at `end` starts, or undefined when it has none. */
function closing(text: string, end: number, name: string): number | undefined {
  const re = new RegExp(`<(/?)${escape(name)}(?=[\\s/>])`, 'g');
  re.lastIndex = end;
  let depth = 0;
  for (let m = re.exec(text); m !== null; m = re.exec(text)) {
    if (m[1] === '/') {
      if (depth-- === 0) return m.index;
    } else if (opening(text, m.index, name)?.self !== true) depth++;
  }
  return undefined;
}

/** The elements around the one that starts at `at`, the outermost first. Fragments are not elements. */
export function around(text: string, at: number): Around[] {
  const out: Around[] = [];
  for (const m of text.slice(0, at).matchAll(/<([A-Za-z][\w.]*)(?=[\s/>])/g)) {
    const name = m[1] as string;
    const tag = opening(text, m.index, name);
    if (tag === undefined) {
      // Unreadable, but its closing tag stands after the element, so something is there.
      if (text.indexOf(`</${name}>`, at) >= 0) out.push({ name: '', attrs: '', inAttribute: false, at: m.index });
      continue;
    }
    const attrs = text.slice(tag.from, tag.end - (tag.self ? 2 : 1));
    if (at < tag.end) out.push({ name, attrs, inAttribute: true, at: m.index });
    else if (!tag.self && (closing(text, tag.end, name) ?? -1) >= at) out.push({ name, attrs, inAttribute: false, at: m.index });
  }
  return out;
}
