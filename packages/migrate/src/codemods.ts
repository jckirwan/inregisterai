/**
 * Fixes with exactly one right answer. Each one changes a line only when it is sure, and says why when it is not.
 * A codemod works on the lines of one file and returns edits. It never guesses.
 */

export interface Edit {
  /** 1-based line the edit changes. */
  readonly line: number;
  readonly after: string;
}

/** What a codemod does with one finding: a change, or the plain reason it left the code alone. */
export type Outcome = { readonly edits: readonly Edit[]; readonly imports?: readonly string[] } | { readonly left: string };

export const left = (reason: string): Outcome => ({ left: reason });

// ---- colours ----------------------------------------------------------------------------------------------

/** `#FFF` and `#ffffff` are the same colour. Anything that is not a hex colour is compared as written, lower-cased. */
export function normaliseColour(value: string): string {
  const v = value.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  return short === null ? v.replace(/\s+/g, '') : `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
}

/** The setting that has exactly this colour. With two settings of one colour, no answer is the right one, so there is none. */
export function tokenFor(colour: string, tokens: ReadonlyMap<string, string>): string | undefined {
  const wanted = normaliseColour(colour);
  const names = [...tokens].filter(([, value]) => normaliseColour(value) === wanted).map(([name]) => name);
  return names.length === 1 ? names[0] : undefined;
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * A colour typed in becomes `var(--setting)` only when the colour matches one setting exactly and the place is one where
 * `var()` means the same thing: a CSS declaration, or a whole quoted string that is the value of a property.
 */
export function colourCodemod(file: string, lines: readonly string[], line: number, colour: string, tokens: ReadonlyMap<string, string>): Outcome {
  const name = tokenFor(colour, tokens);
  if (name === undefined) return left('No setting has exactly this colour, or more than one does.');
  const text = lines[line - 1] ?? '';
  if (/^\s*--[\w-]+\s*:/.test(text)) return left('This line sets a setting. A setting cannot point at itself.');
  if (!/^#[0-9a-f]{3,8}$/i.test(colour.trim())) return left('Only colours written as hex are changed.');
  const hex = escape(colour.trim());
  let after: string;
  if (file.endsWith('.css')) {
    const re = new RegExp(`(:\\s*[^;]*?)${hex}(?![0-9a-fA-F])`, 'i');
    if (!re.test(text)) return left('The colour is not in a CSS value on this line.');
    after = text.replace(new RegExp(`${hex}(?![0-9a-fA-F])`, 'gi'), `var(${name})`);
  } else if (/\.(tsx|jsx)$/.test(file)) {
    const re = new RegExp(`(:\\s*)(['"])${hex}\\2`, 'gi');
    if (!re.test(text)) return left('The colour is not the whole value of a property here, so var() may not mean the same.');
    after = text.replace(new RegExp(`(:\\s*)(['"])${hex}\\2`, 'gi'), `$1$2var(${name})$2`);
  } else return left('Only CSS and TSX files are changed.');
  return after === text ? left('Nothing changed.') : { edits: [{ line, after }] };
}

// ---- words ------------------------------------------------------------------------------------------------

/** The one key whose words are exactly this text, or undefined when none or several. */
export function keyFor(text: string, words: Readonly<Record<string, unknown>>): string | undefined {
  const keys = Object.entries(words).filter(([, v]) => v === text).map(([k]) => k);
  return keys.length === 1 ? keys[0] : undefined;
}

/** Words typed in become `{word('key')}` only when one key of the words file has exactly these words and they stand alone. */
export function wordsCodemod(lines: readonly string[], line: number, text: string, words: Readonly<Record<string, unknown>>, call: string): Outcome {
  if (text.endsWith('...')) return left('The scan cut the words short, so it is not sure of the full text.');
  const key = keyFor(text, words);
  if (key === undefined) return left('No single key in the words file has exactly these words.');
  const source = lines[line - 1] ?? '';
  const t = escape(text);
  // The key and the call name are written into code, so only plain ones are. Anything else is left alone.
  if (!/^[\w.-]+$/.test(key)) return left('The key has characters that are not safe to write into code, so it is left alone.');
  if (!/^[A-Za-z_$][\w$]*$/.test(call)) return left('The word call is not a plain function name.');
  const use = `{${call}('${key}')}`;
  const alone = new RegExp(`^(\\s*)${t}(\\s*)$`);
  if (alone.test(source)) return { edits: [{ line, after: source.replace(alone, `$1${use}$2`) }] };
  const between = new RegExp(`>${t}<`);
  if (between.test(source)) return { edits: [{ line, after: source.replace(between, `>${use}<`) }] };
  const attribute = new RegExp(`(\\s(?:placeholder|title|alt|aria-label|label)=)(["'])${t}\\2`);
  if (attribute.test(source)) return { edits: [{ line, after: source.replace(attribute, `$1${use}`) }] };
  return left('The words are part of something bigger on this line, so they are left as they are.');
}

// ---- controls ---------------------------------------------------------------------------------------------

interface Attr {
  readonly name: string;
  readonly value: string | undefined;
}

/** Reads one opening tag that starts at `start` of `text`. Returns the attributes and where the tag ends, or undefined when it cannot be read with certainty. */
function readTag(text: string, start: number): { attrs: Attr[]; end: number; selfClosing: boolean } | undefined {
  let i = start;
  while (i < text.length && /[\w.-]/.test(text.charAt(i + 1))) i++;
  i++;
  const attrs: Attr[] = [];
  for (;;) {
    while (/\s/.test(text.charAt(i))) i++;
    const c = text.charAt(i);
    if (c === '') return undefined;
    if (c === '>') return { attrs, end: i + 1, selfClosing: false };
    if (c === '/' && text.charAt(i + 1) === '>') return { attrs, end: i + 2, selfClosing: true };
    if (c === '{') return undefined; // a spread
    const name = /^[\w:-]+/.exec(text.slice(i))?.[0];
    if (name === undefined) return undefined;
    i += name.length;
    if (text.charAt(i) !== '=') {
      attrs.push({ name, value: undefined });
      continue;
    }
    i++;
    const q = text.charAt(i);
    if (q === '"' || q === "'") {
      const close = text.indexOf(q, i + 1);
      if (close < 0) return undefined;
      attrs.push({ name, value: text.slice(i, close + 1) });
      i = close + 1;
    } else if (q === '{') {
      let depth = 0;
      let j = i;
      for (; j < text.length; j++) {
        const ch = text.charAt(j);
        if (ch === '{') depth++;
        else if (ch === '}' && --depth === 0) break;
      }
      if (depth !== 0) return undefined;
      attrs.push({ name, value: text.slice(i, j + 1) });
      i = j + 1;
    } else return undefined;
  }
}

const BUTTON_ATTRS = new Set(['onClick', 'disabled', 'type', 'id', 'name', 'aria-label', 'aria-disabled', 'aria-pressed']);
const FIELD_ATTRS = new Set(['type', 'value', 'onChange', 'placeholder', 'id', 'name', 'disabled', 'required', 'aria-label', 'autoComplete']);
const TEXT_TYPES = new Set(['"text"', "'text'", '"email"', "'email'", '"password"', "'password'", '"search"', "'search'", '"tel"', "'tel'", '"url"', "'url'", '"number"', "'number'"]);

export interface ControlOptions {
  readonly tag: string;
  /** The import line to add when the file does not import the tag yet, such as `import { Button } from '@acme/ui';`. */
  readonly importLine: string | undefined;
}

const hasImport = (lines: readonly string[], tag: string): boolean => lines.some(l => /^\s*import\b/.test(l) && new RegExp(`\\b${tag}\\b`).test(l));

/**
 * A raw `<button>` or `<input>` becomes the shared tag only when every attribute is one the shared tag also takes with the same meaning.
 * Only the tag name changes. Anything else on the element, such as `className`, `style` or a spread, means the answer is not exact.
 */
export function controlCodemod(lines: readonly string[], line: number, element: 'button' | 'input', options: ControlOptions): Outcome {
  const text = lines.join('\n');
  const offset = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
  const at = text.indexOf(`<${element}`, offset);
  const lineEnd = offset + (lines[line - 1]?.length ?? 0);
  if (at < 0 || at > lineEnd || !/[\s/>]/.test(text.charAt(at + element.length + 1))) return left(`There is no <${element}> that starts on this line.`);
  const tag = readTag(text, at);
  if (tag === undefined) return left('The element could not be read with certainty.');
  const allowed = element === 'button' ? BUTTON_ATTRS : FIELD_ATTRS;
  const unclean = tag.attrs.find(a => !allowed.has(a.name));
  if (unclean !== undefined) return left(`The ${unclean.name} attribute does not map cleanly onto ${options.tag}.`);
  const type = tag.attrs.find(a => a.name === 'type')?.value;
  if (element === 'input' && type !== undefined && !TEXT_TYPES.has(type)) return left('Only text-like inputs become a text field.');
  if (element === 'button' && type !== undefined && !/^["'](button|submit)["']$/.test(type)) return left('Only button and submit buttons are changed.');
  if (element === 'input' && !tag.selfClosing) return left('The input has children, so it is not a plain field.');
  // Edits are made on the joined text, then split back. A tag name never holds a newline, so the lines keep their numbers.
  let result = `${text.slice(0, at)}<${options.tag}${text.slice(at + 1 + element.length)}`;
  if (element === 'button') {
    if (tag.selfClosing) return left('The button has no label.');
    const bodyStart = tag.end + (options.tag.length - element.length);
    const close = result.indexOf(`</${element}>`, bodyStart);
    if (close < 0 || result.slice(bodyStart, close).includes('<')) return left('The button holds more than plain words or one value.');
    result = `${result.slice(0, close)}</${options.tag}>${result.slice(close + `</${element}>`.length)}`;
  }
  const changed = result.split('\n');
  const edits: Edit[] = [];
  changed.forEach((after, i) => {
    if (after !== lines[i]) edits.push({ line: i + 1, after });
  });
  const needsImport = options.importLine !== undefined && !hasImport(lines, options.tag);
  if (options.importLine === undefined && !hasImport(lines, options.tag)) return left(`${options.tag} is not imported in this file, and no import was given.`);
  return { edits, ...(needsImport ? { imports: [options.importLine as string] } : {}) };
}
