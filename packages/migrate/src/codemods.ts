/**
 * Fixes with exactly one right answer. Each one changes a line only when it is sure, and says why when it is not.
 * A codemod works on the lines of one file and returns edits. It never guesses.
 */

export interface Edit {
  /** 1-based line the edit changes. */
  readonly line: number;
  /** The new line, or null when the line is taken out. */
  readonly after: string | null;
}

/** What a codemod does with one finding: a change, or the plain reason it left the code alone. */
export type Outcome = { readonly edits: readonly Edit[]; readonly imports?: readonly string[] } | { readonly left: string };

export const left = (reason: string): Outcome => ({ left: reason });

// ---- colours ----------------------------------------------------------------------------------------------

const hex2 = (n: number): string => n.toString(16).padStart(2, '0');

/**
 * Colours that are the same colour compare equal: `#FFF` and `#ffffff`, and `rgb(255, 255, 255)` and `#ffffff`.
 * A colour with some see-through in it keeps its own form, `rgba(r,g,b,a)`, so it matches only the same colour.
 * Anything else is compared as written, lower-cased with no spaces. Names such as `hsl()` are not turned into hex,
 * because the numbers would round.
 */
export function normaliseColour(value: string): string {
  const v = value.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/.exec(v);
  if (short !== null) return normaliseColour(`#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}${short[4] === undefined ? '' : `${short[4]}${short[4]}`}`);
  const eight = /^#([0-9a-f]{6})([0-9a-f]{2})$/.exec(v);
  if (eight !== null) return eight[2] === 'ff' ? `#${eight[1]}` : v;
  const rgb = /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*(?:[,/]\s*(\d*\.?\d+)\s*)?\)$/.exec(v);
  if (rgb !== null) {
    const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map(n => Number(n));
    const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]);
    if ([r, g, b].every(n => (n ?? 0) <= 255)) return alpha === 1 ? `#${hex2(r ?? 0)}${hex2(g ?? 0)}${hex2(b ?? 0)}` : `rgba(${r},${g},${b},${alpha})`;
  }
  return v.replace(/\s+/g, '');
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
  if (/^\s*--[\w-]+\s*:/.test(text)) {
    return left('This line sets a setting. A setting cannot point at itself. To swap the whole token block for the generated brand stylesheet, give --brand-css.');
  }
  if (!/^(?:#[0-9a-f]{3,8}|rgba?\([\d\s,./]+\))$/i.test(colour.trim())) return left('Only colours written as hex or rgb() are changed.');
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

/**
 * The key for this text. When several keys hold exactly these words, any of them gives the same words on screen, so one is
 * picked: a key of the same screen first (`invite-modal.` for `InviteModal.tsx`), then the first in the words file.
 */
export function keyFor(text: string, words: Readonly<Record<string, unknown>>, screen?: string): string | undefined {
  const keys = Object.entries(words).filter(([, v]) => v === text).map(([k]) => k);
  return (screen === undefined ? undefined : keys.find(k => k.startsWith(`${screen}.`))) ?? keys[0];
}

export interface WordsOptions {
  /** The function the project reads words with, such as `word`. */
  readonly call: string;
  /** The import line to add when the file does not import the call yet, such as `import { word } from './inregister/web/words';`. */
  readonly importLine?: string | undefined;
  /** The screen the file is, so a key of the same screen is picked first. */
  readonly screen?: string | undefined;
}

/**
 * Words typed in become `{word('key')}` only when a key of the words file has exactly these words and they stand alone:
 * whole lines of text (one line, or a paragraph over several), `>words<`, or a whole text attribute.
 * `text` is the full words; the caller reads back words the scan cut short.
 */
export function wordsCodemod(lines: readonly string[], line: number, text: string, words: Readonly<Record<string, unknown>>, options: WordsOptions): Outcome {
  if (text.endsWith('...')) return left('The scan cut the words short, and the full words could not be read back from the source.');
  const key = keyFor(text, words, options.screen);
  if (key === undefined) return left('No key in the words file has exactly these words.');
  const { call } = options;
  // The key and the call name are written into code, so only plain ones are. Anything else is left alone.
  if (!/^[\w.-]+$/.test(key)) return left('The key has characters that are not safe to write into code, so it is left alone.');
  if (!/^[A-Za-z_$][\w$]*$/.test(call)) return left('The word call is not a plain function name.');
  const imported = hasImport(lines, call);
  if (!imported && options.importLine === undefined) return left(`${call} is not imported in this file, and no import was given (--word-from).`);
  const done = (edits: Edit[]): Outcome => ({ edits, ...(imported ? {} : { imports: [options.importLine as string] }) });
  const use = `{${call}('${key}')}`;
  const source = lines[line - 1] ?? '';
  const t = escape(text);
  const between = new RegExp(`>${t}<`);
  if (between.test(source)) return done([{ line, after: source.replace(between, `>${use}<`) }]);
  const attribute = new RegExp(`(\\s(?:placeholder|title|alt|aria-label|label)=)(["'])${t}\\2`);
  if (attribute.test(source)) return done([{ line, after: source.replace(attribute, `$1${use}`) }]);
  // Whole lines of text: one, or a paragraph wrapped over several. JSX joins them with one space, as the words do.
  const plain = (l: string | undefined): boolean => l !== undefined && l.trim() !== '' && !/[<>{}]/.test(l);
  for (let end = line, joined = ''; plain(lines[end - 1]) && end < line + 40; end++) {
    joined = joined === '' ? (lines[end - 1] ?? '').trim() : `${joined} ${(lines[end - 1] ?? '').trim()}`;
    if (joined.replace(/\s+/g, ' ') === text) {
      const indent = /^\s*/.exec(source)?.[0] ?? '';
      const edits: Edit[] = [{ line, after: `${indent}${use}` }];
      for (let n = line + 1; n <= end; n++) edits.push({ line: n, after: null });
      return done(edits);
    }
    if (joined.length > text.length) break;
  }
  return left('The words are part of something bigger on this line, so they are left as they are.');
}

// ---- the token block ------------------------------------------------------------------------------------------

/**
 * The settings a generated brand stylesheet gives when no brand is picked: the `:root, :host` block and the default
 * brand's block (`:root:not([data-brand])`). A later block wins.
 */
export function readBrandStylesheet(css: string): Map<string, string> {
  const settings = new Map<string, string>();
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = (m[1] ?? '').trim();
    if (!/(^|,)\s*:root\s*(,|$)/.test(selector) && !selector.includes(':root:not([data-brand])')) continue;
    for (const d of (m[2] ?? '').matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) settings.set(d[1] ?? '', (d[2] ?? '').trim());
  }
  return settings;
}

const sameValue = (a: string, b: string): boolean => normaliseColour(a) === normaliseColour(b);

/**
 * A `:root { ... }` block that only sets settings, every one of which the generated brand stylesheet sets to the same value,
 * becomes an import of that stylesheet. Anything else means the answer is not exact, and the block is left alone.
 * `importPath` is the stylesheet's path from the file. Returns the outcome and the lines the block took, for each block.
 */
export function tokenBlockCodemod(lines: readonly string[], brand: ReadonlyMap<string, string>, importPath: string): { from: number; to: number; outcome: Outcome }[] {
  const out: { from: number; to: number; outcome: Outcome }[] = [];
  if (!PLAIN_SPECIFIER.test(importPath.replace(/ /g, '_'))) return [{ from: 1, to: 1, outcome: left('The path to the brand stylesheet has characters that are not safe to write into a stylesheet, so the block is left alone.') }];
  const importLine = `@import url('${importPath}');`;
  let imported = lines.some(l => l.trim() === importLine);
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*:root\s*\{/.test(lines[i] ?? '')) continue;
    let end = i;
    while (end < lines.length && !(lines[end] ?? '').includes('}')) end++;
    if (end >= lines.length) break;
    const from = i + 1;
    const to = end + 1;
    i = end;
    const whole = lines.slice(from - 1, to).join('\n');
    if (!/\}\s*$/.test(whole)) {
      out.push({ from, to, outcome: left('Something follows the token block on its last line, so it is left alone.') });
      continue;
    }
    const body = whole.slice(whole.indexOf('{') + 1, whole.lastIndexOf('}')).replace(/\/\*[\s\S]*?\*\//g, '');
    const declarations = body.split(';').map(d => d.trim()).filter(Boolean);
    const settings = declarations.map(d => /^(--[\w-]+)\s*:\s*([\s\S]+)$/.exec(d));
    if (settings.some(s => s === null)) {
      out.push({ from, to, outcome: left('The :root block sets more than settings, so it is left alone.') });
      continue;
    }
    const differ = settings.flatMap(s => {
      const [, name = '', value = ''] = s as RegExpExecArray;
      const given = brand.get(name);
      return given !== undefined && sameValue(given, value.trim()) ? [] : [name];
    });
    if (differ.length > 0) {
      const named = differ.slice(0, 3).join(', ');
      out.push({ from, to, outcome: left(`The brand stylesheet does not set ${named}${differ.length > 3 ? ` and ${differ.length - 3} more` : ''} to the same value, so the block stays.`) });
      continue;
    }
    // An @import must come before every rule, so only a block with nothing but comments and imports above it is swapped.
    const above = lines.slice(0, from - 1).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
    if (!imported && !/^\s*(@(charset|import)\b[^;]*;\s*)*$/.test(above)) {
      out.push({ from, to, outcome: left('Other rules come before the token block, and an @import must come first. Move the block to the top, then run again.') });
      continue;
    }
    const edits: Edit[] = [{ line: from, after: imported ? null : importLine }];
    for (let n = from + 1; n <= to; n++) edits.push({ line: n, after: null });
    imported = true;
    out.push({ from, to, outcome: { edits } });
  }
  return out;
}

// ---- controls ---------------------------------------------------------------------------------------------

export interface Attr {
  readonly name: string;
  readonly value: string | undefined;
}

/** Reads one opening tag that starts at `start` of `text`. Returns the attributes and where the tag ends, or undefined when it cannot be read with certainty. */
export function readTag(text: string, start: number): { attrs: Attr[]; end: number; selfClosing: boolean } | undefined {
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

/** A tag is a plain name, or names joined by dots, such as `Ui.Button`. Anything else is never written into code. */
export const PLAIN_TAG = /^[A-Z][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/;
/** A module specifier is plain: letters, digits, `@`, `~`, `.`, `/`, `-` and `_`. No quote, backslash, semicolon or line break. */
export const PLAIN_SPECIFIER = /^[@~\w./-]+$/;

/** `import { Tag } from 'module';`, or nothing when the name or the module is not plain. Values from a config are never written into code unchecked. */
export function importLineFor(name: string, from: string): string | undefined {
  if (!/^[A-Za-z_$][\w$]*$/.test(name) || !PLAIN_SPECIFIER.test(from)) return undefined;
  return `import { ${name} } from '${from}';`;
}

const hasImport = (lines: readonly string[], tag: string): boolean => lines.some(l => /^\s*import\b/.test(l) && new RegExp(`\\b${escape(tag)}\\b`).test(l));

/**
 * A raw `<button>` or `<input>` becomes the shared tag only when every attribute is one the shared tag also takes with the same meaning.
 * Only the tag name changes. Anything else on the element, such as `className`, `style` or a spread, means the answer is not exact.
 */
export function controlCodemod(lines: readonly string[], line: number, element: 'button' | 'input', options: ControlOptions): Outcome {
  if (!PLAIN_TAG.test(options.tag)) return left('The tag is not a plain name, so it is not written into code.');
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
