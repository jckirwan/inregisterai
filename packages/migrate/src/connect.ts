/**
 * Connects a site's own design settings to the brand (record 0099). `--primary: #1d4ed8` becomes
 * `--primary: var(--site-primary, #1d4ed8)` and the brand holds `--site-primary`. Planning is pure: it writes nothing.
 * The CSS is a stranger's: it is only cut and joined, never rewritten, and only a value a brand may hold is taken.
 */
import { readFileSync } from 'node:fs';
import { unsafeBrandText } from '../../check/src/brands.ts';
import { parseColour, parseTokens, resolveToken } from '../../definition/src/index.ts';
import { COMMON_NAMES, siteName, unwrapSite } from './brand.ts';
import { filesUnder } from './project.ts';

export interface SheetText {
  readonly path: string;
  readonly text: string;
}

/** One of the site's names that reads the brand. `value` is what the brand holds for it. */
export interface ConnectedSetting {
  readonly name: string;
  readonly value: string;
  /** Three bare numbers that the site wraps in `hsl()`. The brand holds them the same way. */
  readonly parts: boolean;
}

export interface ConnectPlan {
  /** Files that change. */
  readonly edits: readonly { path: string; before: string; after: string }[];
  /** Every name that reads the brand once the edits are made, the ones connected before included. */
  readonly connected: readonly ConnectedSetting[];
  /** The names this plan connects. */
  readonly added: readonly string[];
  readonly left: readonly { name: string; reason: string }[];
  /** Every custom property the sheets set, in any scope. */
  readonly declared: ReadonlySet<string>;
}

interface Declaration {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  /** In `:root`, `html`, `:host` or `@theme`, with no condition around it. */
  readonly ordinary: boolean;
}

type State = 'top' | 'root' | 'no';

const blank = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, ' ');

function stateOf(prelude: string, within: State): State {
  const text = blank(prelude).trim();
  if (within === 'no') return 'no';
  if (/^@layer\b/i.test(text)) return within;
  if (/^@theme(\s+(inline|static|default))*$/i.test(text)) return within === 'top' ? 'root' : 'no';
  // Every selector of the list must be the whole site's, or a change would reach a part or another look.
  return within === 'top' && text.split(',').every(one => /^(:root|html|:host)$/i.test(one.trim())) ? 'root' : 'no';
}

/** Every custom property a sheet sets, with where its value is. Undefined for a sheet that cannot be read through. */
function read(css: string): { declarations: Declaration[]; registered: string[] } | undefined {
  const declarations: Declaration[] = [];
  const registered: string[] = [];
  const open: State[] = [];
  let from = 0;
  let depth = 0;
  const skipBlank = (at: number): number => {
    const gap = /(?:\s|\/\*[\s\S]*?\*\/)*/y;
    gap.lastIndex = at;
    gap.exec(css);
    return gap.lastIndex;
  };
  const end = (at: number): void => {
    const start = skipBlank(from);
    const name = /--[A-Za-z0-9_-]+/y;
    name.lastIndex = start;
    const found = name.exec(css)?.[0];
    if (found === undefined) return;
    const colon = skipBlank(start + found.length);
    if (css[colon] !== ':') return;
    const first = skipBlank(colon + 1);
    let last = at;
    for (;;) {
      while (last > first && /\s/.test(css[last - 1]!)) last--;
      if (last - 2 >= first && css.startsWith('*/', last - 2)) {
        last = css.lastIndexOf('/*', last - 2);
        continue;
      }
      const important = /!\s*important$/i.exec(css.slice(first, last));
      if (important === null) break;
      last -= important[0].length;
    }
    if (last > first) declarations.push({ name: found, from: first, to: last, ordinary: open.at(-1) === 'root' });
  };
  for (let at = 0; at < css.length; at++) {
    const c = css[at]!;
    if (c === '\\') at++;
    else if (c === '/' && css[at + 1] === '*') {
      const close = css.indexOf('*/', at + 2);
      if (close < 0) return undefined;
      at = close + 1;
    } else if (c === '"' || c === "'") {
      for (at++; at < css.length && css[at] !== c; at++) {
        if (css[at] === '\n') return undefined;
        if (css[at] === '\\') at++;
      }
      if (at >= css.length) return undefined;
    } else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (depth > 0) continue;
    else if (c === '{') {
      const prelude = css.slice(from, at);
      const property = /^@property\s+(--[A-Za-z0-9_-]+)$/i.exec(blank(prelude).trim())?.[1];
      if (property !== undefined) registered.push(property);
      open.push(stateOf(prelude, open.at(-1) ?? 'top'));
      from = at + 1;
    } else if (c === ';' || c === '}') {
      end(at);
      if (c === '}' && open.pop() === undefined) return undefined;
      from = at + 1;
    }
  }
  return open.length === 0 && depth === 0 ? { declarations, registered } : undefined;
}

const COLOUR = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(.*\))$/i;
const LENGTHS = /^((\d*\.?\d+(px|rem|em|%)?|calc\([^()]*\))\s*\/?\s*)+$/i;
const FAMILIES = /^["'A-Za-z_-][A-Za-z0-9"'\s,_.-]*$/;
const PARTS = /^\d*\.?\d+(deg)?\s+\d*\.?\d+%\s+\d*\.?\d+%$/;
const BUILD_NAMES = /^--(breakpoint|container|animate)(-|$)/;

/** Whether this is a colour, a corner, a font family or a shadow. Nothing else is connected. */
function connectable(name: string, value: string): boolean {
  if (/^(inherit|initial|unset|revert|revert-layer|currentcolor)$/i.test(value)) return false;
  if (COLOUR.test(value) || parseColour(value) !== undefined) return true;
  if (/radius|rounded/i.test(name)) return LENGTHS.test(value);
  if (/shadow|elevation/i.test(name)) return value === 'none' || /(^|\s)-?\d/.test(value);
  const family = /^--font(-family)?(-|$)|-font(-family)?$/i.test(name) && !/size|weight|height|spacing|leading|tracking|feature|variation|smoothing|style|synthesis/i.test(name);
  return family && FAMILIES.test(value);
}

/**
 * Why a name that holds three bare numbers is left, or undefined when every mention of it in the site is a setting of it or
 * one of the exact `hsl()` readings. That proves it is a colour, and that nothing reads the numbers in another way.
 */
function partsReason(name: string, readers: readonly string[]): string | undefined {
  const mention = new RegExp(`(?<![A-Za-z0-9_-])${name}(?![A-Za-z0-9_-])`, 'g');
  let readings = 0;
  for (const text of readers) {
    for (const found of text.matchAll(mention)) {
      const before = text.slice(Math.max(0, found.index - 40), found.index);
      const after = text.slice(found.index + name.length, found.index + name.length + 60);
      if (/^["']?\s*:/.test(after) && /(^|[{};,]|\*\/)\s*["']?$/.test(before)) continue;
      if (!/(?<![A-Za-z-])hsl\(\s*var\(\s*$/.test(before) || !/^\s*\)\s*(\/\s*(<alpha-value>|\d*\.?\d+%?|var\(\s*--[A-Za-z0-9_-]+\s*\))\s*)?\)/.test(after))
        return 'three bare numbers that something reads in a way other than hsl(var(...))';
      readings++;
    }
  }
  return readings > 0 ? undefined : 'three bare numbers that nothing reads as hsl(var(...))';
}

/** True for a stylesheet the product wrote. Its names are the product's own. */
const ours = (css: string): boolean => css.includes('--ir-brands:');

export function planConnect(sheets: readonly SheetText[], readers: readonly string[] = []): ConnectPlan {
  const left = new Map<string, string>();
  const byName = new Map<string, { sheet: SheetText; at: Declaration; value: string; done: boolean }[]>();
  const declared = new Set<string>();
  const registered = new Set<string>();
  for (const sheet of sheets) {
    if (ours(sheet.text)) continue;
    const found = read(sheet.text);
    if (found === undefined) {
      left.set(sheet.path, 'a stylesheet that could not be read through, so none of it was touched');
      continue;
    }
    for (const name of found.registered) registered.add(name);
    for (const at of found.declarations) {
      declared.add(at.name);
      if (!at.ordinary || /^--(site|ir|tw)-/.test(at.name)) continue;
      const written = sheet.text.slice(at.from, at.to);
      const value = unwrapSite(at.name, written);
      byName.set(at.name, [...(byName.get(at.name) ?? []), { sheet, at, value, done: value !== written }]);
    }
  }
  const texts = readers.map(blank);
  const connected: ConnectedSetting[] = [];
  const added: string[] = [];
  const cuts = new Map<SheetText, Declaration[]>();
  for (const [name, uses] of byName) {
    const values = new Set(uses.map(use => use.value.replace(/\s+/g, ' ').trim()));
    const value = [...values][0]!;
    const parts = PARTS.test(value);
    const reason = BUILD_NAMES.test(name)
      ? 'a value the build must know'
      : registered.has(name)
        ? 'registered with @property'
        : values.size > 1
          ? 'set twice with different values'
          : /var\(/i.test(value)
            ? 'points at another setting'
            : !parts && !connectable(name, value)
              ? 'not a colour, corner, font or shadow'
              : unsafeBrandText(siteName(name), value) !== undefined
                ? 'a value a brand may not hold'
                : parts
                  ? partsReason(name, texts)
                  : undefined;
    // A line connected before stays connected, whatever reads it now.
    const before = uses.some(use => use.done);
    if (reason !== undefined && !(before && values.size === 1)) {
      left.set(name, reason);
      continue;
    }
    connected.push({ name, value, parts });
    const todo = uses.filter(use => !use.done);
    if (todo.length === 0 || reason !== undefined) continue;
    added.push(name);
    for (const use of todo) cuts.set(use.sheet, [...(cuts.get(use.sheet) ?? []), use.at]);
  }
  const edits = [...cuts].map(([sheet, at]) => {
    let after = sheet.text;
    for (const one of [...at].sort((a, b) => b.from - a.from)) after = `${after.slice(0, one.from)}var(${siteName(one.name)}, ${after.slice(one.from, one.to)})${after.slice(one.to)}`;
    return { path: sheet.path, before: sheet.text, after };
  });
  return { edits, connected, added, left: [...left].map(([name, reason]) => ({ name, reason })), declared };
}

/** Files whose text may read a setting. */
const READS = /\.(css|scss|sass|less|tsx?|jsx?|mjs|cjs|mts|cts|html|vue|svelte|astro|mdx)$/;

/** `planConnect` over files on disk: the sheets to edit, and the folder whose every file may read them. */
export function connectFiles(sheets: readonly string[], readersRoot: string): ConnectPlan {
  const own = (path: string): boolean => !/(^|[\\/])(node_modules|vendor|\.next)[\\/]/.test(path);
  return planConnect(
    sheets.filter(path => path.endsWith('.css') && own(path)).map(path => ({ path, text: readFileSync(path, 'utf8') })),
    filesUnder(readersRoot, name => READS.test(name)).filter(own).map(path => readFileSync(path, 'utf8')),
  );
}

const comparable = (value: string): string => value.replace(/\s+/g, ' ').trim().toLowerCase();

/** The product setting a site's name means, by the well-known names. */
const meaningOf = (name: string): string | undefined => COMMON_NAMES.find(([, names]) => names.includes(name))?.[0];

/**
 * The draft brand with a `--site-*` line for each connected name it does not hold yet. A name is joined to a product setting
 * only when that changes nothing: the setting has the same meaning, the same final value in this brand, and the site does not
 * set it itself (the site's would win, and could point back here in a circle).
 */
export function withSiteSettings(brand: string, plan: Pick<ConnectPlan, 'connected' | 'declared'>): { css: string; joined: string[] } {
  const tokens = parseTokens(brand).tokens;
  const lines: string[] = [];
  const joined: string[] = [];
  for (const one of plan.connected) {
    const name = siteName(one.name);
    if (Object.hasOwn(tokens, name)) continue;
    const setting = one.parts ? undefined : meaningOf(one.name);
    const now = setting === undefined || plan.declared.has(setting) ? undefined : resolveToken(setting, tokens, {});
    if (now !== undefined && comparable(now) === comparable(one.value)) {
      joined.push(one.name);
      lines.push(`${name}: var(${setting});`);
    } else lines.push(`${name}: ${one.value};${one.parts ? ' /* three numbers for hsl(): keep this form */' : ''}`);
  }
  if (lines.length === 0) return { css: brand, joined };
  return { css: `${brand}\n/* The site's own names (record 0099). The site's stylesheet reads each of these. */\n${lines.join('\n')}\n`, joined };
}
