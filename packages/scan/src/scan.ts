import { findHandMade } from './behaviours.ts';
import { decodeEntities } from './entities.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join, relative, resolve, sep } from 'node:path';
import { colourDistance, findColours, groupColours, parseColour } from './colour.ts';
import type { ColourHit, Rgba } from './colour.ts';
import { findCopies, unitsOf } from './copies.ts';
import { folderOf } from './folders.ts';
import type { Unit } from './copies.ts';
import { apiToolsIn, inOrder, requiresLaravel } from './api-tools.ts';
import { isAllowedCall, isApiLayer, matchCall, readRtkEndpoints, redactAddress } from './contract.ts';
import { matchesAny } from './glob.ts';
import { blankComments, walkMarkup } from './markup.ts';
import { SNIFFS, ATTR_ALIASES, canonicalAttr, ecosystemById, ecosystemOfFile, hasEvent, isBound, isWrapperTag, unreadableOfFile } from './ecosystems.ts';
import type { Ecosystem } from './ecosystems.ts';
import { blankFrontmatter, findEmbedded, maskHoles, templatesOnly, withoutTemplates } from './tolerant.ts';
import { hostMatcher, parseHostRules, styleElements, styleProperties, templateStyles } from './overrides.ts';
import type { HostRule } from './overrides.ts';
import type { Attr, Tag } from './markup.ts';
import type { ResolvedConfig, Role } from './config.ts';
import { adviceFor } from './messages.ts';
import { inregisterDefaults } from './presets/inregister.ts';
import { readTokenFiles } from './tokens.ts';
import { isSharedSource, readImports, resolveRole, sharedEntries, sharedSources } from './shared.ts';
import { FINDING_KINDS } from './types.ts';
import type { AllowedOverride, ButtonSeen, CoverageNote, Finding, FindingKind, KnownCall, ScanDetail, ScanOptions, ScanResult, SharedEntry } from './types.ts';

/** Stylesheets. Every other file the scanner reads is an ecosystem in `ecosystems.ts`. */
const STYLE_EXTENSIONS = new Set(['.css', '.scss']);
const SKIPPED_FOLDERS = new Set(['node_modules', 'dist', 'coverage', 'generated', '__tests__', '__mocks__', '__fixtures__',
  // Where the scan writes its own reports. A second scan must not read them as the app's code.
  'drift-scan']);
/** Tests, stories, generated files and type declarations are never app code on screen. */
const SKIPPED_FILE = /\.(?:test|spec|stories|generated)\.[^.]+$|\.d\.ts$/;

/** A vendored release of the shared design system, kept inside a site. It is not the app's own code. */
const VENDORED_RELEASE = /(?:^|\/)vendor\/inregister$/;

const VOID_ELEMENTS = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'area', 'base', 'col', 'embed', 'source', 'track', 'wbr']);
/** Elements a keyboard can already reach and press. */
const INTERACTIVE = new Set(['button', 'a', 'input', 'select', 'textarea', 'summary', 'label', 'option', 'details']);
const INLINE_WRAPPERS = new Set(['span', 'strong', 'b', 'em', 'i', 'small', '']);
const BUTTON_INPUT_TYPES =new Set(['submit', 'button', 'reset', 'image']);
const NO_BLOCK_INPUT_TYPES = new Set(['checkbox', 'radio', 'range', 'file', 'color', 'date', 'time', 'datetime-local', 'month', 'week']);

/** The role of the shared piece that does the job of a native field, by input type. Types not here have no role. */
const INPUT_TYPE_ROLES: Readonly<Record<string, Role>> = {
  checkbox: 'checkbox',
  radio: 'radio',
  range: 'slider',
  file: 'file-field',
  color: 'colour-field',
  date: 'date-field',
  time: 'time-field',
};


function listFiles(folder: string, include: readonly string[], exclude: readonly string[]): { files: string[]; unreadable: string[] } {
  const found: string[] = [];
  const unreadable: string[] = [];
  const visit = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isDirectory()) {
        const path = join(dir, entry.name);
        const local = relative(folder, path).split(sep).join('/');
        if (!SKIPPED_FOLDERS.has(entry.name) && !entry.name.startsWith('.') && !VENDORED_RELEASE.test(local)) visit(path);
      } else if ((STYLE_EXTENSIONS.has(extname(entry.name).toLowerCase()) || ecosystemOfFile(entry.name) !== null || unreadableOfFile(entry.name) !== null) && !SKIPPED_FILE.test(entry.name)) {
        const path = join(dir, entry.name);
        const local = relative(folder, path).split(sep).join('/');
        if ((include.length === 0 || matchesAny(local, include)) && !matchesAny(local, exclude)) (ecosystemOfFile(entry.name) === null && !STYLE_EXTENSIONS.has(extname(entry.name).toLowerCase()) ? unreadable : found).push(path);
      }
    }
  };
  visit(folder);
  return { files: found, unreadable };
}

/** Tailwind-style utility classes, with any variants such as `hover:`. They say how something looks, not what it is. */
const UTILITY_CLASS = /^(?:[\w-]+:)*!?-?(?:bg|text|border|ring|shadow|from|to|via|fill|stroke|outline|decoration|accent|caret|divide|placeholder)-/;

const PALETTE_NAMES = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
/** A Tailwind class that picks a colour from the palette, such as `text-cyan-700`, `bg-black/70` or `hover:text-white`. */
const PALETTE_CLASS = new RegExp(
  `^(?:[\\w-]+:)*!?-?(?:bg|text|border|ring|shadow|from|to|via|fill|stroke|outline|decoration|accent|caret|divide|placeholder)-(?:black|white|(?:${PALETTE_NAMES})-(?:50|[1-9]00|950))(?:/\\d+)?$`,
);

function markupClasses(classes: readonly string[]): string[] {
  return classes.filter(name => !UTILITY_CLASS.test(name));
}

/** The same id written as a literal or as code: `{'a'}` and `"a"` are `a`, and `{id}` stays `{id}`. */
function labelKey(code: string): string {
  const inner = code.replace(/^\{\s*|\s*\}$/g, '');
  const literal = /^(['"`])((?:(?!\1)[^\\]|\\.)*)\1$/.exec(inner);
  return literal !== null ? (literal[2] ?? '') : `{${inner.replace(/\s+/g, '')}}`;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function lineFinder(source: string): (offset: number) => number {
  const starts = [0];
  for (let i = 0; i < source.length; i++) if (source.charAt(i) === '\n') starts.push(i + 1);
  return offset => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if ((starts[middle] ?? 0) <= offset) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
}

/** Splits `PricingCardsV2` or `plan-card` into lower-case words. */
function wordsOf(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(word => word.length > 1);
}

function sameStem(a: string, b: string): boolean {
  const length = Math.min(4, a.length, b.length);
  return length >= 3 && a.slice(0, length) === b.slice(0, length);
}

function shorten(text: string, max = 60): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 3)}...` : flat;
}

/** Says whether a text is something a person would read, and not a class name, an address or an id. */
export function looksLikeWords(text: string): boolean {
  const value = text.trim();
  if (!/[A-Za-z]{2,}/.test(value)) return false;
  if (/^(?:https?:|mailto:|tel:|www\.|\.{0,2}\/\S|#)/i.test(value)) return false;
  if (/[{}<>=;]/.test(value)) return false;
  if (!/\s/.test(value)) {
    if (/[_/\\@]/.test(value) || /[a-z][A-Z]/.test(value) || /\d/.test(value) || /^[a-z]+(?:-[a-z]+)+$/.test(value)) return false;
  }
  return true;
}

/** Says whether a lone word is a name written on screen, such as `GitHub` or `YouTube`, and not an identifier. */
function looksLikeName(text: string): boolean {
  return /^[A-Z][a-z]+(?:[A-Z][a-z]+)+$/.test(text.trim());
}

/** The stretches of code inside a call to a translated function, such as `word('plan.saved')`. */
function translatedRanges(code: string, calls: RegExp): [number, number][] {
  const ranges: [number, number][] = [];
  calls.lastIndex = 0;
  for (let match = calls.exec(code); match !== null; match = calls.exec(code)) {
    const open = match.index + match[0].length - 1;
    let depth = 0;
    for (let i = open; i < code.length; i++) {
      const char = code.charAt(i);
      if (char === '(') depth += 1;
      else if (char === ')' && --depth === 0) {
        ranges.push([open, i]);
        break;
      }
    }
  }
  return ranges;
}

/** The source with every call to a translated function, such as `word('plan.saved')`, taken out. A key says nothing about structure. */
function withoutTranslatedCalls(code: string, calls: RegExp): string {
  const ranges = translatedRanges(code, calls);
  if (ranges.length === 0) return code;
  let out = '';
  let at = 0;
  for (const [open, close] of ranges) {
    if (open < at) continue;
    calls.lastIndex = 0;
    // The name sits before its bracket: walk back over word characters.
    let start = open;
    while (start > at && /[\w$]/.test(code.charAt(start - 1))) start -= 1;
    out += `${code.slice(at, start)} `;
    at = close + 1;
  }
  return out + code.slice(at);
}

interface TextRead {
  readonly plain: string;
  readonly plainOffset: number;
  readonly literals: readonly { readonly text: string; readonly offset: number }[];
  readonly hadCode: boolean;
}

/**
 * Reads the source between two tags. Text outside `{...}` is on-screen text.
 * Quoted strings inside `{...}` are on-screen text too when they read like words,
 * as in `{sent ? 'Sent' : 'Send invite'}`.
 * A `}` with no opening means everything before it was code, so it is thrown away.
 */
function readText(raw: string, offset: number, jsx: boolean, translated: RegExp | null): TextRead {
  let plain = '';
  let plainOffset = -1;
  let literals: { text: string; offset: number }[] = [];
  let depth = 0;
  let codeStart = -1;
  let hadCode = false;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charAt(i);
    if (char === '{') {
      if (depth === 0) codeStart = i;
      depth += 1;
      hadCode = true;
    } else if (char === '}') {
      if (depth === 0) {
        plain = '';
        plainOffset = -1;
        literals = [];
        continue;
      }
      depth -= 1;
      if (depth === 0 && jsx) {
        const code = raw.slice(codeStart + 1, i);
        const quoted = /(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
        const inside = translated === null ? [] : translatedRanges(code, translated);
        for (let match = quoted.exec(code); match !== null; match = quoted.exec(code)) {
          const text = match[2] ?? '';
          if (inside.some(([from, to]) => match.index > from && match.index < to)) continue;
          const before = code.slice(0, match.index);
          const after = code.slice(match.index + match[0].length);
          if (/(?:[=!]==?|[([,]|\bcase)\s*$/.test(before) || /^\s*(?:[=!]==?|[\])])/.test(after)) continue;
          if (looksLikeWords(text) && (/\s/.test(text.trim()) || /^[A-Z]/.test(text.trim()))) {
            literals.push({ text, offset: offset + codeStart + 1 + match.index });
          }
        }
      }
    } else if (depth === 0) {
      if (plainOffset === -1 && !/\s/.test(char)) plainOffset = offset + i;
      plain += char;
    }
  }
  // Words arrive as the page shows them: `Here&apos;s` is "Here's".
  const cleaned = decodeEntities(plain).replace(/\s+/g, ' ').trim();
  return { plain: cleaned, plainOffset, literals, hadCode };
}

/**
 * The attribute with one of these names. A bound spelling of the same name counts too, so `aria-label` finds
 * `[attr.aria-label]`, `:aria-label` and `x-bind:aria-label`, and `href` finds Angular's `routerLink`.
 */
function attr(tag: Tag, ...names: readonly string[]): Attr | undefined {
  const exact = tag.attrs.find(candidate => names.includes(candidate.name) || names.includes(candidate.name.toLowerCase()));
  if (exact !== undefined) return exact;
  const wanted = new Set(names.flatMap(name => [name.toLowerCase(), ...(ATTR_ALIASES[name.toLowerCase()] ?? [])]));
  return tag.attrs.find(candidate => wanted.has(canonicalAttr(candidate.name)));
}

/** The written value of an attribute. A bound attribute holds code, not text, so it gives none. */
function attrText(tag: Tag, ...names: readonly string[]): string {
  const found = attr(tag, ...names);
  return found === undefined || isBound(found.name) ? '' : (found.value ?? '');
}

/** The class names on an element. For a class worked out in code, every quoted name in that code. */
function classesOf(tag: Tag): string[] {
  const found = attr(tag, 'class', 'className', ':class');
  if (found === undefined || found.value === null) return [];
  const text = found.kind === 'code' ? (found.value.match(/(['"`])(?:(?!\1).)*\1/g) ?? []).map(part => part.slice(1, -1)).join(' ') : found.value;
  return [...new Set(text.split(/\s+/).filter(name => name !== ''))];
}

const UNITLESS = new Set(['font-weight', 'opacity', 'line-height', 'z-index', 'flex']);

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
}

function inlineStyle(tag: Tag): Record<string, string> {
  const found = attr(tag, 'style');
  const style: Record<string, string> = {};
  if (found === undefined || found.value === null) return style;
  if (found.kind === 'code') {
    const pair = /([A-Za-z]+)\s*:\s*(?:'([^']*)'|"([^"]*)"|(-?[\d.]+))/g;
    for (let match = pair.exec(found.value); match !== null; match = pair.exec(found.value)) {
      const name = kebab(match[1] ?? '');
      const number = match[4];
      style[name] = number !== undefined ? (UNITLESS.has(name) || number === '0' ? number : `${number}px`) : (match[2] ?? match[3] ?? '');
    }
  } else {
    for (const part of found.value.split(';')) {
      const colon = part.indexOf(':');
      if (colon > 0) style[part.slice(0, colon).trim().toLowerCase()] = part.slice(colon + 1).trim();
    }
  }
  return style;
}

/** Reads the few utility classes that decide how a button looks, such as `bg-[#2563eb]` or `rounded-full`. */
function utilityStyle(classes: readonly string[]): Record<string, string> {
  const style: Record<string, string> = {};
  for (const name of classes) {
    const background = /^bg-\[([^\]]+)\]$/.exec(name);
    const text = /^text-\[([^\]]+)\]$/.exec(name);
    const space = /^p([xy])-(\d+)$/.exec(name);
    if (background !== null) style['background'] = background[1] ?? '';
    else if (text !== null && parseColour(text[1] ?? '') !== null) style['color'] = text[1] ?? '';
    else if (name === 'text-white') style['color'] = '#ffffff';
    else if (name === 'rounded-full') style['border-radius'] = '999px';
    else if (name === 'rounded') style['border-radius'] = '4px';
    else if (name === 'text-sm') style['font-size'] = '14px';
    else if (name === 'font-semibold') style['font-weight'] = '600';
    else if (name === 'font-bold') style['font-weight'] = '700';
    else if (space !== null) {
      const size = `${Number(space[2]) * 4}px`;
      const [vertical = '0', horizontal = '0'] = (style['padding'] ?? '0 0').split(' ');
      style['padding'] = space[1] === 'x' ? `${vertical} ${size}` : `${size} ${horizontal}`;
    }
  }
  return style;
}

interface CssRule {
  readonly className: string;
  readonly declarations: Readonly<Record<string, string>>;
}

/** Reads the simple rules of a stylesheet: those whose selector is one class name. */
function classRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  for (let match = rule.exec(css); match !== null; match = rule.exec(css)) {
    const declarations: Record<string, string> = {};
    for (const part of (match[2] ?? '').split(';')) {
      const colon = part.indexOf(':');
      if (colon > 0) declarations[part.slice(0, colon).trim().toLowerCase()] = part.slice(colon + 1).trim();
    }
    for (const selector of (match[1] ?? '').split(',')) {
      const single = /^\.([\w-]+)$/.exec(selector.trim());
      if (single !== null) rules.push({ className: single[1] ?? '', declarations });
    }
  }
  return rules;
}

interface PendingButton {
  readonly file: string;
  readonly line: number;
  readonly how: string;
  label: string;
  readonly fallbackLabel: string;
  readonly classes: readonly string[];
  readonly inline: Readonly<Record<string, string>>;
}

interface OpenElement {
  readonly name: string;
  readonly button: PendingButton | null;
}

interface CallPattern {
  readonly pattern: RegExp;
  readonly tool: string;
}

const CALL_PATTERNS: readonly CallPattern[] = [
  { pattern: /(?<![\w$.])(?:(?:window|globalThis|self)\.)?fetch\s*\(/g, tool: 'fetch' },
  { pattern: /(?<![\w$.])axios\s*(?:\.\s*(?:get|post|put|patch|delete|head|request)\s*)?[(<]/g, tool: 'axios' },
  { pattern: /\bnew\s+XMLHttpRequest\b/g, tool: 'XMLHttpRequest' },
  { pattern: /\$\.(?:ajax|get|post|getJSON)\s*\(/g, tool: 'jQuery' },
  { pattern: /(?<![\w$.])(?:ky|superagent)\s*\.\s*(?:get|post|put|patch|delete)\s*\(/g, tool: 'a request library' },
  { pattern: /\bnavigator\.sendBeacon\s*\(/g, tool: 'sendBeacon' },
];

/**
 * The source of one call: from its name to its closing bracket.
 * A call with no bracket of its own, such as `new XMLHttpRequest`, gets the next few lines instead.
 */
function callText(source: string, start: number, matchedLength: number): string {
  const open = start + matchedLength - 1;
  if (source.charAt(open) !== '(') return source.slice(start, start + 320);
  let depth = 0;
  for (let i = open; i < source.length && i < open + 1200; i++) {
    const char = source.charAt(i);
    if (char === '(') depth += 1;
    else if (char === ')') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  return source.slice(start, start + 320);
}

/** Works out the method and address of a hand-written call from its source. */
function describeCall(matched: string, after: string): { readonly method: string; readonly address: string | null } {
  const address = /(['"`])((?:https?:\/\/|\/)[^'"`\s]*)\1?/.exec(after);
  const viaName = /\.\s*(get|post|put|patch|delete|head)\b/i.exec(matched);
  const viaOption = /\bmethod\s*:\s*['"`](\w+)['"`]/i.exec(after) ?? /\.open\(\s*['"`](\w+)['"`]/i.exec(after) ?? /\btype\s*:\s*['"`](\w+)['"`]/i.exec(after);
  const method = (viaName?.[1] ?? viaOption?.[1] ?? 'GET').toUpperCase();
  return { method, address: address === null ? null : (address[2] ?? null) };
}


/** Attributes that say nothing a person sees or a keyboard uses, so an element with only these has no look and no label. */
const BARE_ATTRIBUTE = /^(?:ref|id|key|data-[\w-]+|on[-:@(\[]?click.*|@click.*|\(click\).*|v-on:click.*)$/i;

/**
 * An empty element with a click handler and nothing else a person could see or reach: no class, style, role, label,
 * tab stop or content. It is a container that catches clicks bubbling up from what is drawn inside it, not a control.
 */
function isBareCatcher(tag: Tag): boolean {
  return tag.selfClosing && tag.attrs.every(candidate => BARE_ATTRIBUTE.test(candidate.name));
}

/** Says whether a file sits inside one of the folders. */
function inFolders(path: string, folders: readonly string[]): boolean {
  const full = resolve(path);
  return folders.some(folder => full.startsWith(resolve(folder) + sep));
}

/** Runs the scan and keeps the detail the health report needs. */
export function scanInDetail(folder: string, sharedList: readonly SharedEntry[], options: ScanOptions = {}): ScanDetail {
  const config: ResolvedConfig =
    options.config === undefined
      ? inregisterDefaults(sharedList, options)
      : sharedList.length === 0
        ? options.config
        : { ...options.config, shared: { ...options.config.shared, list: [...options.config.shared.list, ...sharedList] } };
  sharedList = sharedEntries(config);
  const say = adviceFor(config.messages);
  const sources = sharedSources(config, sharedList);
  const roleOf = (role: Role): SharedEntry | undefined => resolveRole(role, config, sharedList);
  const useRole = (role: Role): string => {
    const entry = roleOf(role);
    return entry === undefined ? say.noMatch : say.use(entry);
  };
  const wordAttributes = new Set(config.words.attributes.map(name => name.toLowerCase()));
  const rendererTags = new Set(config.shared.rendererTags);
  const rendererCall = config.shared.rendererCalls.length === 0 ? null : new RegExp(`\\b(?:${config.shared.rendererCalls.map(escapeRegExp).join('|')})\\s*\\(`, 'g');
  const translatedCall = config.words.translatedCalls.length === 0 ? null : new RegExp(`(?<![\\w$.])(?:${config.words.translatedCalls.map(escapeRegExp).join('|')})\\s*\\(`, 'g');
  const elementPrefix = config.shared.customElementPrefix?.toLowerCase() ?? null;
  const tagPrefixes = config.shared.tagPrefixes.map(prefix => new RegExp(`^${escapeRegExp(prefix)}[A-Z]`));
  const findings: Finding[] = [];
  const pendingButtons: PendingButton[] = [];
  const allColours: ColourHit[] = [];
  const units: Unit[] = [];
  const rules: CssRule[] = [];
  const host = hostMatcher(config.overrides);
  const allowedOverrides: AllowedOverride[] = [];
  let sharedUses = 0;
  let filesRead = 0;

  const names = new Set(sharedList.map(entry => entry.name));
  const composites = sharedList.filter(entry => entry.level !== 'atom' && entry.level !== 'page');
  // A block (record 0066) ranks with the old names of a company's own list, highest.
  const levelRank = ['molecule', 'organism', 'template', 'block'];

  /** Picks the composite whose name best matches some words, such as a component's name. */
  const bestComposite = (context: readonly string[], among: readonly SharedEntry[] = composites): SharedEntry | undefined => {
    let best: { entry: SharedEntry; score: number } | undefined;
    for (const entry of among) {
      const nameWords = wordsOf(entry.name);
      if (nameWords.length === 0) continue;
      const matched = nameWords.filter(word => context.some(other => sameStem(word, other))).length;
      const score = matched / nameWords.length;
      if (score < (config.compositeMatch === 'all' ? 1 : 0.5)) continue;
      const better =
        best === undefined ||
        score > best.score ||
        (score === best.score && (levelRank.indexOf(entry.level) > levelRank.indexOf(best.entry.level) || (entry.holds ?? []).includes(best.entry.name)));
      if (better) best = { entry, score };
    }
    return best?.entry;
  };

  const settings: { name: string; rgba: Rgba }[] = [];
  const tokenFiles = readTokenFiles(config.tokens.css);
  const tokenPaths = new Set(tokenFiles.files.map(path => resolve(path)));
  for (const [name, value] of Object.entries({ ...config.tokens.settings, ...tokenFiles.settings })) {
    // A print value (0032) is only for paper, so a colour typed in for the screen is never pointed at one.
    const rgba = name.startsWith('--palette-') || name.startsWith('--print-') ? null : parseColour(value);
    if (rgba !== null) settings.push({ name, rgba });
  }
  // When two settings are equally near, the first wins. A colour setting is offered first; then one the brand files set
  // themselves before one that only holds a default; and a setting for a state (under a pointer, pressed) last, so a colour
  // at rest is matched to a setting at rest.
  const defaults = new Set(config.tokens.defaults);
  const state = (name: string): number => Number(/-(hover|press|pressed|active)(-|$)/.test(name));
  settings.sort(
    (a, b) =>
      Number(b.name.startsWith('--color-')) - Number(a.name.startsWith('--color-')) ||
      Number(defaults.has(a.name)) - Number(defaults.has(b.name)) ||
      state(a.name) - state(b.name),
  );
  const colourAdvice = (colour: Rgba): string => {
    let nearest: { name: string; distance: number } | undefined;
    for (const setting of settings) {
      const distance = colourDistance(colour, setting.rgba);
      if (nearest === undefined || distance < nearest.distance) nearest = { name: setting.name, distance };
    }
    return nearest !== undefined && nearest.distance <= config.tokens.maxDistance
      ? say.nearestColour(nearest.name)
      : say.anyColour;
  };

  // Read every file first, so a call written by hand can be matched to an endpoint in a file read after it.
  const files: { path: string; original: string; apiLayer: boolean }[] = [];
  const calls: KnownCall[] = [...config.contract.calls];
  const apiTools = new Set<string>(requiresLaravel(folder) ? ['Laravel'] : []);
  const listed = listFiles(folder, config.include, config.exclude);
  const readByEcosystem = new Map<string, number>();
  const lowConfidence: CoverageNote[] = [];
  const skipped: CoverageNote[] = listed.unreadable.map(path => ({
    file: relative(folder, path).split(sep).join('/'),
    ecosystem: unreadableOfFile(path)?.label ?? 'Unknown',
    reason: `The scanner has no reader for ${unreadableOfFile(path)?.label ?? 'this'} files, so nothing in this file was checked.`,
  }));
  for (const path of listed.files) {
    const original = readFileSync(path, 'utf8');
    const head = original.slice(0, 200);
    if (config.skipMarks.some(mark => head.includes(mark))) {
      skipped.push({ file: relative(folder, path).split(sep).join('/'), ecosystem: ecosystemOfFile(path)?.label ?? 'Stylesheet', reason: 'The file says it is generated, so it was left out.' });
      continue;
    }
    const ext = extname(path).toLowerCase();
    const found = ecosystemOfFile(path);
    const apiLayer = config.contract.markers.length > 0 && ext !== '.css' && isApiLayer(blankComments(original, found !== null && found.scriptFile !== true ? 'html' : 'script'), config.contract.markers);
    if (apiLayer) calls.push(...readRtkEndpoints(original));
    if (ext !== '.css' && ext !== '.scss') for (const tool of apiToolsIn(path, original)) apiTools.add(tool);
    files.push({ path, original, apiLayer });
  }

  for (const { path, original, apiLayer } of files) {
    filesRead += 1;
    const file = relative(folder, path).split(sep).join('/');
    const extension = extname(path).toLowerCase();
    const isCss = extension === '.css' || extension === '.scss';
    const reader = isCss ? null : ecosystemOfFile(path);
    const isTemplate = reader !== null && reader.scriptFile !== true;
    // Sass has line comments, which read like script comments.
    const source = blankComments(original, extension === '.scss' ? 'script' : isCss ? 'css' : isTemplate ? 'html' : 'script');
    const lineAt = lineFinder(source);
    const add = (kind: FindingKind, offset: number, what: string, instead: string): void => {
      findings.push({ kind, file, line: lineAt(offset), what, instead });
    };

    // A token file is where colours are meant to be typed in.
    const colourSkipped = tokenPaths.has(resolve(path)) || inFolders(path, config.tokens.skip);
    const colours = colourSkipped ? [] : findColours(source, isCss);
    allColours.push(...colours);
    for (const hit of colours) add('typed-in-colour', hit.offset, `A colour typed in: ${hit.raw}.`, colourAdvice(hit.rgba));

    // A token file is where brand settings are meant to be set, so host rules are not looked for there.
    const hostHere = host !== null && !colourSkipped && !host.skips(file);
    /** Reports one place where host code reaches into a shared piece or a brand setting, or counts it as kept on purpose. */
    const override = (offset: number, selectors: readonly string[], names: readonly string[], via: string, block: string | null, target: string | null, outer: readonly string[] = []): void => {
      if (host === null) return;
      const kept = host.allowedBy(file, selectors, names);
      if (kept !== undefined) {
        allowedOverrides.push({ file, line: lineAt(offset), selector: selectors[0] ?? names[0] ?? '', reason: kept.reason });
        return;
      }
      const shown = names.length > 4 ? [...names.slice(0, 4), `${names.length - 4} more`] : names;
      if (target === null) {
        const name = names[0] ?? '';
        add('overrides', offset, say.overrideSetting(via, name), say.overrideBrand(name));
        return;
      }
      const pieces = block === null ? {} : (config.overrides.pieces[block] ?? {});
      const parts: string[] = [];
      const other: string[] = [];
      for (const name of names) {
        const setting = config.overrides.useSettings[name];
        const steps = setting === undefined ? undefined : pieces[setting];
        // A piece drawn by the piece it sits in cannot be reached by the page, so the setting of the holder that sets it is named.
        const holder =
          block === null || setting === undefined
            ? undefined
            : outer
                .map(piece => ({ piece, own: config.overrides.parts[piece]?.[block]?.[setting] }))
                .find(item => item.own !== undefined && config.overrides.pieces[item.piece]?.[item.own] !== undefined);
        const lock = holder?.own === undefined ? undefined : config.overrides.locked[holder.piece]?.[holder.own];
        if (block !== null && holder?.own !== undefined && lock !== undefined) {
          parts.push(say.overrideLocked(block, holder.piece, holder.own, lock));
          if (host.isSetting(name)) parts.push(say.overrideBrandToo(name));
        } else if (block !== null && holder?.own !== undefined) {
          parts.push(say.overridePart(name, block, holder.piece, holder.own, config.overrides.pieces[holder.piece]?.[holder.own] ?? []));
          if (host.isSetting(name)) parts.push(say.overrideBrandToo(name));
        } else if (block !== null && setting !== undefined && steps !== undefined) {
          parts.push(say.overrideUse(name, block, setting, steps));
          if (host.isSetting(name)) parts.push(say.overrideBrandToo(name));
        } else if (host.isSetting(name)) parts.push(say.overrideBrand(name));
        else other.push(name);
      }
      if (other.length > 0) parts.push(say.overrideOther(other));
      add('overrides', offset, say.overrideBlock(via, target, block, shown), [...new Set(parts)].join(' '));
    };
    const hostRule = (rule: HostRule, via: string): void => {
      if (host === null) return;
      const target = host.targetOf(rule.selectors);
      if (target !== null) {
        override(rule.offset, rule.selectors, [...new Set(rule.declarations.map(item => item.name))], via, target.block, target.selector, target.outer);
      } else {
        for (const item of rule.declarations) if (host.isSetting(item.name)) override(item.offset, rule.selectors, [item.name], via, null, null);
      }
    };
    if (hostHere) {
      if (isCss) for (const rule of parseHostRules(source)) hostRule(rule, 'Host CSS');
      else if (isTemplate) for (const part of styleElements(source)) for (const rule of parseHostRules(part.css, part.offset)) hostRule(rule, 'Host CSS');
      else for (const part of templateStyles(source)) for (const rule of parseHostRules(part.css, part.offset, ['&'])) hostRule(rule, 'Host CSS');
    }

    if (isCss) {
      rules.push(...classRules(source));
      continue;
    }

    const fileUnits = unitsOf(file, translatedCall === null ? source : withoutTranslatedCalls(source, translatedCall));
    if (!apiLayer && !config.scaffolds.includes(basename(path)) && !inFolders(path, config.copies.skip)) units.push(...fileUnits);
    const componentAt = (line: number): string => {
      let name = '';
      for (const unit of fileUnits) if (unit.name !== null && unit.line <= line) name = unit.name;
      return name;
    };

    for (const { pattern, tool } of apiLayer ? [] : CALL_PATTERNS) {
      pattern.lastIndex = 0;
      for (let match = pattern.exec(source); match !== null; match = pattern.exec(source)) {
        const { method, address } = describeCall(match[0], callText(source, match.index, match[0].length));
        if (isAllowedCall(address, config.contract.allowCalls)) continue;
        const known = matchCall(calls, method, address);
        add(
          'hand-written-call',
          match.index,
          `A backend call written by hand with ${tool}${address === null ? '' : `: ${method} ${shorten(redactAddress(address), 70)}`}.`,
          known !== undefined
            ? say.knownCall(known)
            : say.unknownCall,
        );
      }
    }

    if (rendererCall !== null) {
      rendererCall.lastIndex = 0;
      while (rendererCall.exec(source) !== null) sharedUses += 1;
    }

    // Overlays, keys, local state and formatting done by hand. One finding of each kind for each line.
    if (!apiLayer) {
      const done = new Set<string>();
      for (const made of findHandMade(source).sort((a, b) => a.offset - b.offset)) {
        const mark = `${made.kind}:${lineAt(made.offset)}`;
        if (done.has(mark)) continue;
        done.add(mark);
        const instead =
          made.kind === 'hand-rolled-overlay'
            ? say.overlay
            : made.kind === 'hand-rolled-behaviour'
              ? say.behaviour(made.job)
              : made.kind === 'local-ui-state'
                ? say.localState
                : say.format(made.use);
        add(made.kind, made.offset, made.what, instead);
      }
    }

    if (reader === null) continue;

    /** Reads one stretch of markup, and says how many tags it found and how many it could not read. */
    const readPass = (markupText: string, jsx: boolean, strict: boolean): { tags: number; unreadable: number } => {
    let tagCount = 0;
    let unreadableCount = 0;
    const imports = sources.length === 0 || !jsx ? new Map<string, { specifier: string; imported: string }>() : readImports(source);
    const labelledIds = new Set<string>();
    const labelFor = /\b(?:htmlFor|for)\s*=\s*(?:["']([^"']+)["']|\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\})/g;
    for (let match = labelFor.exec(markupText); match !== null; match = labelFor.exec(markupText)) {
      labelledIds.add(match[1] ?? labelKey(`{${match[2] ?? ''}}`));
    }

    const stack: OpenElement[] = [];
    const handRolled = (tag: Tag, what: string, instead: string): void => add('hand-rolled-control', tag.start, what, instead);
    const gap = (tag: Tag, what: string, instead: string): void => add('accessibility-gap', tag.start, what, instead);

    /** Styles written on one element: an inline style, and utility classes that set a brand setting or reach a shared piece. */
    const inspectHost = (tag: Tag): void => {
      if (host === null) return;
      const own = host.blockOfTag(tag.name);
      const style = attr(tag, 'style', ':style');
      if (style !== undefined && style.value !== null) {
        const names = styleProperties(style.value, style.kind === 'code');
        if (own !== null && names.length > 0) override(tag.start, [tag.name], names, 'An inline style', own, tag.name);
        else for (const name of names) if (host.isSetting(name)) override(tag.start, [tag.name], [name], 'An inline style', null, null);
      }
      for (const token of classesOf(tag)) {
        for (const hit of host.classHits(token)) {
          if (hit.kind === 'setting') override(tag.start, [token], [hit.name], 'A utility class', null, null);
          else override(tag.start, [token], [token], 'A utility class', hit.block, hit.selector);
        }
      }
    };

    const element = (tag: Tag): PendingButton | null => {
      if (hostHere) inspectHost(tag);
      const name = tag.name;
      const lower = name.toLowerCase();
      // Words in an attribute, and a colour picked with a palette class, are on screen whatever the element is.
      for (const candidate of tag.attrs) {
        if (!wordAttributes.has(candidate.name.toLowerCase()) || candidate.kind !== 'text' || candidate.value === null) continue;
        const said = decodeEntities(candidate.value);
        if (looksLikeWords(said) || looksLikeName(said)) {
          add('typed-in-words', tag.start, `Words typed into the screen: "${shorten(said)}".`, say.words);
        }
      }
      if (!colourSkipped) {
        for (const className of classesOf(tag)) {
          if (PALETTE_CLASS.test(className)) add('typed-in-colour', tag.start, `A colour chosen with a Tailwind class: ${className}.`, say.anyColour);
        }
      }

      if ((elementPrefix !== null && lower.startsWith(elementPrefix)) || rendererTags.has(name)) {
        if (rendererTags.has(name) || rendererTags.has(lower) || config.shared.anyCustomElement || (elementPrefix !== null && names.has(lower.slice(elementPrefix.length)))) sharedUses += 1;
        return null;
      }
      const prefix = tagPrefixes.findIndex(pattern => pattern.test(name));
      if (prefix !== -1) {
        if (names.has(wordsOf(name.slice(config.shared.tagPrefixes[prefix]?.length ?? 0)).join('-'))) sharedUses += 1;
        return null;
      }
      // Any other component is the app's own. What it draws is counted where it is written.
      if (jsx && name !== '' && (name !== lower || name.includes('.'))) {
        const from = imports.get(name.split('.')[0] ?? '');
        if (from !== undefined && isSharedSource(from.specifier, sources)) sharedUses += 1;
        return null;
      }
      if (name === '' || (jsx && name !== lower) || name.includes('.')) return null;
      // Wrappers such as <ng-container> and <template> only group things, and are never a control.
      if (isWrapperTag(name)) return null;

      const classes = classesOf(tag);
      const hasClick = hasEvent(tag, 'click');
      const role = attrText(tag, 'role');
      const type = attrText(tag, 'type').toLowerCase();
      const hasKeys = hasEvent(tag, 'key');
      const focusable = attr(tag, 'tabindex') !== undefined;
      const fallbackLabel = attrText(tag, 'aria-label') || attrText(tag, 'value') || attrText(tag, 'title');
      const context = (): string[] => [...classes.flatMap(wordsOf), ...wordsOf(componentAt(lineAt(tag.start))), ...wordsOf(file.split('/').pop() ?? '')];

      const button = (how: string): PendingButton => {
        handRolled(tag, `A button built by hand: ${how}.`, useRole('button'));
        const pending: PendingButton = { file, line: lineAt(tag.start), how, label: '', fallbackLabel, classes, inline: inlineStyle(tag) };
        pendingButtons.push(pending);
        return pending;
      };

      let made: PendingButton | null = null;
      const isField = lower === 'select' || lower === 'textarea' || (lower === 'input' && type !== 'hidden' && !BUTTON_INPUT_TYPES.has(type));
      // A hidden input is never seen or read aloud, so it needs no label.
      const unseen = attr(tag, 'hidden') !== undefined || attrText(tag, 'aria-hidden') === 'true';

      if (lower === 'button') {
        made = button('<button>');
      } else if (lower === 'input' && BUTTON_INPUT_TYPES.has(type)) {
        made = button(`<input type="${type}">`);
      } else if (lower === 'input' && type !== 'hidden') {
        if (NO_BLOCK_INPUT_TYPES.has(type)) handRolled(tag, `An input of type ${type} built by hand.`, INPUT_TYPE_ROLES[type] === undefined ? say.noMatch : useRole(INPUT_TYPE_ROLES[type]));
        else handRolled(tag, 'A text input built by hand.', useRole('text-field'));
      } else if (lower === 'select' || lower === 'textarea') {
        handRolled(tag, `A <${lower}> built by hand.`, useRole(lower === 'select' ? 'select' : 'text-area'));
      } else if (lower === 'a') {
        const styledAsButton = classes.some(className => /btn|button|cta/i.test(className));
        if (role === 'button') made = button('<a role="button">');
        else if (hasClick) made = button('<a> with a click handler');
        else if (styledAsButton) made = button('<a> styled as a button');
      } else if (role === 'button' && !INTERACTIVE.has(lower)) {
        made = button(`<${lower} role="button">`);
      } else if (hasClick && !INTERACTIVE.has(lower) && !isBareCatcher(tag)) {
        made = button(`<${lower}> with a click handler`);
      } else if (/^h[1-6]$/.test(lower)) {
        handRolled(tag, `A heading built by hand: <${lower}>.`, useRole('heading'));
      } else if (['div', 'section', 'article', 'li'].includes(lower) && markupClasses(classes).some(className => /(?:^|[-_])card(?:--[\w-]+)?$/i.test(className))) {
        const composite = bestComposite(markupClasses(classes).flatMap(wordsOf).filter(word => word !== 'card'), composites.filter(entry => wordsOf(entry.name).includes('card')));
        const card = composite ?? roleOf('card');
        if (card !== undefined) handRolled(tag, `A card built by hand: class "${classes.join(' ')}".`, say.use(card));
      } else if (lower === 'form' || lower === 'table') {
        const wanted = lower === 'form' ? ['form'] : ['table', 'list'];
        const candidates = composites.filter(entry => wordsOf(entry.name).some(word => wanted.includes(word)));
        const composite = bestComposite(context(), candidates) ?? (config.compositeMatch === 'half' ? candidates[0] : undefined);
        if (composite !== undefined) handRolled(tag, `A ${lower} built by hand.`, say.useComposite(composite));
      }

      if (isField && !unseen) {
        const idAttr = attr(tag, 'id');
        const id = idAttr === undefined || idAttr.value === null ? '' : idAttr.kind === 'code' || isBound(idAttr.name) ? labelKey(`{${idAttr.value}}`) : idAttr.value;
        const labelled =
          attr(tag, 'aria-label', 'aria-labelledby') !== undefined ||
          (id !== '' && labelledIds.has(id)) ||
          stack.some(open => open.name === 'label');
        if (!labelled) {
          const field = roleOf('text-field');
          gap(
            tag,
            `A <${lower}> with no label. A screen reader cannot say what it is for.`,
            lower === 'input' && field !== undefined ? say.labelledField(field) : say.tieLabel,
          );
        }
      }
      if (lower === 'img' && attr(tag, 'alt') === undefined) {
        gap(tag, 'An image with no description.', 'Add a short description in alt, or an empty alt if it is only decoration.');
      }
      if (lower === 'a' && hasClick && attr(tag, 'href') === undefined) {
        gap(tag, 'A link with a click handler and no address. A keyboard cannot reach it.', useRole('button'));
      } else if ((hasClick || role === 'button') && !INTERACTIVE.has(lower) && !(focusable && hasKeys) && !(role !== 'button' && isBareCatcher(tag))) {
        const button = roleOf('button');
        gap(tag, `A click handler on a <${lower}>. It cannot be reached or pressed with a keyboard.`, button === undefined ? say.realButton : say.keyboardButton(button));
      }
      return made;
    };

    walkMarkup(markupText, jsx, {
      ...(strict ? { unreadable: () => { unreadableCount += 1; } } : {}),
      tag: tag => {
        tagCount += 1;
        if (tag.closing) {
          for (let i = stack.length - 1; i >= 0; i--) {
            if (stack[i]?.name === tag.name) {
              stack.length = i;
              break;
            }
          }
          return;
        }
        const button = element(tag);
        if (!tag.selfClosing && !VOID_ELEMENTS.has(tag.name.toLowerCase())) stack.push({ name: tag.name, button });
      },
      text: (raw, offset) => {
        if (stack.length === 0) return;
        if (jsx && /\n(?:export|function|const|let|import|interface|type|class)\s/.test(raw)) {
          // A new top-level statement means the markup ended and an opening tag was misread.
          stack.length = 0;
          return;
        }
        const read = readText(raw, offset, jsx, translatedCall);
        const seen: string[] = [];
        if (read.plain !== '' && (looksLikeWords(read.plain) || (jsx && looksLikeName(read.plain)))) {
          seen.push(read.plain);
          add('typed-in-words', read.plainOffset, `Words typed into the screen: "${shorten(read.plain)}".`, say.words);
        }
        for (const literal of read.literals) {
          seen.push(literal.text);
          add('typed-in-words', literal.offset, `Words typed into the screen: "${shorten(literal.text)}".`, say.words);
        }
        // A button's label is text written straight inside it, or inside small inline wrappers.
        let owner: PendingButton | null = null;
        for (let i = stack.length - 1; i >= 0; i--) {
          const open = stack[i];
          if (open === undefined) break;
          if (open.button !== null) {
            owner = open.button;
            break;
          }
          if (!INLINE_WRAPPERS.has(open.name)) break;
        }
        if (owner !== null && owner.label === '') {
          // In `{picked ? 'Selected' : 'Choose plan'}` the last text is the one shown at rest.
          const resting = read.plain !== '' ? read.plain : (read.literals[read.literals.length - 1]?.text ?? '');
          if (resting !== '') owner.label = shorten(resting, 40);
        }
      },
    });
    return { tags: tagCount, unreadable: unreadableCount };
    };

    // Which ecosystem a file is, and how its markup is read.
    let ecosystem: Ecosystem = reader;
    if (reader.id === 'html') {
      const sniffed = SNIFFS.find(row => row.test.test(source));
      if (sniffed !== undefined) ecosystem = ecosystemById(sniffed.ecosystem) ?? reader;
    }
    let tags = 0;
    let unreadable = 0;
    let unterminated = 0;
    let looksLikeMarkup = false;
    if (reader.mode === 'embedded' || reader.id === 'javascript') {
      const embedded = findEmbedded(source);
      if (reader.id === 'javascript') {
        const pass = readPass(withoutTemplates(source, embedded), true, false);
        tags += pass.tags;
      }
      if (embedded.length > 0) {
        const masked = templatesOnly(source, embedded);
        const pass = readPass(masked.text, false, true);
        tags += pass.tags;
        unreadable += pass.unreadable;
        unterminated += masked.unterminated;
        looksLikeMarkup = true;
        ecosystem = ecosystemById(embedded[0]?.ecosystem ?? '') ?? ecosystem;
      }
    } else {
      const jsx = reader.mode === 'jsx';
      const masked = maskHoles(reader.frontmatter === true ? blankFrontmatter(source) : source, ecosystem.holes);
      const pass = readPass(masked.text, jsx, reader.scriptFile !== true);
      tags += pass.tags;
      unreadable += pass.unreadable;
      unterminated += masked.unterminated;
      looksLikeMarkup = reader.scriptFile !== true && /<[A-Za-z]/.test(masked.text);
    }
    readByEcosystem.set(ecosystem.label, (readByEcosystem.get(ecosystem.label) ?? 0) + 1);
    const doubts: string[] = [];
    if (unreadable > 0) doubts.push(`${unreadable} ${unreadable === 1 ? 'tag' : 'tags'} could not be read`);
    if (unterminated > 0) doubts.push(`${unterminated} ${unterminated === 1 ? 'piece of template syntax is' : 'pieces of template syntax are'} never closed`);
    if (looksLikeMarkup && tags === 0) doubts.push('it has markup but no tag could be read');
    if (doubts.length > 0) lowConfidence.push({ file, ecosystem: ecosystem.label, reason: `Read with low confidence: ${doubts.join(', and ')}.` });
  }

  const copies = findCopies(units, config.copies.sameFolderOnly ? { ...config.copies, folderOf: file => folderOf(file, config.groupBy) } : config.copies);
  for (const pair of copies) {
    const describe = (side: { file: string; name: string | null }): string => (side.name === null ? side.file : `${side.name} in ${side.file}`);
    const composite = bestComposite([...wordsOf(pair.a.name ?? pair.a.file.split('/').pop() ?? ''), ...wordsOf(pair.b.name ?? pair.b.file.split('/').pop() ?? '')]);
    findings.push({
      kind: 'likely-copy',
      file: pair.b.file,
      line: pair.b.line,
      what: `${describe(pair.b)} is ${Math.round(pair.alike * 100)}% the same as ${describe(pair.a)}.`,
      instead:
        composite !== undefined
          ? say.copyComposite(composite)
          : say.copyKeepOne,
    });
  }

  const buttons: ButtonSeen[] = pendingButtons.map(pending => {
    const style: Record<string, string> = {};
    for (const rule of rules) if (pending.classes.includes(rule.className)) Object.assign(style, rule.declarations);
    Object.assign(style, utilityStyle(pending.classes), pending.inline);
    return {
      file: pending.file,
      line: pending.line,
      how: pending.how,
      label: pending.label !== '' ? pending.label : pending.fallbackLabel,
      classes: pending.classes,
      style,
    };
  });

  const kindOrder = new Map(FINDING_KINDS.map((kind, index) => [kind, index]));
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || (kindOrder.get(a.kind) ?? 0) - (kindOrder.get(b.kind) ?? 0));

  const counts: Record<FindingKind, number> = {
    'hand-rolled-control': 0,
    'typed-in-colour': 0,
    'typed-in-words': 0,
    'hand-written-call': 0,
    'likely-copy': 0,
    'accessibility-gap': 0,
    overrides: 0,
    'hand-rolled-overlay': 0,
    'hand-rolled-behaviour': 0,
    'local-ui-state': 0,
    'hand-formatted-value': 0,
  };
  for (const finding of findings) counts[finding.kind] += 1;

  const colourGroups = groupColours(allColours);
  const builtByHand = counts['hand-rolled-control'];
  const onScreen = sharedUses + builtByHand;

  return {
    folder,
    filesRead,
    coverage: {
      read: [...readByEcosystem.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([ecosystem, files]) => ({ ecosystem, files })),
      lowConfidence,
      skipped,
    },
    findings,
    counts,
    // With nothing on screen, nothing has drifted.
    fromSharedList: onScreen === 0 ? 1 : sharedUses / onScreen,
    colours: {
      distinct: colourGroups.reduce((sum, group) => sum + group.members.length, 0),
      nearIdenticalGroups: colourGroups.filter(group => group.members.length > 1).length,
    },
    ...(allowedOverrides.length > 0 ? { allowedOverrides } : {}),
    ...(apiTools.size > 0 ? { apiTools: inOrder(apiTools) } : {}),
    sharedUses,
    builtByHand,
    buttons,
    colourGroups,
    copies,
  };
}

/**
 * Scans a folder of ordinary app code for drift from the shared list.
 * `sharedList` is the list of shared components to measure against.
 */
export function scan(folder: string, sharedList: readonly SharedEntry[], options: ScanOptions = {}): ScanResult {
  const detail = scanInDetail(folder, sharedList, options);
  return {
    folder: detail.folder,
    filesRead: detail.filesRead,
    coverage: detail.coverage,
    findings: detail.findings,
    counts: detail.counts,
    fromSharedList: detail.fromSharedList,
    colours: detail.colours,
    ...(detail.allowedOverrides === undefined ? {} : { allowedOverrides: detail.allowedOverrides }),
    ...(detail.apiTools === undefined ? {} : { apiTools: detail.apiTools }),
  };
}
