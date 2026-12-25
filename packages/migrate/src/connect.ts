/**
 * Connects a site's own design settings to the brand (record 0099). `--primary: #1d4ed8` becomes
 * `--primary: var(--site-primary, #1d4ed8)` and the brand holds `--site-primary`. Planning is pure: it writes nothing.
 * The CSS is a stranger's: it is only cut and joined, never rewritten, and only a value a brand may hold is taken.
 */
import { readFileSync } from 'node:fs';
import { unsafeBrandText } from '../../check/src/brands.ts';
import { parseColour, parseTokens, resolveToken } from '../../definition/src/index.ts';
import { COMMON_NAMES, PARTS, siteName, unwrapSite } from './brand.ts';
import { filesUnder } from './project.ts';

export interface SheetText {
  readonly path: string;
  readonly text: string;
}

/** One of the site's names that reads the brand. `value` is what the brand holds for it. */
export interface ConnectedSetting {
  readonly name: string;
  /** The brand's name for it. */
  readonly site: string;
  readonly value: string;
  /** Three bare numbers that the site wraps in `hsl()`. The brand holds them the same way. */
  readonly parts: boolean;
  /** The product setting it means, where the name itself does not say. */
  readonly sameAs?: string;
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
  /** In a rule of the dark look: `.dark`, `[data-theme=dark]`, `prefers-color-scheme: dark`. */
  readonly dark: boolean;
  /** In `:root`, `html`, `:host` or `@theme`, with no condition around it. */
  readonly ordinary: boolean;
  readonly important: boolean;
  /** The cascade layer it is in. Undefined with none; `@theme` is Tailwind's `theme`. */
  readonly layer: string | undefined;
  /** How strongly its selector matches the root element: `:root` 2, `html` 1, `:host` alone 0. */
  readonly weight: number;
}

/** What a sheet says about the order of the cascade. */
interface Order {
  /** Each `@layer a, b;` statement. */
  readonly statements: string[][];
  /** Where Tailwind 3 puts what is in `@layer base`, when the sheet has `@tailwind base`. */
  tailwindAt?: number;
  /** An `@import` that puts a whole file in a layer. */
  layeredImport: boolean;
  /** Tailwind 4, which declares its layers in one known order. */
  tailwind4: boolean;
  tailwind3: boolean;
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
function read(css: string): { declarations: Declaration[]; registered: string[]; order: Order } | undefined {
  const declarations: Declaration[] = [];
  const registered: string[] = [];
  const order: Order = { statements: [], layeredImport: false, tailwind4: false, tailwind3: false };
  const open: { state: State; layer: string | undefined; weight: number; dark: boolean }[] = [];
  /** A rule with no `;`: `@layer a, b`, `@tailwind base` or an `@import`. */
  const directive = (at: number): void => {
    const text = blank(css.slice(from, at)).trim();
    const statement = /^@layer\s+([\w.-]+(\s*,\s*[\w.-]+)*)$/.exec(text)?.[1];
    if (statement !== undefined && open.length === 0) order.statements.push(statement.split(',').map(one => one.trim()));
    if (/^@tailwind\s/.test(text)) order.tailwind3 = true;
    if (/^@tailwind\s+base$/.test(text)) order.tailwindAt = from;
    if (/^@import\s+(url\(\s*)?["']tailwindcss/.test(text)) order.tailwind4 = true;
    else if (/^@import\b.*\blayer\b/.test(text)) order.layeredImport = true;
  };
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
    const rule = open.at(-1);
    const important = /^\s*!\s*important/i.test(css.slice(last, at).replace(/\/\*[\s\S]*?\*\//g, ''));
    if (last > first) declarations.push({ name: found, from: first, to: last, ordinary: rule?.state === 'root', dark: rule?.dark ?? false, important, layer: rule?.layer, weight: rule?.weight ?? 0 });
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
      const outer = open.at(-1);
      const head = blank(prelude).trim();
      const named = /^@layer\b\s*([\w.-]*)$/i.exec(head)?.[1];
      // A layer with no name is one of its own, and a layer in a layer is named by both.
      const layer =
        named !== undefined ? [outer?.layer, named === '' ? `?${at}` : named].filter(one => one !== undefined).join('.') : /^@theme\b/i.test(head) ? (outer?.layer ?? 'theme') : outer?.layer;
      const selectors = head.split(',').map(one => one.trim().toLowerCase());
      const weight = /^@theme\b/i.test(head) || selectors.includes(':root') ? 2 : selectors.includes('html') ? 1 : head.startsWith('@') ? (outer?.weight ?? 0) : 0;
      const dark = (outer?.dark ?? false) || /(?<![a-z])(dark|night)(?![a-z])/i.test(head.replace(/:not\([^()]*\)/g, ''));
      open.push({ state: stateOf(prelude, outer?.state ?? 'top'), layer, weight, dark });
      from = at + 1;
    } else if (c === ';' || c === '}') {
      end(at);
      if (c === ';') directive(at);
      if (c === '}' && open.pop() === undefined) return undefined;
      from = at + 1;
    }
  }
  return open.length === 0 && depth === 0 ? { declarations, registered, order } : undefined;
}

interface Use {
  readonly sheet: SheetText;
  readonly at: Declaration;
  readonly value: string;
  readonly done: boolean;
}

/** Tailwind's own layers, in the order it declares them. */
const TAILWIND = ['theme', 'base', 'components', 'utilities'];

/** Whether layer `a` comes after layer `b`, or undefined when nothing says. */
function layerAfter(a: string, b: string, orders: readonly Order[]): boolean | undefined {
  const said = new Set<boolean>();
  for (const list of [...orders.flatMap(one => one.statements), ...(orders.some(one => one.tailwind4) ? [TAILWIND] : [])])
    if (list.includes(a) && list.includes(b)) said.add(list.indexOf(a) > list.indexOf(b));
  return said.size === 1 ? [...said][0] : undefined;
}

/** Whether `a` certainly beats `b` in the cascade of the ordinary look. */
function beats(a: Use, b: Use, orders: ReadonlyMap<SheetText, Order>): boolean {
  const all = [...orders.values()];
  if (a.at.important || b.at.important || a.at.weight === 0 || b.at.weight === 0) return false;
  const sameFile = a.sheet === b.sheet;
  if (!sameFile && all.some(one => one.layeredImport)) return false;
  const later = sameFile && a.at.from > b.at.from;
  const stronger = a.at.weight > b.at.weight || (a.at.weight === b.at.weight && later);
  if (a.at.layer === b.at.layer) return stronger;
  // Tailwind 3 takes its own `@layer` apart, and puts the rules where `@tailwind` stands. It must win read either way.
  const taken = (layer: string | undefined): boolean => layer !== undefined && TAILWIND.includes(layer) && all.some(one => one.tailwind3);
  if (a.at.layer === undefined) {
    if (!taken(b.at.layer)) return true;
    const base = orders.get(a.sheet)!.tailwindAt;
    return a.at.weight >= b.at.weight && sameFile && base !== undefined && a.at.from > base;
  }
  if (b.at.layer === undefined || taken(a.at.layer) || taken(b.at.layer)) return false;
  return layerAfter(a.at.layer, b.at.layer, all) === true;
}

const COLOUR = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(.*\))$/i;
// Each length ends at a space, a slash or the end, so a long run of digits is read one way only.
const LENGTHS = /^(?:(?:(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|%)?|calc\([^()]*\))(?:\s*\/\s*|\s+|$))+$/i;
const FAMILIES = /^["'A-Za-z_-][A-Za-z0-9"'\s,_.-]*$/;
/** The most times one name may be set and still be read. Every pair is compared, to find the one that wins. */
const MOST_USES = 100;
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
  const byName = new Map<string, Use[]>();
  const orders = new Map<SheetText, Order>();
  const declared = new Set<string>();
  const registered = new Set<string>();
  for (const sheet of sheets) {
    if (ours(sheet.text)) continue;
    const found = read(sheet.text);
    if (found === undefined) {
      left.set(sheet.path, 'a stylesheet that could not be read through, so none of it was touched');
      continue;
    }
    orders.set(sheet, found.order);
    for (const name of found.registered) registered.add(name);
    for (const at of found.declarations) {
      declared.add(at.name);
      if (!at.ordinary || /^--(site|ir|tw)-/.test(at.name)) continue;
      const written = sheet.text.slice(at.from, at.to);
      const value = unwrapSite(at.name, written);
      const uses = byName.get(at.name) ?? [];
      if (uses.length === 0) byName.set(at.name, uses);
      uses.push({ sheet, at, value, done: value !== written });
    }
  }
  const texts = readers.map(blank);
  const connected: ConnectedSetting[] = [];
  const added: string[] = [];
  const cuts = new Map<SheetText, Declaration[]>();
  for (const [name, all] of byName) {
    if (all.length > MOST_USES) {
      left.set(name, `set more than ${MOST_USES} times`);
      continue;
    }
    const flat = (use: Use): string => use.value.replace(/\s+/g, ' ').trim();
    // Set more than once with more than one value: only the one the cascade picks is the site's, and only it is connected.
    const winner = new Set(all.map(flat)).size === 1 ? all[0] : all.find(one => all.every(other => flat(other) === flat(one) || beats(one, other, orders)));
    const uses = winner === undefined ? all : all.filter(one => flat(one) === flat(winner));
    const values = new Set(uses.map(flat));
    const value = [...values][0]!;
    const parts = PARTS.test(value);
    // A line connected before is held to every rule but the one about its readers: a person may have edited it by hand.
    const before = uses.some(use => use.done);
    const reason = BUILD_NAMES.test(name)
      ? 'a value the build must know'
      : registered.has(name)
        ? 'registered with @property'
        : [...values].some(one => unsafeBrandText(siteName(name, parts), one) !== undefined)
          ? 'a value a brand may not hold'
          : winner === undefined
            ? 'set twice with different values, and which one wins is not certain'
            : /var\(/i.test(value)
              ? 'points at another setting'
              : !parts && !connectable(name, value)
                ? 'not a colour, corner, font or shadow'
                : parts && !before
                  ? partsReason(name, texts)
                  : undefined;
    if (reason !== undefined) {
      left.set(name, reason);
      continue;
    }
    connected.push({ name, site: siteName(name, parts), value, parts });
    const todo = uses.filter(use => !use.done);
    if (todo.length === 0) continue;
    added.push(name);
    for (const use of todo) cuts.set(use.sheet, [...(cuts.get(use.sheet) ?? []), use.at]);
  }
  const edits = [...cuts].map(([sheet, at]) => {
    let after = sheet.text;
    for (const one of [...at].sort((a, b) => b.from - a.from)) after = `${after.slice(0, one.from)}var(${siteName(one.name, PARTS.test(after.slice(one.from, one.to).replace(/\s+/g, ' ').trim()))}, ${after.slice(one.from, one.to)})${after.slice(one.to)}`;
    return { path: sheet.path, before: sheet.text, after };
  });
  return { edits, connected, added, left: [...left].map(([name, reason]) => ({ name, reason })), declared };
}

/** Whether the site has a dark look of its own: a setting of the ordinary look that a dark rule sets again. */
export function hasDarkLook(sheets: readonly string[]): boolean {
  const ordinary = new Set<string>();
  const dark = new Set<string>();
  for (const css of sheets) {
    if (ours(css)) continue;
    const found = read(css);
    // A sheet that cannot be read through counts as dark when it says so, since a swap would be the thing at risk.
    if (found === undefined && /\bdark\b/i.test(css)) return true;
    for (const at of found?.declarations ?? []) if (!/^--(tw|site|ir)-/.test(at.name)) (at.dark ? dark : at.ordinary ? ordinary : undefined)?.add(at.name);
  }
  return [...dark].some(name => ordinary.has(name));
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
export const meaningOf = (name: string): string | undefined => COMMON_NAMES.find(([, names]) => names.includes(name))?.[0];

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
    const name = one.site;
    // Asked again here: nothing is written into a brand that it may not hold.
    if (Object.hasOwn(tokens, name) || unsafeBrandText(name, one.value) !== undefined) continue;
    const setting = one.parts ? undefined : (one.sameAs ?? meaningOf(one.name));
    const now = setting === undefined || plan.declared.has(setting) ? undefined : resolveToken(setting, tokens, {});
    if (now !== undefined && comparable(now) === comparable(one.value)) {
      joined.push(one.name);
      lines.push(`${name}: var(${setting});`);
    } else lines.push(`${name}: ${one.value};${one.parts ? ' /* three numbers for hsl(): keep this form */' : ''}`);
  }
  if (lines.length === 0) return { css: brand, joined };
  return { css: `${brand}\n/* The site's own names (record 0099). The site's stylesheet reads each of these. */\n${lines.join('\n')}\n`, joined };
}
