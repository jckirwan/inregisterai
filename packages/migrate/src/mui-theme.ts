/**
 * Reads the values a site gives MUI's `createTheme`, from the site's own source, into brand settings.
 * Only what is written in the site's source is read. MUI's own defaults are never filled in: a value the site did not
 * write gives no setting. Anything that is not a plain literal (a variable, a call, a spread) is skipped, never guessed.
 */
import { contrastOfColours, parseColour } from '../../definition/src/measure.ts';
import type { Colour } from '../../definition/src/measure.ts';

/** A value read from a theme: a string or a number, at a dotted path such as `palette.primary.main`. */
export type ThemeValues = Map<string, string | number>;

/** What was read from one call of `createTheme`. */
export interface MuiTheme {
  readonly file: string;
  readonly values: ThemeValues;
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

const CALL = /\b(?:createTheme|extendTheme)\s*\(/g;

/** Reads one object literal that starts at `start` (a `{`). Returns the flat values and where it ends, or undefined when it is not balanced. */
const MAX_DEPTH = 64;

function readObject(text: string, start: number, prefix: string, out: ThemeValues, level = 0): number | undefined {
  if (level > MAX_DEPTH) return undefined;
  let i = start + 1;
  const skipSpace = (): void => {
    for (;;) {
      while (/\s/.test(text.charAt(i))) i++;
      if (text.startsWith('//', i)) i = text.indexOf('\n', i) < 0 ? text.length : text.indexOf('\n', i);
      else if (text.startsWith('/*', i)) i = text.indexOf('*/', i) < 0 ? text.length : text.indexOf('*/', i) + 2;
      else return;
    }
  };
  // Skips one value we do not read: a call, a variable, an array, anything up to the next comma at this depth.
  const skipValue = (): boolean => {
    let depth = 0;
    for (; i < text.length; i++) {
      const c = text.charAt(i);
      if (c === '"' || c === "'" || c === '`') {
        const close = text.indexOf(c, i + 1);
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
  for (let before = -1; ; ) {
    // Every turn moves on. A turn that did not is a source this reader does not understand.
    if (i <= before) return undefined;
    before = i;
    skipSpace();
    const c = text.charAt(i);
    if (c === '') return undefined;
    if (c === '}') return i + 1;
    if (c === ',') {
      i++;
      continue;
    }
    const quoted = /^(["'])([\w$-]+)\1/.exec(text.slice(i, i + 80));
    const bare = /^[A-Za-z_$][\w$]*/.exec(text.slice(i, i + 80));
    const key = quoted?.[2] ?? bare?.[0];
    if (key === undefined) {
      // A spread or a computed key: skip to the next comma.
      if (!skipValue()) return undefined;
      continue;
    }
    i += quoted?.[0].length ?? bare?.[0].length ?? 0;
    skipSpace();
    if (text.charAt(i) !== ':') {
      // A shorthand property: nothing to read.
      continue;
    }
    i++;
    skipSpace();
    const path = prefix === '' ? key : `${prefix}.${key}`;
    const v = text.charAt(i);
    if (v === '{') {
      const end = readObject(text, i, path, out, level + 1);
      if (end === undefined) return undefined;
      i = end;
    } else if (v === '"' || v === "'") {
      const close = text.indexOf(v, i + 1);
      if (close < 0) return undefined;
      const body = text.slice(i + 1, close);
      i = close + 1;
      skipSpace();
      // A string that is part of an expression (`'a' + b`) is not a plain literal.
      if (text.charAt(i) === ',' || text.charAt(i) === '}') out.set(path, body);
      else if (!skipValue()) return undefined;
    } else {
      const number = /^-?\d+(?:\.\d+)?/.exec(text.slice(i, i + 30));
      if (number !== null) {
        const after = text.slice(i + number[0].length).match(/^\s*([,}])/);
        if (after !== null) {
          out.set(path, Number(number[0]));
          i += number[0].length;
          continue;
        }
      }
      if (!skipValue()) return undefined;
    }
  }
}

/** Every `createTheme` or `extendTheme` call in one source file whose first argument is an object literal. */
export function readMuiThemes(file: string, text: string): MuiTheme[] {
  const out: MuiTheme[] = [];
  CALL.lastIndex = 0;
  for (let m = CALL.exec(text); m !== null; m = CALL.exec(text)) {
    let i = m.index + m[0].length;
    while (/\s/.test(text.charAt(i))) i++;
    if (text.charAt(i) !== '{') continue;
    const values: ThemeValues = new Map();
    if (readObject(text, i, '', values) !== undefined && values.size > 0) out.push({ file, values });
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
const PLAIN_COLOUR = /^[#\w\s.,%()/-]+$/;
const PLAIN_FONT = /^[\w\s,'"-]+$/;

const px = (n: number): string => `${Math.round(n * 100) / 100}px`;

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
    const rgb = colour.rgb.map(c => c + (toward - c) * t) as unknown as [number, number, number];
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
