/**
 * The imports of one source file, read from its text with no parser. Every step goes forward once, so a large or odd file is
 * read in time that grows with its size.
 */

/** One import statement that brings in names. */
export interface Import {
  /** The module, as written. */
  readonly module: string;
  /** The name given to what the module gives by default. */
  readonly fallback?: string;
  /** The name given to the whole module, as in `import * as Dialog from 'x'`. */
  readonly whole?: string;
  readonly names: readonly { readonly name: string; readonly local: string; readonly type: boolean }[];
  /** The whole statement brings in types only. */
  readonly type: boolean;
  /** It stands on its own, where code stands, and not in a comment or after other words on its line. */
  readonly plain: boolean;
}

const START = /(?<![\w$.])import(?=[\s{*])/g;

/** Whether each place asked for, in rising order, stands inside a block comment. */
function comments(text: string): (at: number) => boolean {
  const closeOf = (open: number): number => (open < 0 ? -1 : text.indexOf('*/', open + 2));
  let open = text.indexOf('/*');
  // Kept until a place past it is asked for, so one long comment is read once however many places stand in it.
  let close = closeOf(open);
  return at => {
    while (open >= 0 && open < at) {
      if (close < 0 || close > at) return true;
      open = text.indexOf('/*', close + 2);
      close = closeOf(open);
    }
    return false;
  };
}

export function importsIn(text: string): Import[] {
  const out: Import[] = [];
  const commented = comments(text);
  let at = 0;
  const take = (like: RegExp): string | undefined => {
    like.lastIndex = at;
    const found = like.exec(text)?.[0];
    if (found !== undefined) at += found.length;
    return found;
  };
  const space = (): unknown => take(/\s*/y);
  const word = (): string | undefined => {
    space();
    return take(/[\w$]+/y);
  };
  START.lastIndex = 0;
  for (let m = START.exec(text); m !== null; m = START.exec(text)) {
    at = m.index + 'import'.length;
    let type = false;
    let fallback = word();
    if (fallback === 'type') {
      const back = at;
      const next = word();
      if (next !== undefined && next !== 'from') {
        type = true;
        fallback = next;
      } else {
        at = back;
        space();
        if (next === undefined && /[{*]/.test(text.charAt(at))) {
          type = true;
          fallback = undefined;
        }
      }
    }
    space();
    if (take(/,/y) !== undefined) space();
    let whole: string | undefined;
    const names: { name: string; local: string; type: boolean }[] = [];
    if (take(/\*/y) !== undefined) {
      if (word() !== 'as') continue;
      whole = word();
      if (whole === undefined) continue;
    } else if (take(/\{/y) !== undefined) {
      const inside = take(/[^{}]*/y) ?? '';
      if (take(/\}/y) === undefined) continue;
      for (const part of inside.split(',')) {
        const one = /^\s*(type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?/.exec(part);
        if (one?.[2] !== undefined && one[2] !== 'type') names.push({ name: one[2], local: one[3] ?? one[2], type: one[1] !== undefined });
      }
    }
    if (word() !== 'from') continue;
    space();
    const module = take(/(['"])[^'"\n]+\1/y)?.slice(1, -1);
    if (module === undefined) continue;
    const before = text.slice(Math.max(0, m.index - 200), m.index);
    const line = before.slice(before.lastIndexOf('\n') + 1).trimEnd();
    const plain = (line === '' || /[;>]$/.test(line)) && !line.includes('//') && !commented(m.index);
    out.push({ module, ...(fallback === undefined ? {} : { fallback }), ...(whole === undefined ? {} : { whole }), names, type, plain });
  }
  return out;
}
