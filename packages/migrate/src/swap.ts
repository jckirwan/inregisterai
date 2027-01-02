/**
 * The swap as a codemod: a use of a library component whose every prop maps becomes the recipe's atom.
 * The mapping is data, the `swap` rule of a match in `recipe.json`. A use with a prop the rule does not name is left alone, with the reason.
 * Classes (`className`, `cn()`) and `sx` are never mapped: they stay as findings for the scan. Only names and the site's own words are
 * written, and a string from the source is written with JSON.stringify.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { around } from './around.ts';
import type { Around } from './around.ts';
import { readTokens } from './brand.ts';
import { readTag } from './codemods.ts';
import type { Attr, Edit } from './codemods.ts';
import type { FileChange, FixResult } from './fix.ts';
import { isGiven, isUsual, libraryUsesIn, matchesFor, matchUses, partsOf, samePlace, standsFor } from './libraries.ts';
import { losesItsLook } from './kept.ts';
import { readMuiThemes } from './mui-theme.ts';
import type { LibraryUse, RecipeMatch, SwapAttribute, SwapRule } from './libraries.ts';
import { givesAway, notCode } from './not-code.ts';
import { filesUnder, isSource } from './project.ts';
import { callsServerDrawing, serverFramework } from './server-drawn.ts';

/** A use that was left alone, and why. */
export interface SwapLeft {
  readonly file: string;
  readonly line: number;
  readonly name: string;
  readonly reason: string;
  /** What the recipes call the library. Left out for shadcn/ui and MUI. */
  readonly library?: string;
}

const CLASSES = new Set(['className', 'class', 'sx', 'style']);
const PLAIN_NAME = /^[A-Za-z_$][\w$]*$/;
/** A name as an element may be written: plain, or a member, such as `Tabs.List`. */
const ELEMENT = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/;

/** The text of a quoted literal, or undefined when the value is anything else. */
const literal = (value: string | undefined): string | undefined => {
  const m = value === undefined ? undefined : /^(["'])([^"'\\\n]*)\1$/.exec(value) ?? /^\{\s*(["'])([^"'\\\n]*)\1\s*\}$/.exec(value);
  return m?.[2];
};

/** Where the `{`-expression that starts at `at` ends, or -1 when it is not balanced. Strings and templates are skipped. */
function closeBrace(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === '"' || c === "'" || c === '`') {
      const close = text.indexOf(c, i + 1);
      if (close < 0) return -1;
      i = close;
    } else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return -1;
}

/** The attributes one mapped value is written as: the variant's own settings, or the one attribute. */
function written(map: SwapAttribute, value: string): string[] {
  const looks = own(map.looks, value);
  return looks === undefined ? [`${map.to}="${value}"`] : Object.entries(looks).map(([k, v]) => `${k}="${v}"`);
}

/** What a swap may need from the site: the brand's space steps by size, and the spacing the site's own theme sets. */
export interface SwapContext {
  /** Brand CSS files whose `--space-N` settings say what each step measures. */
  readonly brand?: readonly string[];
  /** The `spacing` of the site's own MUI theme, in px. Read from the project when not given. Never MUI's default. */
  readonly spacingPx?: number;
  /** The major version of the site's React. Read from the nearest package.json when not given. */
  readonly react?: number;
  /** Whether a server draws the site's pages. Read from the nearest package.json when not given. */
  readonly server?: boolean;
}

/** The brand's space steps by size in px: `--space-3: 12px` is `12 -> '3'`. Only plain numbered steps, in px or rem. */
export function readSpaceSteps(files: readonly string[]): Map<number, string> {
  const out = new Map<number, string>();
  for (const [name, value] of readTokens(files)) {
    const step = /^--space-(\d+)$/.exec(name)?.[1];
    const size = /^(\d+(?:\.\d+)?)(px|rem)$/.exec(value.trim());
    if (step === undefined || size === null) continue;
    const px = Number(size[1]) * (size[2] === 'rem' ? 16 : 1);
    if (!out.has(px)) out.set(px, step);
  }
  return out;
}

type Span = { from: number; to: number; text: string };

/** The `</Name>` that closes the element whose opening tag ends at `from`, counting elements of the same name inside it. */
function closeOf(text: string, from: number, name: string): { at: number; end: number } | undefined {
  const re = new RegExp(`<(/?)${escape(name)}(?=[\\s/>])`, 'g');
  re.lastIndex = from;
  let depth = 0;
  for (let m = re.exec(text); m !== null; m = re.exec(text)) {
    if (m[1] === '/') {
      const end = text.indexOf('>', m.index);
      if (end < 0) return undefined;
      if (depth === 0) return { at: m.index, end: end + 1 };
      depth--;
    } else {
      // An inner element of the same name that cannot be read (a spread, say) could be the one this closing tag belongs to, so the whole use is left alone.
      const inner = readTag(text, m.index);
      if (inner === undefined) return undefined;
      if (!inner.selfClosing) depth++;
    }
  }
  return undefined;
}

/** A number written as a prop, `{2}`, or undefined when it is anything else (a string, a variable, an object for screen sizes). */
const numberOf = (value: string | undefined): number | undefined => {
  const m = value === undefined ? undefined : /^\{\s*(\d+(?:\.\d+)?)\s*\}$/.exec(value);
  return m === null || m === undefined ? undefined : Number(m[1]);
};

/** What a file's `useState` of this name holds, and what sets it, or undefined unless exactly one starts as a plain literal. */
function stateOf(text: string, name: string): { setter: string; type: 'string' | 'boolean' | 'number' } | undefined {
  if (!PLAIN_NAME.test(name)) return undefined;
  const re = new RegExp(`\\bconst\\s*\\[\\s*${escape(name)}\\s*(?:,\\s*([A-Za-z_$][\\w$]*)\\s*)?\\]\\s*=\\s*(?:React\\.)?useState(?:<(?:string|boolean|number)>)?\\(\\s*(true|false|-?\\d+(?:\\.\\d+)?|'[^'\\n]*'|"[^"\\n]*")\\s*\\)`, 'g');
  const found = [...text.matchAll(re)];
  const all = [...text.matchAll(new RegExp(`(?:const|let|var)\\s*(?:\\[\\s*)?${escape(name)}(?![\\w$])`, 'g'))];
  const one = found.length === 1 && all.length === 1 ? found[0] : undefined;
  if (one?.[1] === undefined) return undefined;
  const start = one[2] as string;
  return { setter: one[1], type: start === 'true' || start === 'false' ? 'boolean' : /^["']/.test(start) ? 'string' : 'number' };
}

/** Whether the file shows that the name is a function: a state setter, or one it declares itself. */
const isFunction = (text: string, name: string): boolean =>
  new RegExp(`\\bfunction\\s+${escape(name)}\\s*[(<]|\\bconst\\s+${escape(name)}\\s*=\\s*(?:useCallback\\(\\s*)?(?:async\\s*)?(?:\\([^()]*\\)|[A-Za-z_$][\\w$]*)\\s*=>|\\[\\s*[\\w$]+\\s*,\\s*${escape(name)}\\s*\\]\\s*=\\s*(?:React\\.)?useState`).test(text);

const TEXT = String.raw`(?:'[^'\\\n]*'|"[^"\\\n]*")`;
/** The React major the site asks for, from the nearest package.json that names it. */
export function reactMajor(folder: string): number | undefined {
  for (let at = resolve(folder); ; at = dirname(at)) {
    const file = join(at, 'package.json');
    if (existsSync(file)) {
      try {
        const pkg = JSON.parse(readFileSync(file, 'utf8')) as { dependencies?: Record<string, unknown>; peerDependencies?: Record<string, unknown> };
        const version = pkg.dependencies?.['react'] ?? pkg.peerDependencies?.['react'];
        const major = typeof version === 'string' ? /^[\^~>=v\s]*(\d+)\./.exec(version)?.[1] : undefined;
        if (version !== undefined) return major === undefined ? undefined : Number(major);
      } catch {
        return undefined;
      }
    }
    if (dirname(at) === at) return undefined;
  }
}

/** Elements that give no colour of their own to the words in them, and no list to the things in them. The MUI ones by the library's name. */
const PLAIN_HTML = new Set(['div', 'section', 'main', 'article', 'header', 'footer', 'nav', 'aside', 'span', 'form', 'p']);
const PLAIN_MUI = new Set(['Box', 'Stack', 'Grid', 'Container', 'Paper', 'Card', 'CardContent', 'Dialog', 'DialogContent', 'Drawer']);
/** Components that hand their own props to the element inside them, such as a name, a handler or an id. */
const HANDS_ON = new Set(['Slot', 'FormControl', 'Tooltip', 'ButtonGroup', 'ToggleButtonGroup', 'ClickAwayListener', 'Fade', 'Grow', 'Zoom', 'Slide']);

/** Whether an element around another is known to add no colour and no list. A class, or a style that is not plain, may add either. */
function plainAround(file: File, one: Around): boolean {
  // Which of its own components add no colour is known for the two given libraries. Any other's may.
  const known = PLAIN_HTML.has(one.name) || (file.given && PLAIN_MUI.has(file.imported.get(one.name) ?? ''));
  if (!known || one.inAttribute || /(?:^|\s)(?:className|class|color|bgcolor|component)\s*=|\{\s*\.\.\./.test(one.attrs)) return false;
  // A style written out as an object with no colour in it is the only one that can be read.
  return [...one.attrs.matchAll(/(?:^|\s)(?:sx|style)\s*=\s*([\s\S]*)/g)].every(m => /^\{\{(?:(?!color|background|\.\.\.)[\s\S])*?\}\}(?=\s|$)/i.test(m[1] as string));
}

/** Whether nothing around the element could colour it or make a list item of it. With nothing around it here, nothing is known. */
const standsPlain = (file: File, at: number): boolean => {
  const all = around(file.text, at);
  return all.length > 0 && all.every(one => plainAround(file, one));
};

/** Whether the element right around this one hands it props of its own. */
function handedOn(file: File, at: number): boolean {
  const all = around(file.text, at);
  const parent = all[all.length - 1];
  if (parent === undefined) return false;
  // An element handed over as a prop may be cloned with more, and a trigger hands its press and state to what it wraps.
  if (parent.inAttribute || /(?:Trigger|Close|Anchor)$/.test(parent.name)) return true;
  if (/(?:^|\s)asChild(?!\s*=\s*\{\s*false)(?=[\s=]|$)/.test(parent.attrs)) return true;
  return HANDS_ON.has(file.imported.get(parent.name) ?? (parent.name === 'Slot' || parent.name === 'FormControl' ? parent.name : ''));
}

/** MUI components that tell others about themselves at any depth, and which of them listen. */
const FIELD_PARTS = ['Input', 'InputBase', 'OutlinedInput', 'FilledInput', 'NativeSelect', 'Select', 'Checkbox', 'Radio', 'Switch', 'InputLabel', 'InputAdornment', 'FormLabel', 'FormHelperText', 'FormControlLabel'];
const TELLS = new Map([['RadioGroup', ['Radio', 'FormControlLabel']], ['ButtonGroup', ['Button']], ['ToggleButtonGroup', ['ToggleButton']], ['FormControl', FIELD_PARTS]]);
/** What draws nothing and hands nothing on, in React itself. */
const REACT_OWN = /^(?:React\.)?(?:Fragment|StrictMode|Suspense|Profiler)$/;

/**
 * The elements around this one, at any depth, that may hand it something. For MUI which ones do is known. In any other library
 * only one whose own rule keeps its children as they are is known not to, and a component of the site may be the library's under
 * another name. One that is itself swapped is no longer there, which only the whole plan can say. `part` says it is read inside its whole.
 */
function mayTell(file: File, at: number, name: string, part: boolean): { name: string; from: number }[] {
  const use = file.imported.get(name) ?? '';
  return around(file.text, at).flatMap(one => {
    const counts = file.given
      ? file.mui && TELLS.get(file.imported.get(one.name) ?? '')?.includes(use) === true
      : one.name === '' || ((/^[A-Z]/.test(one.name) || one.name.includes('.') || file.others.has(one.name)) && !REACT_OWN.test(one.name) && !file.holders.has(one.name) && !(part && (one.name === file.root || file.family.has(one.name))));
    return counts ? [{ name: one.name, from: one.at }] : [];
  });
}

/** MUI components that space what is in them by each child's margin, unless an attribute turns that off. */
const MARGIN_SPACED = new Map([['CardActions', 'disableSpacing'], ['DialogActions', 'disableSpacing']]);

/**
 * The name of the element right around this one, when it makes room for this one with a margin: a MUI Stack with `spacing`, card
 * or dialog actions, or Tailwind's `space-*` and `divide-*`. An atom's reset takes the margin off the atom itself, so the room would be lost.
 */
function spacedBy(file: File, at: number): { name: string; from: number } | undefined {
  const parent = around(file.text, at).at(-1);
  if (parent === undefined) return undefined;
  const has = (attribute: string): boolean => new RegExp(`(?:^|\\s)${attribute}(?!\\s*=\\s*\\{\\s*false)(?=[\\s=]|$)`).test(parent.attrs);
  // How another library's component makes room is not known, so one that stays around this one counts.
  if (!file.given && file.others.has(parent.name)) return { name: parent.name, from: parent.at };
  const mui = file.imported.get(parent.name) ?? '';
  const off = MARGIN_SPACED.get(mui);
  const spaced = (mui === 'Stack' && has('spacing') && !has('useFlexGap')) || (off !== undefined && !has(off)) || /(?<![a-z])(?:space|divide)-[xy](?![a-z])/.test(parent.attrs);
  return spaced ? { name: parent.name, from: parent.at } : undefined;
}

/** Calls of the site's word function with one literal key, a template, `String(x)`, or text joined to names with `+`. */
const STRINGS = [
  new RegExp(String.raw`^(?:word|t|i18n\.t)\(\s*${TEXT}\s*\)$`),
  /^`[^`]*`$/,
  /^String\([\w$.?\s]*\)$/,
  new RegExp(String.raw`^${TEXT}(?:\s*\+\s*(?:[\w$.?]+|${TEXT}))*$`),
];

/** A literal, or an expression that can only be a string, as it is written in braces. Undefined for anything that may be something else. */
function certain(text: string, value: string | undefined): string | undefined {
  const given = literal(value);
  // JSX reads `&amp;` as `&`, a string does not.
  if (given !== undefined) return /&#?\w+;/.test(given) ? undefined : `{${JSON.stringify(given)}}`;
  const plain = expression(value);
  if (plain === undefined) return undefined;
  const inside = plain.slice(1, -1).trim();
  return STRINGS.some(re => re.test(inside)) || stateOf(text, inside)?.type === 'string' ? plain : undefined;
}

const NOT_CERTAIN = 'is not certainly a string (it may be an element or nothing), so the use is left alone.';

/** A handler in one of the exact forms, as it is written on the atom, or undefined. */
function handled(file: File, map: SwapAttribute, value: string | undefined, element: string): { written: string; sets: string } | undefined {
  if (value === undefined || value.includes('\n')) return undefined;
  const inside = value.slice(1, -1).trim();
  if (map.handler === 'press') return /^(?:async\s*)?\(\s*\)\s*=>/.test(inside) && expression(value, true) !== undefined ? { written: value, sets: '' } : undefined;
  if (map.handler === 'input') {
    const m = /^(?:\(\s*([A-Za-z_$][\w$]*)\s*\)|([A-Za-z_$][\w$]*))\s*=>\s*([A-Za-z_$][\w$]*)\(\s*([A-Za-z_$][\w$]*)\.target\.value\s*\)$/.exec(inside);
    const e = m?.[1] ?? m?.[2];
    if (m === null || e !== m[4]) return undefined;
    // The event's target is the real input, but JSX on the atom does not know its type.
    const target = file.typed ? `(${e}.target as ${element})` : `${e}.target`;
    return { written: `{${e} => ${m[3]}(${target}.value)}`, sets: m[3] as string };
  }
  const name = map.handler === 'value' ? /^([A-Za-z_$][\w$]*)$/.exec(inside)?.[1] : /^\(\s*[A-Za-z_$][\w$]*\s*,\s*([A-Za-z_$][\w$]*)\s*\)\s*=>\s*([A-Za-z_$][\w$]*)\(\s*\1\s*\)$/.exec(inside)?.[2];
  return name !== undefined && isFunction(file.text, name) ? { written: `{e => ${name}(e.detail.value)}`, sets: name } : undefined;
}

/** What rewriting one use needs to know about its file. */
interface File {
  /** The library is shadcn/ui or MUI, whose components are known here. */
  readonly given: boolean;
  /** The library is MUI. */
  readonly mui: boolean;
  /** Everything the file takes from any library the recipes name, by the name it writes. */
  readonly others: ReadonlySet<string>;
  /** Those of them whose own rule keeps their children as they are. */
  readonly holders: ReadonlySet<string>;
  /** Whether the file is TypeScript, so a cast may be written. */
  readonly typed: boolean;
  /** The name the file calls each thing it imports by, keyed by the library's name, for a sibling such as `Label`. */
  readonly labels: ReadonlyMap<string, string>;
  readonly text: string;
  readonly context: SwapContext;
  readonly steps: ReadonlyMap<number, string>;
  /** The parts of this component the file imports: the name it calls each by, and the library's name for it. */
  readonly family: ReadonlyMap<string, string>;
  /** The name the file calls the whole component by. One inside another is a use of its own. */
  readonly root: string;
  /** Every name the file imports from the library, so only the library's own wrapper is taken off. */
  readonly imported: ReadonlyMap<string, string>;
  /** Whether the site's own file for this part was read and draws no heading. */
  readonly noHeading: (part: string) => boolean;
  /** Whether the site's own file for this component gives the prop a default of its own. */
  readonly ownDefault: (prop: string) => boolean;
}

/** What one use becomes: the spans it replaces, and the imported names that may no longer be needed. */
interface Done {
  readonly spans: Span[];
  readonly gone: Set<string>;
  /** Where the site's own content stands inside an atom. */
  readonly kept: [number, number][];
  /** What stands around it, or around a part of it, and may hand it something. */
  readonly under: { name: string; from: number }[];
}

type Tag = NonNullable<ReturnType<typeof readTag>>;

const open = (tag: string, attrs: readonly string[], self: boolean): string => `<${tag}${attrs.length === 0 ? '' : ` ${attrs.join(' ')}`}${self ? ' />' : '>'}`;

/**
 * What a flag is written as, or undefined when it cannot be said. An atom counts only the word "true" as on, and React writes a
 * bare or boolean prop on a custom element it does not know yet as an empty attribute, so the word is written. Any one-line
 * expression is turned into the word by its truth, which is what the library did with it.
 */
function flagValue(value: string | undefined, watched: boolean): string | undefined {
  if (value === undefined) return '"true"';
  const plain = /^\{\s*(true|false)\s*\}$/.exec(value)?.[1];
  if (plain !== undefined) return `"${plain}"`;
  if (!watched || expression(value, true) === undefined) return undefined;
  const inside = value.slice(1, -1).trim();
  return `{${/^!?[\w$.?]+$/.test(inside) ? inside : `(${inside})`} ? 'true' : 'false'}`;
}

/** The attributes one element is written with, the elements its props become, and the reason when a prop does not map. */
function mapProps(file: File, tag: Tag, rule: SwapRule, skip: string | undefined, gone: Set<string>): { out: string[]; inside: string[] } | { reason: string } {
  const out: string[] = [];
  const inside: [string, string][] = [];
  const seen = new Set<string>();
  for (const attr of tag.attrs as Attr[]) {
    if (attr.name === skip) continue;
    const spec = own(rule.attributes, attr.name);
    // React's own `key` means the same on any element.
    if (attr.name === 'key' && attr.value !== undefined && !attr.value.includes('\n')) {
      out.push(`key=${attr.value}`);
      continue;
    }
    if (CLASSES.has(attr.name)) return { reason: `${attr.name} is written on the element. Classes and sx stay as findings for the scan, so the use is left alone.` };
    const map = spec;
    if (map === undefined) return { reason: `The ${attr.name} prop is not one the recipe maps.` };
    seen.add(attr.name);
    const also = Object.entries(map.also ?? {}).map(([k, v]) => `${k}="${v}"`);
    if (map.nothing?.includes(literal(attr.value) ?? '') === true) continue;
    if (map.handler !== undefined) {
      // Only React 19 listens for a custom element's own events. The native `input` event is heard by every version.
      if (map.handler !== 'input' && !((file.context.react ?? 0) >= 19)) return { reason: `${attr.name} moves to an event of the atom, which only React 19 hears, and this site does not say it has it, so the use is left alone.` };
      const done = handled(file, map, attr.value, rule.tag === 'ir-text-area' ? 'HTMLTextAreaElement' : 'HTMLInputElement');
      if (done === undefined) return { reason: `The ${attr.name} handler is not in a form the swap knows to keep working, so the use is left alone.` };
      out.push(`${map.to}=${done.written}`);
      continue;
    }
    if (map.state !== undefined) {
      const held = /^\{\s*([A-Za-z_$][\w$]*)\s*\}$/.exec(attr.value ?? '')?.[1];
      const state = held === undefined ? undefined : stateOf(file.text, held);
      const other = tag.attrs.find(a => a.name === map.state);
      const handler = own(rule.attributes, map.state);
      const sets = other === undefined || handler === undefined ? undefined : handled(file, handler, other.value, 'HTMLInputElement')?.sets;
      const type = map.flag === true ? 'boolean' : 'string';
      if (held === undefined || state === undefined || state.type !== type || sets !== state.setter) return { reason: `${attr.name} is a value the site holds. It moves only when it is a ${type} from useState that ${map.state} sets, so the use is left alone.` };
      out.push(map.flag === true ? `${map.to}={${held} ? 'true' : 'false'}` : `${map.to}={${held}}`);
      continue;
    }
    if (map.copy === true) {
      const value = certain(file.text, attr.value);
      if (value === undefined) return { reason: `${attr.name} ${NOT_CERTAIN}` };
      // A plain string keeps the plain form, so the attribute reads as it was written.
      const given = literal(attr.value);
      out.push(given !== undefined && /^[^"\\{}<>]*$/.test(given) ? `${map.to}="${given}"` : `${map.to}=${value}`, ...also);
      continue;
    }
    if (map.number === true) {
      const n = numberOf(attr.value);
      const held = /^\{\s*([A-Za-z_$][\w$]*)\s*\}$/.exec(attr.value ?? '')?.[1];
      if (n === undefined && (held === undefined || stateOf(file.text, held)?.type !== 'number')) return { reason: `The value of ${attr.name} is not certainly a number, so the use is left alone.` };
      out.push(`${map.to}=${n === undefined ? attr.value : `{${n}}`}`, ...also);
      continue;
    }
    if (map.drop !== undefined) {
      const written = literal(attr.value) ?? attr.value?.replace(/\s+/g, ' ') ?? 'true';
      if (map.drop !== 'any' && !map.drop.includes(written)) return { reason: `The value of ${attr.name} is not one the recipe maps.` };
      // An icon handed over as an element may leave its import with nothing using it.
      for (const m of written.matchAll(/<([A-Z][\w$]*)/g)) gone.add(m[1] as string);
      continue;
    }
    if (map.child !== undefined) {
      const value = certain(file.text, attr.value);
      if (value === undefined) return { reason: `${attr.name} ${NOT_CERTAIN}` };
      const fixed = Object.entries(map.child.set).map(([k, v]) => `${k}="${v}"`);
      inside.push([attr.name, open(map.child.tag, [...fixed, `${map.to}=${value}`], true)]);
      continue;
    }
    if (map.scale === 'spacing') {
      if (!file.given) return { reason: `${attr.name} is a size from the library's own theme, and only MUI's theme is read, so the use is left alone.` };
      const n = numberOf(attr.value);
      if (n === undefined) return { reason: `The value of ${attr.name} is not a plain number (a screen-size object or a variable), so the use is left alone.` };
      if (file.context.spacingPx === undefined) return { reason: `The site's own theme does not set spacing, and MUI's default is never assumed, so ${attr.name} is left alone.` };
      const px = n * file.context.spacingPx;
      const step = file.steps.get(px);
      if (step === undefined || !/^\d+$/.test(step)) return { reason: `No brand space step measures ${px}px (${attr.name}={${n}} at the theme's ${file.context.spacingPx}px), so the use is left alone.` };
      out.push(`${map.to}="${step}"`);
      continue;
    }
    if (map.flag === true) {
      // A `default` prop is read once, so only a fixed answer means the same as a setting the block watches.
      const on = flagValue(attr.value, !attr.name.startsWith('default'));
      if (on === undefined) return { reason: `${attr.name} is not plain true or false, so the use is left alone.` };
      out.push(`${map.to}=${on}`, ...also);
      continue;
    }
    const given = literal(attr.value);
    const to = given === undefined ? undefined : own(map.values, given);
    if (to === undefined) return { reason: `The value of ${attr.name} is not one the recipe maps.` };
    out.push(...written(map, to));
  }
  // A layout atom has a gap of its own, while MUI's Stack has none until it is given spacing, so a missing spacing is 0px and needs its own step.
  for (const [prop, map] of Object.entries(rule.attributes)) {
    if (seen.has(prop) || map.scale !== 'spacing') continue;
    if (!file.given) return { reason: `${prop} is a size from the library's own theme, and only MUI's theme is read, so the use is left alone.` };
    const step = file.steps.get(0);
    if (step === undefined || !/^\d+$/.test(step)) return { reason: `A Stack with no ${prop} has no gap, and no brand space step measures 0px, so the use is left alone.` };
    out.push(`${map.to}="${step}"`);
  }
  for (const [prop, map] of Object.entries(rule.attributes)) {
    if (seen.has(prop) || map.whenAbsent === undefined) continue;
    if (map.ownDefault === true && file.ownDefault(prop)) return { reason: `The site's own component gives ${prop} a default of its own, so what one with no ${prop} does is not certain, and the use is left alone.` };
    out.push(...written(map, map.whenAbsent));
  }
  for (const [k, v] of Object.entries(rule.set ?? {})) out.push(`${k}="${v}"`);
  // The elements stand in the order the rule names the props, whatever order the source wrote them in.
  const order = Object.keys(rule.attributes);
  return { out, inside: inside.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([, element]) => element) };
}

/** One `{expression}` on one line that can be handed to an attribute, or undefined. Children and conditions may not be words. */
function expression(value: string | undefined, test = false): string | undefined {
  if (value === undefined || !value.startsWith('{') || value.includes('\n') || closeBrace(value, 0) !== value.length - 1) return undefined;
  if ((test ? /<[A-Za-z/>]/.test(value) : /[<>]/.test(value.replace(/=>/g, ''))) || /(?<![\w$])children(?![\w$])/.test(value) || (!test && value.includes('&&'))) return undefined;
  return value;
}

/** The attribute a body of words, or of one value, becomes. */
function wordsOf(file: File, rule: SwapRule, raw: string, gone: Set<string>): { attr: string } | { reason: string } {
  let body = raw.trim();
  const wrapper = /^<([A-Z][\w$.]*)\s*>([\s\S]*)<\/\1\s*>$/.exec(body);
  if (wrapper !== null && rule.unwrap?.includes(file.imported.get(wrapper[1] as string) ?? '') === true) {
    gone.add(wrapper[1] as string);
    body = (wrapper[2] as string).trim();
  }
  if (body.startsWith('{')) {
    const value = certain(file.text, body);
    return value === undefined ? { reason: `The child ${NOT_CERTAIN}` } : { attr: `${rule.text}=${value}` };
  }
  if (/[<>{}]/.test(body)) return { reason: 'The child holds more than words or one value.' };
  // JSX reads `&amp;` as `&`, a string does not.
  if (/&#?\w+;/.test(body)) return { reason: 'The words hold a character written as an entity, so the use is left alone.' };
  return { attr: `${rule.text}={${JSON.stringify(body.replace(/\s+/g, ' '))}}` };
}

/** The parts found between two places, each rewritten. A use of the same component inside is skipped: it is read by itself. */
function inParts(file: File, from: number, to: number, parts: Readonly<Record<string, SwapRule>>, done: Done): string | undefined {
  const names = [file.root, ...file.family.keys()].map(escape).join('|');
  const re = new RegExp(`<(${names})(?=[\\s/>])`, 'g');
  re.lastIndex = from;
  for (let m = re.exec(file.text); m !== null && m.index < to; m = re.exec(file.text)) {
    const local = m[1] as string;
    const tag = readTag(file.text, m.index);
    if (tag === undefined) return `${local} could not be read with certainty (a spread, or an attribute that is not plain).`;
    const close = tag.selfClosing ? undefined : closeOf(file.text, tag.end, local);
    if (!tag.selfClosing && close === undefined) return `The closing tag of ${local} could not be found, or an element inside it could not be read.`;
    if (local !== file.root) {
      const rule = own(parts, file.family.get(local) as string);
      if (rule === undefined || rule.lift !== undefined) return `${local} stands where the recipe does not map it, so the whole use is left alone.`;
      const reason = element(file, m.index, local, rule, parts, done);
      if (reason !== undefined) return `${local}: ${reason}`;
    }
    re.lastIndex = close?.end ?? tag.end;
  }
  return undefined;
}

/** The children of an element that must be exactly these parts, in order. */
function onlyParts(file: File, from: number, to: number, rule: SwapRule, done: Done, lifted: string[]): string | undefined {
  const parts = rule.parts ?? {};
  const wrong = `The children are not exactly ${(rule.only ?? []).join(' then ')}, so the use is left alone.`;
  const space = /(?:\s|\{\s*\/\*[\s\S]*?\*\/\s*\})*/y;
  let at = from;
  const skip = (): void => {
    space.lastIndex = at;
    at += space.exec(file.text)?.[0].length ?? 0;
  };
  for (const want of rule.only ?? []) {
    skip();
    const local = /^<([A-Za-z_$][\w$.]*)(?=[\s/>])/.exec(file.text.slice(at, at + 160))?.[1];
    if (local === undefined || file.family.get(local) !== want) {
      if (own(parts, want)?.optional === true) continue;
      return wrong;
    }
    const tag = readTag(file.text, at);
    const close = tag === undefined || tag.selfClosing ? undefined : closeOf(file.text, tag.end, local);
    if (tag === undefined || (!tag.selfClosing && close === undefined)) return `${local} could not be read with certainty.`;
    const part = own(parts, want) as SwapRule;
    if (part.lift === undefined) {
      const reason = element(file, at, local, part, parts, done);
      if (reason !== undefined) return `${local}: ${reason}`;
    } else {
      // Its words move up to the element around it, and nothing of it stays.
      const props = mapProps(file, tag, part, undefined, done.gone);
      if ('reason' in props) return `${local}: ${props.reason}`;
      const body = close === undefined ? '' : file.text.slice(tag.end, close.at);
      lifted.push(...props.out);
      if (part.lift === true) {
        if (body.trim() !== '') return `${local} holds something the recipe does not read.`;
      } else {
        if (body.trim() === '') return `${local} has no words, and they are what names the control.`;
        const words = wordsOf(file, part, body, done.gone);
        if ('reason' in words) return `${local}: ${words.reason}`;
        lifted.push(words.attr);
      }
      done.spans.push({ from: at, to: close?.end ?? tag.end, text: '' });
      done.gone.add(local);
    }
    at = close?.end ?? tag.end;
  }
  skip();
  return at === to ? undefined : wrong;
}

/** Whether nothing but whole elements, space and comments stands between two places, so what is at each end shares a parent. */
function siblings(text: string, from: number, to: number): boolean {
  let at = from;
  const space = /(?:\s|\{\s*\/\*[\s\S]*?\*\/\s*\})*/y;
  for (;;) {
    space.lastIndex = at;
    at += space.exec(text)?.[0].length ?? 0;
    if (at >= to) return at === to;
    const name = /^<([A-Za-z][\w.-]*)(?=[\s/>])/.exec(text.slice(at, at + 80))?.[1];
    const tag = name === undefined ? undefined : readTag(text, at);
    if (name === undefined || tag === undefined) return false;
    const close = tag.selfClosing ? undefined : closeOf(text, tag.end, name);
    if (!tag.selfClosing && close === undefined) return false;
    at = close?.end ?? tag.end;
  }
}

/** The words of the one sibling that names this element by its id, as the attribute to write. The sibling goes. */
function sibling(file: File, at: number, tag: Tag, by: { component: string; to: string }, done: Done): string | undefined {
  const id = literal(tag.attrs.find(a => a.name === 'id')?.value);
  const local = file.labels.get(by.component);
  if (id === undefined || local === undefined || !/^[\w:-]+$/.test(id)) return undefined;
  const named = [...file.text.matchAll(new RegExp(`<${escape(local)}\\s+htmlFor=(["'])${escape(id)}\\1\\s*>`, 'g'))];
  if (named.length !== 1 || [...file.text.matchAll(new RegExp(`\\sid=(["'])${escape(id)}\\1`, 'g'))].length !== 1) return undefined;
  const from = named[0]?.index ?? 0;
  const head = from + (named[0]?.[0].length ?? 0);
  const close = closeOf(file.text, head, local);
  const own = tag.selfClosing ? tag.end : closeOf(file.text, tag.end, /^<([\w$.]+)/.exec(file.text.slice(at))?.[1] ?? '')?.end;
  if (close === undefined || own === undefined || !(from < at ? siblings(file.text, close.end, at) : siblings(file.text, own, from))) return undefined;
  const words = wordsOf(file, { tag: '', attributes: {}, text: by.to }, file.text.slice(head, close.at), done.gone);
  if ('reason' in words || file.text.slice(head, close.at).trim() === '') return undefined;
  done.spans.push({ from, to: close.end, text: '' });
  done.gone.add(local);
  return words.attr;
}

/** One element and what is in it rewritten into `done`, or the reason it stays. */
function element(file: File, at: number, name: string, whole: SwapRule, parts: Readonly<Record<string, SwapRule>> | undefined, done: Done): string | undefined {
  const { text } = file;
  if (whole.leave !== undefined) return whole.leave;
  const tag = readTag(text, at);
  if (tag === undefined) return 'The element could not be read with certainty (a spread, or an attribute that is not plain).';
  done.under.push(...mayTell(file, at, name, parts !== undefined));
  if (handedOn(file, at)) return 'The parent passes its own props with asChild or by cloning, so the use is left alone.';
  let rule = whole;
  if (whole.choose !== undefined) {
    const attr = tag.attrs.find(a => a.name === whole.choose?.prop);
    const chosen = attr === undefined ? whole.choose.whenAbsent : literal(attr.value);
    const body = chosen === undefined ? undefined : own(whole.choose.values, chosen);
    if (body === undefined) return `The value of ${whole.choose.prop} is not one the recipe maps.`;
    rule = body;
    if (rule.leave !== undefined) return rule.leave;
  }
  const needs = rule.needs;
  if (needs !== undefined && tag.attrs.find(a => a.name === needs.prop)?.value?.replace(/\s+/g, '') !== needs.value) return needs.why;
  const props = mapProps(file, tag, rule, whole.choose?.prop, done.gone);
  if ('reason' in props) return props.reason;
  const { out, inside } = props;
  if (rule.inherits === true && !out.some(a => a.startsWith('tone=')) && !standsPlain(file, at)) return 'It takes the colour of what is around it, and the atom does not. What is around it here may give it one, so the use is left alone. A color prop the recipe maps would settle it.';
  if (rule.outsideLists === true && !standsPlain(file, at)) return 'In a list or a menu this is a list item, and this file does not show that it stands in neither, so the use is left alone.';
  if (rule.notHeading === true && !file.noHeading(file.family.get(name) ?? name)) return `The site's own ${file.family.get(name) ?? name} is a heading, or its file could not be read, and the swap would write plain words, so it stays.`;
  done.gone.add(name);
  const written = (attr: string, list: readonly string[] = out): boolean => list.some(a => a === attr || a.startsWith(`${attr}=`));
  if (rule.labelledBy !== undefined && !written(rule.labelledBy.to)) {
    const named = sibling(file, at, tag, rule.labelledBy, done);
    if (named !== undefined) out.push(named);
  }
  for (const attr of rule.fill ?? []) if (!written(attr)) out.push(`${attr}=""`);
  const missing = (extra: readonly string[]): string | undefined => {
    const gone = (rule.requires ?? []).find(attr => !written(attr, [...out, ...extra]));
    return gone === undefined ? undefined : `It would have no ${gone}, and the atom needs one, so the use is left alone.`;
  };
  const table = rule.parts ?? parts;
  if (tag.selfClosing) {
    if (rule.only?.some(n => own(rule.parts, n)?.optional !== true) === true) return `It has no ${rule.only.join(' and ')}, so the use is left alone.`;
    if (missing([]) !== undefined) return missing([]);
    done.spans.push({ from: at, to: tag.end, text: inside.length === 0 ? open(rule.tag, out, true) : `${open(rule.tag, out, false)}${inside.join('')}</${rule.tag}>` });
    return undefined;
  }
  const close = closeOf(text, tag.end, name);
  if (close === undefined) return 'The closing tag could not be found, or an element inside it could not be read.';
  if (inside.length > 0 && text.slice(tag.end, close.at).trim() !== '') return 'The use has both children and props that become children.';
  if (rule.only !== undefined || rule.keep === true) {
    const lifted: string[] = [];
    if (rule.only !== undefined) {
      const reason = onlyParts(file, tag.end, close.at, rule, done, lifted) ?? missing(lifted);
      if (reason !== undefined) return reason;
    } else if (missing([]) !== undefined) {
      return missing([]);
    } else if (table !== undefined) {
      const reason = inParts(file, tag.end, close.at, table, done);
      if (reason !== undefined) return reason;
    }
    // An element with nothing left in it, its parts having gone up into it, closes itself.
    if (rule.only?.every(n => own(rule.parts, n)?.lift !== undefined) === true) {
      for (let i = done.spans.length - 1; i >= 0; i--) if ((done.spans[i] as Span).from >= tag.end && (done.spans[i] as Span).to <= close.at) done.spans.splice(i, 1);
      done.spans.push({ from: at, to: close.end, text: open(rule.tag, [...out, ...lifted], true) });
      return undefined;
    }
    if (rule.tag.startsWith('ir-')) done.kept.push([tag.end, close.at]);
    // An opening tag written over several lines keeps them, after the new one.
    done.spans.push({ from: at, to: tag.end, text: open(rule.tag, [...out, ...lifted], false) }, { from: close.at, to: close.end, text: `</${rule.tag}>` });
    return undefined;
  }
  const body = text.slice(tag.end, close.at).trim();
  const attrs = [...out];
  if (inside.length > 0) {
    done.spans.push({ from: at, to: close.end, text: `${open(rule.tag, attrs, false)}${inside.join('')}</${rule.tag}>` });
    return undefined;
  }
  if (body !== '') {
    if (rule.text === undefined) return 'The use has children, and the recipe says no attribute they map to.';
    const words = wordsOf(file, rule, body, done.gone);
    if ('reason' in words) return words.reason;
    attrs.push(words.attr);
  }
  const lacking = missing(attrs);
  if (lacking !== undefined) return lacking;
  done.spans.push({ from: at, to: close.end, text: open(rule.tag, attrs, true) });
  return undefined;
}

/** A value the object holds itself. A name such as `constructor` or `toString` is on every object and is never found. */
const own = <T>(table: Readonly<Record<string, T>> | undefined, key: string): T | undefined => (table !== undefined && Object.hasOwn(table, key) ? table[key] : undefined);

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The lines of each import statement, first and last, counted from 0. */
function importsOf(lines: readonly string[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*import\b/.test(lines[i] ?? '')) continue;
    let end = i;
    if (/\{[^}]*$/.test(lines[i] ?? '')) while (end + 1 < lines.length && !(lines[end] ?? '').includes('}')) end++;
    out.push([i, end]);
    i = end;
  }
  return out;
}

/** Takes `name` out of the import that brings it in, or the whole import when it was the only name. Left alone when anything else still uses it. */
function dropImport(lines: readonly string[], name: string, edits: Map<number, string | null>): void {
  const now = lines.map((l, i) => (edits.has(i + 1) ? (edits.get(i + 1) ?? '') : l));
  const imports = importsOf(now);
  const inImport = new Set(imports.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i)));
  const rest = now.filter((_, i) => !inImport.has(i)).join('\n');
  if (new RegExp(`(?<![\\w$.])${escape(name)}(?![\\w$])`).test(rest)) return;
  const local = (n: string): string => n.split(/\s+as\s+/).pop() ?? n;
  for (const [from, to] of imports) {
    const statement = now.slice(from, to + 1).join('\n');
    // `import * as Dialog from 'x'`, the whole module under one name.
    if (from === to && /^\s*import\s+\*\s*as\s+([\w$]+)\s+from\s*(?:'[^']+'|"[^"]+");?\s*$/.exec(statement)?.[1] === name) {
      edits.set(from + 1, null);
      continue;
    }
    const m = /^(\s*import\s+(?:type\s+)?)(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?(\s*from\s*(['"][^'"]+['"];?))\s*$/.exec(statement);
    if (m === null) continue;
    const names = (m[3] ?? '').split(',').map(n => n.trim()).filter(Boolean);
    const fallback = m[2] === name ? undefined : m[2];
    const kept = names.filter(n => local(n) !== name);
    if (fallback === m[2] && kept.length === names.length) continue;
    if (fallback === undefined && kept.length === 0) {
      for (let i = from; i <= to; i++) edits.set(i + 1, null);
    } else if (from === to) {
      edits.set(from + 1, `${m[1]}${fallback ?? ''}${fallback !== undefined && kept.length > 0 ? ', ' : fallback !== undefined ? ' ' : ''}${kept.length > 0 ? `{ ${kept.join(', ')} }` : ''}${m[4]}`);
    } else {
      // A name on a line of its own goes with its line. Any other shape is left as it is.
      const at = now.findIndex((l, i) => i >= from && i <= to && l.trim().replace(/,$/, '') === names.find(n => local(n) === name));
      if (at >= 0) edits.set(at + 1, null);
    }
  }
}

/** Why nothing moves on a site drawn on a server. */
const ON_A_SERVER = 'This site draws on a server. An atom that wakes before React has taken over the page, or a Suspense boundary in it, makes React throw that part away and draw it again, so the use is left alone.';

/** Works out every swap in one project, without writing anything. A project and the recipes' matches in, the changes and the uses left alone out. */
export function planSwaps(project: string, matches: readonly RecipeMatch[], context: SwapContext = {}): FixResult & { readonly leftUses: readonly SwapLeft[] } {
  const changes: FileChange[] = [];
  const leftUses: SwapLeft[] = [];
  const steps = readSpaceSteps(context.brand ?? []);
  // The spacing is the site's own: the theme in its source says it, and MUI's default is never assumed.
  const sources = filesUnder(project, isSource).map(path => ({ path, text: readFileSync(path, 'utf8') }));
  const spacings = sources.flatMap(({ path, text }) => (text.includes('createTheme') ? readMuiThemes(relative(project, path), text) : [])).flatMap(t => (t.values.get('palette.mode') === 'dark' ? [] : [t.values.get('spacing')])).filter((v): v is number => typeof v === 'number' && v > 0);
  const spacingPx = context.spacingPx ?? spacings.at(-1);
  const react = context.react ?? reactMajor(project);
  const server = (context.server ?? serverFramework(project)) || sources.some(({ text }) => callsServerDrawing(text));
  const ctx: SwapContext = { ...(spacingPx === undefined ? {} : { spacingPx }), ...(react === undefined ? {} : { react }) };
  /** The site's own files for one shadcn/ui module, such as `components/ui/card.tsx`, say what each part draws. */
  const ownFiles = (module: string): { text: string }[] => {
    const base = /(?:^|\/)(components\/ui\/[\w-]+)$/.exec(module)?.[1];
    return base === undefined ? [] : sources.filter(s => relative(project, s.path).split('\\').join('/').replace(/\.[jt]sx?$/, '').endsWith(base));
  };
  const setsDefault = (module: string, prop: string): boolean => ownFiles(module).some(({ text }) => new RegExp(`(?<![\\w.-])${escape(prop)}\\s*=\\s*(?:\\{[^}\n]*)?["']|(?<![\\w.-])${escape(prop)}\\s*=\\s*["']`).test(text));
  const drawsNoHeading = (module: string, part: string): boolean => {
    const own = ownFiles(module);
    return (
      own.length > 0 &&
      own.every(({ text }) => {
        const from = new RegExp(`\\b(?:const|function)\\s+${escape(part)}\\b`).exec(text)?.index;
        if (from === undefined) return false;
        const rest = text.slice(from + 1);
        const body = rest.slice(0, /\n(?:export\s+)?(?:const|function)\s/.exec(rest)?.index ?? rest.length);
        return !/<h[1-6]\b|['"]h[1-6]['"]|['"]heading['"]/.test(body);
      })
    );
  };
  for (const { path, text } of sources) {
    const file = relative(project, path);
    const uses = libraryUsesIn(file, text, matches);
    const entries = matchUses(uses, matches);
    if (!entries.some(e => e.recipe !== undefined)) continue;
    const original = text.split('\n');
    const written = (u: LibraryUse): string => u.local ?? u.name;
    const others = new Set(uses.map(written));
    const holders = new Set(entries.flatMap(e => (e.swap !== undefined && (e.swap.choose === undefined ? [e.swap] : Object.values(e.swap.choose.values)).every(rule => rule.keep === true) ? [written(e.use)] : [])));
    const shared = (a: LibraryUse, b: LibraryUse): boolean => (a.package === undefined || b.package === undefined ? a.package === b.package && a.library === b.library : a.package === b.package);
    const left = (use: LibraryUse, line: number, reason: string, library = use.library): SwapLeft => ({ file, line, name: use.name, reason, ...(isUsual(library) ? {} : { library }) });
    const hidden = notCode(text);
    let planned: { at: number; name: string; library: string; given: boolean; use: LibraryUse; done: Done; spaced?: { name: string; from: number } }[] = [];
    /** Where each use left alone starts, so one that another use then takes away is not reported. */
    const leftAt: [number, SwapLeft][] = [];
    const gone = new Set<string>();
    const lineAt = (at: number): number => text.slice(0, at).split('\n').length;
    /** Where each use of a component made of parts begins and ends, whether it was rewritten or not. */
    const wholes: [number, number][] = [];
    // What names another element goes first, so the sibling it takes with it is not then rewritten on its own.
    const taken: [number, number][] = [];
    for (const entry of [...entries].sort((a, b) => Number(b.swap?.labelledBy !== undefined) - Number(a.swap?.labelledBy !== undefined))) {
      if (entry.swap === undefined) continue;
      const name = entry.use.local ?? entry.use.name;
      if (!ELEMENT.test(name)) continue;
      const given = isGiven(entry.use);
      const named = partsOf(entry.swap);
      // Its parts are the other names from the same place: one file of shadcn/ui, or MUI names that start with its own.
      // In any other library they are also those the rule names, and the members of the same thing.
      const isPart = (u: LibraryUse): boolean =>
        entry.use.package === undefined ? u.module === entry.use.module : given ? u.name.startsWith(entry.use.name) : named.has(u.name) || u.name.startsWith(entry.use.name.includes('.') ? `${entry.use.name.split('.')[0]}.` : entry.use.name);
      const same = uses.filter(u => shared(u, entry.use) && (given || samePlace(u, entry.use)));
      const top = name.split('.')[0] as string;
      const renamed = givesAway(text, top, hidden.comment);
      const family = new Map(same.filter(u => u.name !== entry.use.name && isPart(u)).map(u => [written(u), u.name]));
      const labels = new Map(same.map(u => [u.name, written(u)]));
      const reading: File = { given, mui: given && entry.use.package !== undefined, others, holders, noHeading: part => drawsNoHeading(entry.use.module, part), ownDefault: prop => setsDefault(entry.use.module, prop), text, typed: /\.tsx?$/.test(file), labels, context: ctx, steps, family, root: name, imported: new Map(same.map(u => [written(u), u.name])) };
      const opening = new RegExp(`<${escape(name)}(?=[\\s/>])`, 'g');
      for (let m = opening.exec(text); m !== null; m = opening.exec(text)) {
        if (hidden.comment(m.index)) continue;
        const rule = entry.swap;
        if (rule.parts !== undefined || rule.choose !== undefined) {
          const tag = readTag(text, m.index);
          const close = tag === undefined || tag.selfClosing ? undefined : closeOf(text, tag.end, name);
          if (tag !== undefined) wholes.push([m.index, close?.end ?? tag.end]);
        }
        if (taken.some(([from, to]) => m !== null && m.index >= from && m.index < to)) continue;
        const other = hidden.unsure(m.index) ? 'It stands in a template string or behind a comment mark, so it is left alone.' : renamed ? `The file also gives the name ${top} to something of its own, so the use is left alone.` : undefined;
        if (other !== undefined) {
          leftAt.push([m.index, left(entry.use, lineAt(m.index), other, entry.library)]);
          continue;
        }
        const done: Done = { spans: [], gone: new Set(), kept: [], under: [] };
        const reason = element(reading, m.index, name, rule, undefined, done) ?? (server ? ON_A_SERVER : undefined);
        if (reason !== undefined) leftAt.push([m.index, left(entry.use, lineAt(m.index), reason, entry.library)]);
        else {
          const spaced = done.spans.some(x => x.from === m?.index && x.text.startsWith('<ir-')) ? spacedBy(reading, m.index) : undefined;
          planned.push({ at: m.index, name: entry.use.name, library: entry.library ?? entry.use.library, given, use: entry.use, done, ...(spaced === undefined ? {} : { spaced }) });
          if (rule.labelledBy !== undefined) taken.push(...done.spans.filter(x => x.text === '').map(x => [x.from, x.to] as [number, number]));
        }
      }
    }
    // What stays inside an atom must draw the same there. One use that stays may be inside another, so it is asked until nothing more stays.
    for (;;) {
      const spans = planned.flatMap(one => one.done.spans);
      const replaced = (at: number): boolean => spans.some(s => at >= s.from && at < s.to);
      const stays = planned.flatMap(one => {
        const lost = one.done.kept.map(([from, to]) => losesItsLook(text, from, to, one.library, replaced)).find(found => found !== undefined);
        if (lost !== undefined) return [{ one, reason: `The atom's reset would take the margin, padding, border or type off ${lost} inside it, so the use is left alone.` }];
        const teller = one.done.under.findLast(around => !replaced(around.from));
        if (teller !== undefined) return [{ one, reason: `${teller.name === '' ? 'An element that could not be read' : teller.name} is around it and may hand it props or a setting, so the use is left alone.` }];
        // A parent that is itself swapped spaces its children with a gap, so only one that stays takes its margin with it.
        if (one.spaced === undefined || replaced(one.spaced.from)) return [];
        return [{ one, reason: one.given ? `The ${one.spaced.name} around it makes room with a margin, which the atom's reset takes off, so the use is left alone.` : `The ${one.spaced.name} around it stays, and may make room with a margin, which the atom's reset takes off, so the use is left alone.` }];
      });
      if (stays.length === 0) break;
      for (const { one, reason } of stays) leftAt.push([one.at, left(one.use, lineAt(one.at), reason, one.library)]);
      planned = planned.filter(one => !stays.some(s => s.one === one));
    }
    const replacements = planned.flatMap(one => one.done.spans);
    for (const one of planned) for (const n of one.done.gone) gone.add(n);
    // A part with no whole around it in this file (handed in from another, say) cannot be rewritten on its own.
    for (const use of uses) {
      const inPackage = use.package !== undefined && !isGiven(use);
      const mine = inPackage ? matchesFor(use, matches).filter(m => standsFor(use, m) === 2) : matches.filter(m => m.library === use.library && m.tag === undefined);
      if (inPackage && mine.some(m => m.component === use.name && m.swap !== undefined)) continue;
      const whole = mine.find(m => m.component !== use.name && (inPackage || (use.library === 'mui' ? use.name.startsWith(m.component) : use.module.endsWith(m.importFrom.slice(m.importFrom.indexOf('components/ui/'))))) && partsOf(m.swap).has(use.name));
      if (whole === undefined) continue;
      const opening = new RegExp(`<${escape(use.local ?? use.name)}(?=[\\s/>])`, 'g');
      for (let m = opening.exec(text); m !== null; m = opening.exec(text)) {
        const at = m.index;
        if (hidden.comment(at)) continue;
        if (!wholes.some(([from, to]) => at >= from && at < to)) leftUses.push(left(use, lineAt(at), `It is used outside a ${whole.component} in this file, so it is left alone.`, whole.library));
      }
    }
    leftUses.push(...leftAt.filter(([at]) => !replacements.some(r => at >= r.from && at < r.to)).map(([, one]) => one));
    if (replacements.length === 0) continue;
    // From the last to the first, so each offset still holds. A span of several lines keeps its newlines, so the lines stay numbered as they were.
    let next = text;
    // A span inside another goes with it: the outer one was worked out on the text as it was.
    const outer = replacements.filter(r => !replacements.some(o => o !== r && o.from <= r.from && o.to >= r.to && o.to - o.from > r.to - r.from));
    for (const r of [...outer].sort((a, b) => b.from - a.from)) next = `${next.slice(0, r.from)}${r.text}${'\n'.repeat(text.slice(r.from, r.to).split('\n').length - 1)}${next.slice(r.to)}`;
    const after = next.split('\n');
    const edits = new Map<number, string | null>();
    after.forEach((line, i) => {
      if (line === original[i]) return;
      edits.set(i + 1, line.trim() === '' && (original[i] ?? '').trim() !== '' ? null : line);
    });
    // A member goes with the name in front of its dot.
    for (const name of new Set([...gone].map(one => one.split('.')[0] as string))) dropImport(after, name, edits);
    changes.push({
      file,
      edits: [...edits].sort((a, b) => a[0] - b[0]).map(([line, to]) => ({ line, after: to, before: original[line - 1] ?? '' }) satisfies Edit & { before: string }),
      addedImports: [],
      findings: [],
    });
  }
  return { changes, untouched: 0, untouchedKinds: {}, left: [], expected: [], leftUses };
}
