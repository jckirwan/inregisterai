/**
 * Reads the values a site gives MUI's `createTheme`, from the site's own source, into brand settings.
 * Only what is written in the site's source is read, and nothing is run. MUI's own defaults are never filled in: a value the
 * site did not write gives no setting. A name is followed to its one `const`, in the file or in another of the site's.
 * Anything else that is not a plain literal (a call, a choice, a `let`) is skipped, never guessed.
 */
import { posix } from 'node:path';
import { contrastOfColours, parseColour } from '../../definition/src/measure.ts';
import type { Colour } from '../../definition/src/measure.ts';
import { codeOf, importsOf } from './source.ts';

/** A value read from a theme: a string or a number, at a dotted path such as `palette.primary.main`. */
export type ThemeValues = Map<string, string | number>;

/** What was read from one call of `createTheme`. */
export interface MuiTheme {
  readonly file: string;
  readonly values: ThemeValues;
  /** Set when the theme was not read, with why. Its values are then empty. */
  readonly why?: string;
}

/** One brand setting given from a theme value. */
export interface ThemeSetting {
  readonly setting: string;
  readonly value: string;
  /** Where it came from, such as `createTheme palette.primary.main in src/theme.ts`. */
  readonly from: string;
}

/** A value the check's floor would refuse, moved to the nearest value that passes. Each one is named in the report. */
export interface Raised {
  readonly setting: string;
  readonly was: string;
  readonly now: string;
  readonly why: string;
}

/** The site's other modules, by the name one of its files imports them with. */
export type SiteModules = (from: string, specifier: string) => { readonly file: string; readonly text: string } | undefined;

/** Finds the module an import names among the site's own source files: relative, by the tsconfig's aliases, or from `src/`. */
export function siteModules(sources: ReadonlyMap<string, string>, aliases: readonly { readonly prefix: string; readonly to: readonly string[] }[] = []): SiteModules {
  return (from, specifier) => {
    const bases: string[] = [];
    if (specifier.startsWith('.')) bases.push(posix.join(posix.dirname(from), specifier));
    else {
      for (const alias of aliases) if (alias.prefix !== '' && specifier.startsWith(alias.prefix)) for (const folder of alias.to) bases.push(posix.join(folder, specifier.slice(alias.prefix.length)));
      const bare = specifier.replace(/^[@~]\//, '');
      bases.push(posix.join('src', bare), bare);
    }
    for (const base of bases) {
      const stem = base.replace(/\.[jt]sx?$/, '');
      for (const file of [base, ...['ts', 'tsx', 'js', 'jsx'].flatMap(end => [`${stem}.${end}`, `${stem}/index.${end}`])]) {
        const text = sources.get(file);
        if (text !== undefined) return { file, text };
      }
    }
    return undefined;
  };
}

interface Reading {
  readonly modules: SiteModules | undefined;
  readonly known: Map<string, ThemeValues | undefined>;
  /** How many more names may be followed, so no source can make this run for ever. */
  budget: number;
  /** How many more values may be copied: constants that spread each other grow without end otherwise. */
  copies: number;
}

const MOST_COPIES = 50_000;
class TooMuch extends Error {}

/** Counts values about to be copied, and stops the reading when there are too many. */
function spend(reading: Reading, count: number): void {
  if ((reading.copies -= count) < 0) throw new TooMuch();
}

const MAX_DEPTH = 64;
const NAME = '[A-Za-z_$][\\w$]*';
const REFERENCE = new RegExp(`^${NAME}(?:\\s*(?:\\.\\s*${NAME}|\\[\\s*(?:\\d+|'[\\w$-]+'|"[\\w$-]+")\\s*\\]))*`);
/** A helper that gives its argument back with more keys beside it, so the argument's own keys are certain. */
const KEEPS_KEYS = /^createPaletteChannel\s*\(\s*/;

const space = (code: string, i: number): number => {
  while (/\s/.test(code.charAt(i))) i++;
  return i;
};

/** Sets a value at a path, taking out what was there, as a later property of an object does. */
function put(reading: Reading, out: ThemeValues, path: string, value: ThemeValues | undefined): void {
  // Looking through a large `out` for what to take out costs too.
  spend(reading, (value?.size ?? 0) + (out.size >> 8));
  if (path !== '') for (const key of [...out.keys()]) if (key === path || key.startsWith(`${path}.`)) out.delete(key);
  for (const [key, one] of value ?? []) out.set([path, key].filter(part => part !== '').join('.'), one);
}

/**
 * Reads one value that is certain without running anything: a literal, an object, or a name (and its members) that is a
 * `const` here or in a module of the site. A scalar is held under the empty key. `end` is where the value stops.
 */
function readValue(reading: Reading, file: string, code: string, i: number, level: number): { end: number; value: ThemeValues } | undefined {
  if (level > MAX_DEPTH) return undefined;
  const c = code.charAt(i);
  if (c === '{') {
    const value: ThemeValues = new Map();
    const end = readObject(reading, file, code, i, '', value, level + 1);
    return end === undefined ? undefined : { end, value };
  }
  if (c === '"' || c === "'") {
    const close = code.indexOf(c, i + 1);
    return close < 0 ? undefined : { end: close + 1, value: new Map([['', code.slice(i + 1, close)]]) };
  }
  const number = /^-?\d+(?:\.\d+)?/.exec(code.slice(i, i + 30));
  if (number !== null) return { end: i + number[0].length, value: new Map([['', Number(number[0])]]) };
  const helper = KEEPS_KEYS.exec(code.slice(i, i + 80));
  if (helper !== null) {
    const inner = readValue(reading, file, code, i + helper[0].length, level + 1);
    const close = inner === undefined ? -1 : space(code, inner.end);
    return inner === undefined || code.charAt(close) !== ')' ? undefined : { end: close + 1, value: inner.value };
  }
  const reference = REFERENCE.exec(code.slice(i, i + 200));
  if (reference === null) return undefined;
  const [name, ...members] = reference[0].match(/[\w$-]+/g)!;
  const base = binding(reading, file, code, name!, level + 1);
  if (base === undefined) return undefined;
  const path = members.join('.');
  const value: ThemeValues = new Map();
  spend(reading, base.size);
  for (const [key, one] of base) {
    if (path === '') value.set(key, one);
    else if (key === path) value.set('', one);
    else if (key.startsWith(`${path}.`)) value.set(key.slice(path.length + 1), one);
  }
  return value.size === 0 ? undefined : { end: i + reference[0].length, value };
}

/** A value that is the whole expression: nothing is added to it, called on it or chosen over it. */
function readWhole(reading: Reading, file: string, code: string, i: number, level: number): { end: number; value: ThemeValues } | undefined {
  const found = readValue(reading, file, code, i, level);
  if (found === undefined) return undefined;
  const after = /^(?:\s*(?:as\s+const\b|as\s+[\w$.]+|satisfies\s+[\w$.]+(?:<[^;{}()]{0,200}>)?))*/.exec(code.slice(found.end, found.end + 300))![0];
  const end = found.end + after.length;
  return /^[^\S\n]*(?:[,;})\]]|\r?\n(?!\s*[+\-*/.?&|([])|$)/.test(code.slice(end, end + 200)) ? { end, value: found.value } : undefined;
}

/** What a name stands for in a file: its one `const`, or what it imports from a module of the site. */
function binding(reading: Reading, file: string, code: string, name: string, level: number): ThemeValues | undefined {
  const key = `${file}\n${name}`;
  if (reading.known.has(key)) return reading.known.get(key);
  if (level > MAX_DEPTH || reading.budget-- <= 0) return undefined;
  // Held as unknown while it is read, so a name that leads back to itself ends here.
  reading.known.set(key, undefined);
  let found: ThemeValues | undefined;
  const declared = [...code.matchAll(new RegExp(`(?<![\\w$.])(const|let|var)\\s+${name.replace(/\$/g, '\\$&')}(?![\\w$])\\s*(?::[^=;]{0,300})?=(?![=>])\\s*`, 'g'))];
  if (declared.length === 1 && declared[0]![1] === 'const') found = readWhole(reading, file, code, declared[0]!.index + declared[0]![0].length, level + 1)?.value;
  else if (declared.length === 0) {
    const from = importsOf(code).flatMap(one => one.names).find(one => one.local === name);
    if (from !== undefined) found = exported(reading, file, from.module, from.imported, level + 1);
  }
  reading.known.set(key, found);
  return found;
}

/** What a module of the site exports under a name, followed through the files that only pass it on. */
function exported(reading: Reading, from: string, specifier: string, name: string, level: number): ThemeValues | undefined {
  const module = level > MAX_DEPTH || reading.budget-- <= 0 ? undefined : reading.modules?.(from, specifier);
  if (module === undefined) return undefined;
  const code = codeOf(module.file, module.text);
  if (name === 'default') {
    const at = /(?<![\w$.])export\s+default\s+/.exec(code);
    return at === null ? undefined : readWhole(reading, module.file, code, at.index + at[0].length, level + 1)?.value;
  }
  for (const list of code.matchAll(/(?<![\w$.])export\s*\{([^}]*)\}(?:\s*from\s*['"]([^'"\n]+)['"])?/g)) {
    for (const part of list[1]!.split(',')) {
      const [local, as] = part.trim().split(/\s+as\s+/);
      if ((as ?? local) !== name || !local) continue;
      return list[2] === undefined ? binding(reading, module.file, code, local, level + 1) : exported(reading, module.file, list[2], local, level + 1);
    }
  }
  const here = binding(reading, module.file, code, name, level + 1);
  if (here !== undefined) return here;
  for (const star of code.matchAll(/(?<![\w$.])export\s*\*\s*from\s*['"]([^'"\n]+)['"]/g)) {
    const found = exported(reading, module.file, star[1]!, name, level + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** Reads one object literal that starts at `start` (a `{`). Sets the flat values and gives where it ends, or undefined when it is not balanced. */
function readObject(reading: Reading, file: string, code: string, start: number, prefix: string, out: ThemeValues, level = 0): number | undefined {
  if (level > MAX_DEPTH) return undefined;
  let i = start + 1;
  // Skips one value we do not read: a call, an array, anything up to the next comma at this depth.
  const skipValue = (): boolean => {
    let depth = 0;
    for (; i < code.length; i++) {
      const c = code.charAt(i);
      if (c === '"' || c === "'" || c === '`') {
        const close = code.indexOf(c, i + 1);
        if (close < 0) return false;
        i = close;
      } else if (c === '(' || c === '[' || c === '{') depth++;
      else if (c === ')' || c === ']') {
        // A closer with nothing open is not part of an object we can read: give up on this theme.
        if (depth === 0) return false;
        depth--;
      } else if (c === '}') {
        if (depth === 0) return true;
        depth--;
      } else if (c === ',' && depth === 0) return true;
    }
    return false;
  };
  const at = (key: string): string => (prefix === '' ? key : `${prefix}.${key}`);
  for (let before = -1; ; ) {
    // Every turn moves on. A turn that did not is a source this reader does not understand.
    if (i <= before) return undefined;
    before = i;
    i = space(code, i);
    const c = code.charAt(i);
    if (c === '') return undefined;
    if (c === '}') return i + 1;
    if (c === ',') {
      i++;
      continue;
    }
    if (code.startsWith('...', i)) {
      const spread = readWhole(reading, file, code, space(code, i + 3), level + 1);
      if (spread === undefined) {
        if (!skipValue()) return undefined;
        continue;
      }
      // A spread sets each of its top keys whole.
      spend(reading, spread.value.size);
      const tops = new Map<string, ThemeValues>();
      for (const [path, one] of spread.value) {
        const [top, ...rest] = path.split('.');
        if (!top) continue;
        const under = tops.get(top) ?? new Map();
        tops.set(top, under.set(rest.join('.'), one));
      }
      for (const [top, under] of tops) put(reading, out, at(top), under);
      i = spread.end;
      continue;
    }
    const quoted = /^(["'])([\w$-]+)\1/.exec(code.slice(i, i + 80));
    const bare = /^(?:[A-Za-z_$][\w$]*|\d+)/.exec(code.slice(i, i + 80));
    const key = quoted?.[2] ?? bare?.[0];
    if (key === undefined) {
      // A computed key: skip to the next comma.
      if (!skipValue()) return undefined;
      continue;
    }
    i = space(code, i + (quoted?.[0].length ?? bare?.[0].length ?? 0));
    const next = code.charAt(i);
    if (next === ',' || next === '}') {
      // A shorthand property is the name's own value.
      if (quoted === null) put(reading, out, at(key), binding(reading, file, code, key, level + 1));
      continue;
    }
    if (next !== ':') continue;
    i = space(code, i + 1);
    const value = readWhole(reading, file, code, i, level + 1);
    put(reading, out, at(key), value?.value);
    if (value !== undefined) i = value.end;
    else if (!skipValue()) return undefined;
  }
}

/** `createTheme` and `extendTheme`, under the names the file imports them by. */
function themeCalls(code: string): RegExp {
  const names = importsOf(code).flatMap(one => one.names.filter(name => one.module.startsWith('@mui/') && /^(createTheme|extendTheme|experimental_extendTheme)$/.test(name.imported)).map(name => name.local));
  return new RegExp(`(?<![\\w$])(?:${['createTheme', 'extendTheme', ...names].map(name => name.replace(/\$/g, '\\$&')).join('|')})\\s*\\(`, 'g');
}

/** What the light scheme says, at the paths a theme with one look would use. A `var()` of MUI's own palette names is followed. */
function lightScheme(values: ThemeValues): ThemeValues {
  for (const [key, value] of [...values]) if (key.startsWith('colorSchemes.light.')) values.set(key.slice('colorSchemes.light.'.length), value);
  for (const [key, value] of values) {
    let now = value;
    for (let step = 0; step < 4 && typeof now === 'string'; step++) {
      const name = /^var\(--mui-palette-([A-Za-z]+)-(\w+)\)$/.exec(now);
      const next = name === null ? undefined : values.get(`palette.${name[1]}.${name[2]}`);
      if (next === undefined) break;
      now = next;
    }
    if (now !== value) values.set(key, now);
  }
  return values;
}

/**
 * Every `createTheme` or `extendTheme` call in one source file, with what its arguments certainly say. With the site's
 * `modules`, a name imported from another of its files is followed there. Nothing is ever run.
 */
export function readMuiThemes(file: string, text: string, modules?: SiteModules): MuiTheme[] {
  const out: MuiTheme[] = [];
  const code = codeOf(file, text);
  const reading: Reading = { modules, known: new Map(), budget: 2000, copies: MOST_COPIES };
  for (const call of code.matchAll(themeCalls(code))) {
    try {
      const values: ThemeValues = new Map();
      let i = space(code, call.index + call[0].length);
      // Each argument is merged over the ones before, leaf by leaf, as MUI does.
      for (let count = 0; count < 8; count++) {
        const argument = readWhole(reading, file, code, i, 0);
        if (argument === undefined) break;
        spend(reading, argument.value.size);
        for (const [key, value] of argument.value) if (key !== '') values.set(key, value);
        i = space(code, argument.end);
        if (code.charAt(i) !== ',') break;
        i = space(code, i + 1);
      }
      if (values.size > 0) out.push({ file, values: lightScheme(values) });
    } catch (problem) {
      if (!(problem instanceof TooMuch)) throw problem;
      out.push({ file, values: new Map(), why: `${file} builds its theme from constants that spread into more than ${MOST_COPIES} values, so it was not read.` });
      break;
    }
  }
  return out;
}

/** The brand setting each theme value stands for, and the kind of value it is. `connect-mui.ts` reads it the other way. */
export const THEME_PATHS: readonly (readonly [path: string, setting: string, kind: 'colour' | 'font' | 'corner' | 'size'])[] = [
  ['palette.primary.main', '--color-action', 'colour'],
  ['palette.secondary.main', '--color-accent', 'colour'],
  ['palette.error.main', '--color-danger', 'colour'],
  ['palette.success.main', '--color-success', 'colour'],
  ['palette.warning.main', '--color-warning', 'colour'],
  ['palette.text.primary', '--color-text', 'colour'],
  ['palette.text.secondary', '--color-muted', 'colour'],
  ['palette.text.disabled', '--color-disabled', 'colour'],
  ['palette.background.default', '--color-surface', 'colour'],
  ['palette.background.paper', '--color-raised', 'colour'],
  ['palette.divider', '--color-line', 'colour'],
  ['typography.fontFamily', '--font-body', 'font'],
  ['shape.borderRadius', '--radius-control', 'corner'],
  ['typography.fontSize', '--text-body', 'size'],
];

/** A colour written the plain way. Nothing that could close a rule or start a comment is ever written into a stylesheet. */
export const PLAIN_COLOUR = /^[#\w\s.,%()/-]+$/;
export const PLAIN_FONT = /^[\w\s,'"-]+$/;

export const px = (n: number): string => `${Math.round(n * 100) / 100}px`;

/** Text as it may be written into a CSS comment: a comment end becomes harmless and a line break becomes a space, so it can never close the comment. */
export const plainPath = (path: string): string => path.replace(/[\r\n]/g, ' ').replace(/\*+\//g, m => `${m.slice(0, -1)}_/`);

/** The settings one theme gives. A later theme in the same site wins over an earlier one in `readThemeSettings`. */
export function themeSettings(theme: MuiTheme): ThemeSetting[] {
  const out: ThemeSetting[] = [];
  const from = (path: string): string => `createTheme ${path} in ${plainPath(theme.file)}`;
  for (const [path, setting, kind] of THEME_PATHS) {
    const value = theme.values.get(path);
    let written: string | undefined;
    if (kind === 'colour') written = typeof value === 'string' && PLAIN_COLOUR.test(value) && parseColour(value) !== undefined ? value.trim() : undefined;
    else if (kind === 'font') written = typeof value === 'string' && PLAIN_FONT.test(value) ? value.trim() : undefined;
    else if (typeof value === 'number' && (kind === 'corner' ? value >= 0 : value > 0)) written = px(value);
    if (written !== undefined) out.push({ setting, value: written, from: from(path) });
  }
  return out;
}

/** Every setting every theme in the site gives. A later theme wins; a dark theme (`palette.mode` is `dark`) is left out, since a brand is one look. */
export function readThemeSettings(themes: readonly MuiTheme[]): ThemeSetting[] {
  const by = new Map<string, ThemeSetting>();
  for (const theme of themes) {
    if (theme.values.get('palette.mode') === 'dark') continue;
    for (const s of themeSettings(theme)) by.set(s.setting, s);
  }
  return [...by.values()];
}

const hex = ([r, g, b]: readonly [number, number, number]): string => `#${[r, g, b].map(c => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`;

/** Moves a colour toward black or white, a little at a time, until it reads at `ratio` on `under`. */
export function raiseColour(colour: Colour, under: Colour, ratio: number): string | undefined {
  const toward = contrastOfColours({ rgb: [0, 0, 0], alpha: 1 }, under) >= contrastOfColours({ rgb: [255, 255, 255], alpha: 1 }, under) ? 0 : 255;
  for (let step = 1; step <= 100; step++) {
    const t = step / 100;
    // Rounded first: the colour measured is the one written.
    const rgb = colour.rgb.map(c => Math.round(c + (toward - c) * t)) as unknown as [number, number, number];
    if (contrastOfColours({ rgb, alpha: 1 }, under) >= ratio) return hex(rgb);
  }
  return undefined;
}

/** Words colours are held at 4.5 on the page and on a raised surface, edges at 3.0 on the page, the body size at 14px (IR505, IR512). */
const WORDS = ['--color-text', '--color-muted', '--color-action', '--color-accent', '--color-danger', '--color-success', '--color-warning'];

/**
 * Raises each value the floors would refuse, to the nearest value that passes, and names it. Only settings the site gave are changed,
 * and only against the surfaces the site gave: with no page colour in the theme, nothing is measured and nothing is guessed.
 */
export function raiseToFloors(settings: readonly ThemeSetting[]): { settings: ThemeSetting[]; raised: Raised[] } {
  const raised: Raised[] = [];
  const get = (name: string): string | undefined => settings.find(s => s.setting === name)?.value;
  const surfaces = ['--color-surface', '--color-raised'].flatMap(n => {
    const c = parseColour(get(n) ?? '');
    return c === undefined || c.alpha < 1 ? [] : [{ name: n, colour: c }];
  });
  const result = settings.map(s => {
    if (s.setting === '--text-body') {
      const n = Number.parseFloat(s.value);
      if (n >= 14) return s;
      raised.push({ setting: s.setting, was: s.value, now: '14px', why: 'body text is at least 14px' });
      return { ...s, value: '14px' };
    }
    const need = WORDS.includes(s.setting) ? 4.5 : s.setting === '--color-line' ? 3 : undefined;
    const colour = parseColour(s.value);
    if (need === undefined || colour === undefined || colour.alpha < 1) return s;
    // The surfaces the colour must read on. A surface is never raised against itself.
    const under = surfaces.filter(x => x.name !== s.setting);
    if (under.length === 0) return s;
    const worst = Math.min(...under.map(x => contrastOfColours(colour, x.colour)));
    if (worst >= need) return s;
    let now: string | undefined = s.value;
    let current = colour;
    for (const x of under) {
      if (contrastOfColours(current, x.colour) >= need) continue;
      now = raiseColour(current, x.colour, need);
      if (now === undefined) return s;
      current = parseColour(now) as Colour;
    }
    if (under.some(x => contrastOfColours(current, x.colour) < need)) return s;
    raised.push({ setting: s.setting, was: s.value, now: now as string, why: `${need === 3 ? 'an edge' : 'words'} must read at ${need} to 1 on the page and on a raised surface (${worst.toFixed(2)} to 1 as the theme has it)` });
    return { ...s, value: now as string };
  });
  return { settings: result, raised };
}
