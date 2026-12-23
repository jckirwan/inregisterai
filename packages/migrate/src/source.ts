/** Reading a site's source as text: enough to follow an import and the arguments of one call. Not a parser. */

const WITH_SCRIPT_BLOCKS = /\.(?:vue|svelte)$/i;

/** Blanks all but what is in `<script>`, keeping every newline so line numbers stay true. Walks forward once. */
function onlyScript(source: string): string {
  const out = source.replace(/[^\n]/g, ' ').split('');
  const open = /<script\b/gi;
  const close = /<\/script>/gi;
  while (open.exec(source) !== null) {
    const start = source.indexOf('>', open.lastIndex);
    if (start === -1) break;
    close.lastIndex = start;
    const end = close.exec(source);
    if (end === null) break;
    for (let i = start + 1; i < end.index; i++) out[i] = source.charAt(i);
    open.lastIndex = close.lastIndex;
  }
  return out.join('');
}

/** The code of a file with its comments blanked. Of a Vue or Svelte file, only its `<script>`. */
export function codeOf(file: string, source: string): string {
  const text = WITH_SCRIPT_BLOCKS.test(file) ? onlyScript(source) : source;
  const out = text.split('');
  let i = 0;
  const blank = (to: number): void => {
    for (; i < to && i < out.length; i++) if (out[i] !== '\n') out[i] = ' ';
  };
  while (i < text.length) {
    const two = text.slice(i, i + 2);
    const char = text.charAt(i);
    if (two === '/*') {
      const close = text.indexOf('*/', i + 2);
      blank(close === -1 ? text.length : close + 2);
    } else if (two === '//' && text.charAt(i - 1) !== ':' && text.charAt(i - 1) !== '\\') {
      const close = text.indexOf('\n', i);
      blank(close === -1 ? text.length : close);
    } else if (char === '"' || char === "'" || char === '`') {
      let j = i + 1;
      while (j < text.length && text.charAt(j) !== char && (char === '`' || text.charAt(j) !== '\n')) j += text.charAt(j) === '\\' ? 2 : 1;
      i = j + 1;
    } else i += 1;
  }
  return out.join('');
}

/** The parts between the top-level commas of the brackets opening at `open`, trimmed. Undefined when they never close. */
export function partsAt(code: string, open: number): string[] | undefined {
  const parts: string[] = [];
  let depth = 0;
  let from = open + 1;
  const end = Math.min(code.length, open + 4000);
  for (let i = open; i < end; i++) {
    const char = code.charAt(i);
    if (char === '"' || char === "'" || char === '`') {
      let j = i + 1;
      while (j < end && code.charAt(j) !== char) j += code.charAt(j) === '\\' ? 2 : 1;
      i = j;
    } else if (char === '(' || char === '[' || char === '{') depth += 1;
    else if (char === ')' || char === ']' || char === '}') {
      depth -= 1;
      if (depth === 0) {
        const last = code.slice(from, i).trim();
        return last === '' ? parts : [...parts, last];
      }
    } else if (char === ',' && depth === 1) {
      parts.push(code.slice(from, i).trim());
      from = i + 1;
    }
  }
  return undefined;
}

/** What is between the quotes, when the expression is one quoted string and nothing else. */
export function literal(expression: string | undefined): { content: string; template: boolean } | undefined {
  const match = /^(['"`])((?:(?!\1)[^\\]|\\.)*)\1$/s.exec(expression ?? '');
  return match === null ? undefined : { content: match[2] ?? '', template: match[1] === '`' };
}

/** The fields of an object written out, by name. A field written short, such as `{ url }`, is its own value. */
export function fieldsOf(expression: string | undefined): ReadonlyMap<string, string> | undefined {
  if (expression === undefined || !expression.startsWith('{')) return undefined;
  const fields = new Map<string, string>();
  for (const part of partsAt(expression, 0) ?? []) {
    const named = /^['"]?([A-Za-z_$][\w$-]*)['"]?\s*(?::\s*([\s\S]*))?$/.exec(part);
    if (named !== null) fields.set(named[1] ?? '', named[2] ?? named[1] ?? '');
  }
  return fields;
}

let lines: { readonly code: string; readonly ends: readonly number[] } | undefined;

/** The line an offset is on. The newlines of the last file asked about are kept, so each ask is a short search. */
export function lineAt(code: string, offset: number): number {
  if (lines?.code !== code) {
    const ends: number[] = [];
    for (let i = code.indexOf('\n'); i !== -1; i = code.indexOf('\n', i + 1)) ends.push(i);
    lines = { code, ends };
  }
  let low = 0;
  let high = lines.ends.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((lines.ends[middle] ?? 0) < offset) low = middle + 1;
    else high = middle;
  }
  return low + 1;
}

/** What a file imports: the name it is given here, the name it had there (`default` for a default import) and the module. */
export interface Import {
  readonly local: string;
  readonly imported: string;
  readonly module: string;
}

const IMPORT = /^[ \t]*(?:import|export)\b([^'"`;()=]{0,2000}?)\bfrom\s*['"]([^'"\n]+)['"]|^[ \t]*import\s*['"]([^'"\n]+)['"]|(?<![\w$.'"`])(?:require|import)\s*\(\s*['"]([^'"\n]+)['"]/gm;

export interface Imported {
  readonly module: string;
  readonly line: number;
  readonly names: readonly Import[];
}

/** Every module a file brings in, with the names taken from it. `import type` brings no code and is left out. */
export function importsOf(code: string): Imported[] {
  const found: Imported[] = [];
  for (const match of code.matchAll(IMPORT)) {
    const clause = match[1] ?? '';
    if (/^\s*type\s/.test(clause)) continue;
    const module = match[2] ?? match[3] ?? match[4] ?? '';
    const names: Import[] = [];
    const plain = /^\s*([A-Za-z_$][\w$]*)/.exec(clause);
    if (plain !== null) names.push({ local: plain[1] ?? '', imported: 'default', module });
    for (const part of (/\{([^}]*)\}/.exec(clause)?.[1] ?? '').split(',')) {
      const named = /^\s*([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?\s*$/.exec(part);
      if (named !== null) names.push({ local: named[2] ?? named[1] ?? '', imported: named[1] ?? '', module });
    }
    found.push({ module, line: lineAt(code, match.index), names });
  }
  return found;
}
