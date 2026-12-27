/**
 * Finds where a site uses shadcn/ui or MUI components, and which recipe or atom stands in for each.
 * The mapping is data: the `matches` of every the recipe.json of every recipe. A new recipe adds a mapping with no change here.
 * Only names are matched. Nothing about how either library looks is read from here: a site's own theme is its own.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TodoItem } from './todo.ts';

/** One library component a recipe says it stands in for. */
export interface RecipeMatch {
  readonly recipe: string;
  readonly library: 'shadcn' | 'mui';
  readonly component: string;
  readonly importFrom: string;
  /** Whether the parity work measured it against the recipe. */
  readonly measured: boolean;
  /** How the component is rewritten as the recipe's atom, when the recipe says. Read only when every part of it is plain. */
  readonly swap?: SwapRule;
  /** Whether the recipe has a card a site can register. One with none only says how the swap goes. */
  readonly card?: boolean;
  /** Whether that card is a set of looks (0063), which adds to an atom and is no stand-in for it. */
  readonly looks?: boolean;
}

/** What a recipe says about rewriting one library component as an atom. Data in `recipe.json`; a new recipe adds a rule with no change in code. */
export interface SwapRule {
  /** The element written, such as `ir-button`. Empty for a rule that only leaves the use alone. */
  readonly tag: string;
  /** A component the recipe says no atom stands in for. The use is left alone and this is the reason given. */
  readonly leave?: string;
  /** Children stay as they are and only the element's name changes, as a layout's do. */
  readonly keep?: boolean;
  /** The rule to use depends on the value of one prop, such as `direction`. */
  readonly choose?: { readonly prop: string; readonly values: Readonly<Record<string, SwapRule>>; readonly whenAbsent?: string };
  /** The attribute a plain text child, or one `{expression}` child, becomes, such as `label`. Without it, a component with children is left alone. */
  readonly text?: string;
  /** The props that map, by the library's prop name. A prop not listed here means the use is left alone. */
  readonly attributes: Readonly<Record<string, SwapAttribute>>;
  /** Attributes written on every use, such as the `weight` of a card's title. */
  readonly set?: Readonly<Record<string, string>>;
  /**
   * For a component made of several parts: the rule for each part, by the library's name for it. A part may stand at any depth.
   * Any other part of the same component found inside means the whole use is left alone. The whole tree maps, or none of it does.
   */
  readonly parts?: Readonly<Record<string, SwapRule>>;
  /** The element's children must be exactly these parts, in this order, with nothing else between them. */
  readonly only?: readonly string[];
  /** For a part listed in `only`: what it says goes onto the element around it, and the part itself goes. Its words become the attribute named; `true` moves only its props. */
  readonly lift?: string | true;
  /** For a part listed in `only`: it may be left out. */
  readonly optional?: boolean;
  /** Attributes without which the atom draws nothing, such as `label`. A use that would not write one is left alone. */
  readonly requires?: readonly string[];
  /** Attributes the atom's types ask for that draw the same when empty, such as `name`. Written as `""` when nothing else writes them. */
  readonly fill?: readonly string[];
  /** A sibling that names this element by its `id`, such as shadcn's `Label`: its words become the attribute, and it goes. */
  readonly labelledBy?: { readonly component: string; readonly to: string };
  /** A prop the use must write with exactly this value, such as `decorative={false}`, and why it stays without it. */
  readonly needs?: { readonly prop: string; readonly value: string; readonly why: string };
  /** The library's component takes the colour around it and the atom does not, so it moves only with its own colour or among plain elements. */
  readonly inherits?: boolean;
  /** The atom is not a list item, so it moves only where its own file shows it stands in no list. */
  readonly outsideLists?: boolean;
  /** A part that moves only when the site's own file is read and draws it as no heading. */
  readonly notHeading?: boolean;
  /** A wrapper with no props, such as `Typography`, that may stand around the words and is taken off. */
  readonly unwrap?: readonly string[];
}

export interface SwapAttribute {
  /** The attribute written. */
  readonly to: string;
  /** For a prop given a string: each library value and the value written. A value not listed leaves the use alone. */
  readonly values?: Readonly<Record<string, string>>;
  /** For a prop that is on or off (`disabled`). It is written as the word `"true"` or `"false"`. */
  readonly flag?: boolean;
  /** The written value names a variant of this recipe's card. The variant's settings are written as attributes, since a bare element does not read a variant by name. */
  readonly variant?: boolean;
  /** For a variant: the settings each variant sets, read from the recipe's own card. */
  readonly looks?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** A number of the site's own theme spacing, written as the brand's space step of that size. Only `spacing` is known. */
  readonly scale?: 'spacing';
  /** The value written when the prop is absent, where the library's default look is not the atom's. */
  readonly whenAbsent?: string;
  /** `whenAbsent` speaks for the library's own component. A site whose copy gives the prop a default of its own is left alone. */
  readonly ownDefault?: boolean;
  /** The prop goes and nothing is written: any value of it, or only the values listed, as written in the source. */
  readonly drop?: 'any' | readonly string[];
  /** A string, copied: a literal, or an expression that can only be a string. */
  readonly copy?: boolean;
  /** A number: written as one, or held in state that starts as one. */
  readonly number?: boolean;
  /** Attributes written together with this one, such as `labelunseen` beside a label taken from `aria-label`. */
  readonly also?: Readonly<Record<string, string>>;
  /** Source values that are accepted and write nothing, such as `variant="default"`. */
  readonly nothing?: readonly string[];
  /** A value the site holds in `useState`, given together with the handler named here, which must set that same state. */
  readonly state?: string;
  /** An event handler: `input` is `e => set(e.target.value)`, `value` is a function handed the new value, `second` is `(e, v) => set(v)`,
   * `press` is an arrow that takes nothing. All but `input` are heard only by React 19. */
  readonly handler?: 'input' | 'value' | 'second' | 'press';
  /** The prop's words become an element inside, such as a header's `title`. */
  readonly child?: { readonly tag: string; readonly set: Readonly<Record<string, string>> };
}

const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const ATTR = /^[a-z][\w-]*$/;
const VALUE = /^(?!__proto__$)[\w-]+$/;
const PROP = /^[A-Za-z][\w-]*$/;
/** A value as the source writes it, which may hold dots, such as `text.secondary`. */
const SOURCE = /^(?!__proto__$)[\w.-]+$/;
const PART = /^[A-Z][A-Za-z0-9]*$/;
/** The element a rule writes: a block, or a plain `div` for a part that only holds others. */
const isTag = (tag: unknown): tag is string => typeof tag === 'string' && (tag === 'div' || NAME.test(tag));

/** Fixed attributes, or undefined when any name or value is not plain. */
function fixedOf(raw: unknown): Record<string, string> | undefined {
  if (raw === undefined) return {};
  if (typeof raw !== 'object' || raw === null) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!ATTR.test(k) || typeof v !== 'string' || !VALUE.test(v)) return undefined;
    out[k] = v;
  }
  return out;
}

/** The plain settings of each named variant in a card's `variants`, or undefined when a name is missing or any setting is not plain. */
function looksOf(variants: unknown, names: readonly string[]): Record<string, Record<string, string>> | undefined {
  if (typeof variants !== 'object' || variants === null) return undefined;
  const out: Record<string, Record<string, string>> = {};
  for (const name of names) {
    const table = variants as Record<string, { settings?: unknown } | undefined>;
    const settings = Object.hasOwn(table, name) ? table[name]?.settings : undefined;
    if (typeof settings !== 'object' || settings === null) return undefined;
    const one: Record<string, string> = {};
    for (const [k, v] of Object.entries(settings)) {
      const text = typeof v === 'boolean' ? String(v) : v;
      if (!ATTR.test(k) || typeof text !== 'string' || !VALUE.test(text)) return undefined;
      one[k] = text;
    }
    out[name] = one;
  }
  return out;
}

/** A reason as a recipe may give it: short plain words, with nothing that could be read as code. */
const plainWords = (text: unknown): text is string => typeof text === 'string' && text.length <= 300 && /^[^<>`\x00-\x1f\x7f]+$/.test(text) && !/\$\{/.test(text);

/** A swap rule read from a recipe, or undefined when any part of it is not a plain name. Nothing odd is ever written into code. */
export function readSwapRule(raw: unknown, variants?: unknown): SwapRule | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as { tag?: unknown; text?: unknown; attributes?: unknown; leave?: unknown; keep?: unknown; choose?: unknown; set?: unknown; parts?: unknown; only?: unknown; lift?: unknown; unwrap?: unknown };
  if (r.leave !== undefined) return plainWords(r.leave) ? { tag: '', attributes: {}, leave: r.leave } : undefined;
  let choose: SwapRule['choose'];
  if (r.choose !== undefined) {
    const c = r.choose as { prop?: unknown; values?: unknown; whenAbsent?: unknown };
    if (typeof c.prop !== 'string' || !PROP.test(c.prop) || typeof c.values !== 'object' || c.values === null) return undefined;
    if (c.whenAbsent !== undefined && (typeof c.whenAbsent !== 'string' || !VALUE.test(c.whenAbsent))) return undefined;
    const values: Record<string, SwapRule> = {};
    for (const [value, body] of Object.entries(c.values)) {
      const one = VALUE.test(value) ? readSwapRule(body, variants) : undefined;
      if (one === undefined || one.choose !== undefined) return undefined;
      values[value] = one;
    }
    if (typeof c.whenAbsent === 'string' && !Object.hasOwn(values, c.whenAbsent)) return undefined;
    choose = { prop: c.prop, values, ...(typeof c.whenAbsent === 'string' ? { whenAbsent: c.whenAbsent } : {}) };
  }
  if (!isTag(r.tag) || typeof r.attributes !== 'object' || r.attributes === null) return undefined;
  if (r.text !== undefined && (typeof r.text !== 'string' || !ATTR.test(r.text))) return undefined;
  const attributes: Record<string, SwapAttribute> = {};
  for (const [prop, a] of Object.entries(r.attributes as Record<string, unknown>)) {
    const one = a as { to?: unknown; values?: unknown; flag?: unknown; whenAbsent?: unknown; variant?: unknown; scale?: unknown; drop?: unknown; child?: unknown };
    if (one.drop !== undefined) {
      // Dropped values are only compared with the source, never written, so any words will do.
      if (!PROP.test(prop) || !(one.drop === 'any' || (Array.isArray(one.drop) && one.drop.every(v => typeof v === 'string')))) return undefined;
      attributes[prop] = { to: '', drop: one.drop as 'any' | string[] };
      continue;
    }
    const extra = one as { copy?: unknown; number?: unknown; also?: unknown; nothing?: unknown; state?: unknown; handler?: unknown };
    const also = fixedOf(extra.also);
    if (also === undefined) return undefined;
    if (extra.nothing !== undefined && !(Array.isArray(extra.nothing) && extra.nothing.every(v => typeof v === 'string'))) return undefined;
    if (extra.state !== undefined && (typeof extra.state !== 'string' || !PROP.test(extra.state))) return undefined;
    if (extra.handler !== undefined && extra.handler !== 'input' && extra.handler !== 'value' && extra.handler !== 'second' && extra.handler !== 'press') return undefined;
    let child: SwapAttribute['child'];
    if (one.child !== undefined) {
      const c = one.child as { tag?: unknown; set?: unknown };
      const set = fixedOf(c.set);
      if (typeof c.tag !== 'string' || !NAME.test(c.tag) || set === undefined) return undefined;
      child = { tag: c.tag, set };
    }
    if (one.scale !== undefined && one.scale !== 'spacing') return undefined;
    if (!PROP.test(prop) || typeof one !== 'object' || one === null || typeof one.to !== 'string' || !ATTR.test(one.to)) return undefined;
    const values: Record<string, string> = {};
    if (one.values !== undefined) {
      if (typeof one.values !== 'object' || one.values === null) return undefined;
      for (const [from, to] of Object.entries(one.values)) {
        if (!SOURCE.test(from) || typeof to !== 'string' || !VALUE.test(to)) return undefined;
        values[from] = to;
      }
    }
    if (one.whenAbsent !== undefined && (typeof one.whenAbsent !== 'string' || !VALUE.test(one.whenAbsent))) return undefined;
    const looks = one.variant === true ? looksOf(variants, [...Object.values(values), ...(typeof one.whenAbsent === 'string' ? [one.whenAbsent] : [])]) : undefined;
    if (one.variant === true && looks === undefined) return undefined;
    attributes[prop] = { to: one.to, ...((one as { ownDefault?: unknown }).ownDefault === true ? { ownDefault: true } : {}), ...(child === undefined ? {} : { child }), ...(extra.copy === true ? { copy: true } : {}), ...(extra.number === true ? { number: true } : {}), ...(Object.keys(also).length === 0 ? {} : { also }), ...(extra.nothing === undefined ? {} : { nothing: extra.nothing as string[] }), ...(typeof extra.state === 'string' ? { state: extra.state } : {}), ...(extra.handler === undefined ? {} : { handler: extra.handler as 'input' | 'value' | 'second' | 'press' }), ...(looks === undefined ? {} : { variant: true, looks }), ...(one.scale === 'spacing' ? { scale: 'spacing' as const } : {}), ...(one.values === undefined ? {} : { values }), ...(one.flag === true ? { flag: true } : {}), ...(typeof one.whenAbsent === 'string' ? { whenAbsent: one.whenAbsent } : {}) };
  }
  const set = fixedOf(r.set);
  if (set === undefined) return undefined;
  let parts: Record<string, SwapRule> | undefined;
  if (r.parts !== undefined) {
    if (typeof r.parts !== 'object' || r.parts === null) return undefined;
    parts = {};
    for (const [name, body] of Object.entries(r.parts)) {
      const one = PART.test(name) ? readSwapRule(body, variants) : undefined;
      if (one === undefined || one.leave !== undefined) return undefined;
      parts[name] = one;
    }
  }
  const names = (list: unknown): list is string[] => Array.isArray(list) && list.every(n => typeof n === 'string' && PART.test(n));
  if (r.only !== undefined && (!names(r.only) || !r.only.every(n => parts !== undefined && Object.hasOwn(parts, n)))) return undefined;
  if (r.unwrap !== undefined && !names(r.unwrap)) return undefined;
  if (r.lift !== undefined && r.lift !== true && (typeof r.lift !== 'string' || !ATTR.test(r.lift) || r.lift !== r.text)) return undefined;
  const more = r as { optional?: unknown; requires?: unknown; fill?: unknown; labelledBy?: unknown };
  const attrNames = (list: unknown): list is string[] => Array.isArray(list) && list.every(n => typeof n === 'string' && ATTR.test(n));
  if (more.requires !== undefined && !attrNames(more.requires)) return undefined;
  if (more.fill !== undefined && !attrNames(more.fill)) return undefined;
  let labelledBy: SwapRule['labelledBy'];
  if (more.labelledBy !== undefined) {
    const l = more.labelledBy as { component?: unknown; to?: unknown };
    if (typeof l.component !== 'string' || !PART.test(l.component) || typeof l.to !== 'string' || !ATTR.test(l.to)) return undefined;
    labelledBy = { component: l.component, to: l.to };
  }
  const careful = r as { needs?: unknown; inherits?: unknown; outsideLists?: unknown; notHeading?: unknown };
  let needs: SwapRule['needs'];
  if (careful.needs !== undefined) {
    const n = careful.needs as { prop?: unknown; value?: unknown; why?: unknown };
    if (typeof n.prop !== 'string' || !PROP.test(n.prop) || typeof n.value !== 'string' || !plainWords(n.why)) return undefined;
    needs = { prop: n.prop, value: n.value, why: n.why };
  }
  return { tag: r.tag, ...(needs === undefined ? {} : { needs }), ...(careful.inherits === true ? { inherits: true } : {}), ...(careful.outsideLists === true ? { outsideLists: true } : {}), ...(careful.notHeading === true ? { notHeading: true } : {}), ...(Object.keys(set).length === 0 ? {} : { set }), ...(parts === undefined ? {} : { parts }), ...(r.only === undefined ? {} : { only: r.only as string[] }), ...(typeof r.lift === 'string' || r.lift === true ? { lift: r.lift } : {}), ...(more.optional === true ? { optional: true } : {}), ...(more.requires === undefined ? {} : { requires: more.requires as string[] }), ...(more.fill === undefined ? {} : { fill: more.fill as string[] }), ...(labelledBy === undefined ? {} : { labelledBy }), ...(r.unwrap === undefined ? {} : { unwrap: r.unwrap as string[] }), ...(typeof r.text === 'string' ? { text: r.text } : {}), ...(r.keep === true ? { keep: true } : {}), ...(choose === undefined ? {} : { choose }), attributes };
}

/** Every match of every recipe in a recipes folder. A recipe with no `matches` adds nothing. */
export function readMatches(recipes: string): RecipeMatch[] {
  if (!existsSync(recipes)) return [];
  const out: RecipeMatch[] = [];
  for (const entry of readdirSync(recipes, { withFileTypes: true })) {
    const file = join(recipes, entry.name, 'recipe.json');
    if (!entry.isDirectory() || !existsSync(file)) continue;
    let data: { name?: unknown; matches?: { swap?: unknown; library?: unknown; component?: unknown; importFrom?: unknown; parity?: unknown }[] };
    try {
      data = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    let variants: unknown;
    try {
      variants = (JSON.parse(readFileSync(join(recipes, entry.name, 'blocks', `${entry.name}.json`), 'utf8')) as { variants?: unknown }).variants;
    } catch {
      variants = undefined;
    }
    for (const match of data.matches ?? []) {
      if ((match.library !== 'shadcn' && match.library !== 'mui') || typeof match.component !== 'string' || typeof match.importFrom !== 'string') continue;
      const card = existsSync(join(recipes, entry.name, 'blocks', `${entry.name}.json`));
      out.push({ card, ...(variants === undefined ? {} : { looks: true }), recipe: typeof data.name === 'string' ? data.name : entry.name, library: match.library, component: match.component, importFrom: match.importFrom, measured: match.parity !== null && match.parity !== undefined, ...(readSwapRule(match.swap, variants) === undefined ? {} : { swap: readSwapRule(match.swap, variants) as SwapRule }) });
    }
  }
  return out;
}

/** One component a file imports from one of the libraries. */
export interface LibraryUse {
  readonly file: string;
  readonly library: 'shadcn' | 'mui';
  /** The module it comes from, as written. */
  readonly module: string;
  readonly name: string;
  /** The name the file uses for it, where an alias or a default import gives it another one. */
  readonly local?: string;
}

const IMPORT = /import\s+(?:type\s+)?([\w$]+)?\s*,?\s*(?:\{([^}]*)\})?\s*from\s*(['"])([^'"]+)\3/g;
const shadcnFile = (module: string): string | undefined => /(?:^|\/)components\/ui\/([\w-]+)$/.exec(module)?.[1];
const isMui = (module: string): boolean => module === '@mui/material' || module.startsWith('@mui/material/');

/** The components of shadcn/ui and MUI that one source file imports. The alias in front of `components/ui/` is any. */
export function libraryUsesIn(file: string, source: string): LibraryUse[] {
  const out: LibraryUse[] = [];
  IMPORT.lastIndex = 0;
  for (let m = IMPORT.exec(source); m !== null; m = IMPORT.exec(source)) {
    const module = m[4] ?? '';
    const library = shadcnFile(module) !== undefined ? 'shadcn' : isMui(module) ? 'mui' : undefined;
    if (library === undefined) continue;
    // Each name the module gives, with the name the file calls it by.
    const names = new Map<string, string>();
    for (const part of (m[2] ?? '').split(',')) {
      const one = /^\s*(?:type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?/.exec(part);
      if (one?.[1] !== undefined && one[1] !== 'type') names.set(one[2] ?? one[1], one[1]);
    }
    // `import Button from '@mui/material/Button'`: the default import is named by the module's last part.
    if (m[1] !== undefined) names.set(m[1], library === 'mui' && module !== '@mui/material' && module.includes('/', 1) ? (module.split('/').pop() ?? m[1]) : m[1]);
    for (const [local, name] of names) out.push({ file, library, module, name, ...(local === name ? {} : { local }) });
  }
  return out;
}

/** A use and the recipe that stands in for it, if one does. */
export interface SwapEntry {
  readonly use: LibraryUse;
  readonly recipe?: string;
  readonly measured?: boolean;
  /** How this use is rewritten, when its match carries a rule and the use is the component itself (not a part of it). */
  readonly swap?: SwapRule;
  /** A part of a component its recipe's rule rewrites with the whole, so it has no rule of its own. */
  readonly part?: boolean;
  /** Whether the recipe has a card a site can register. */
  readonly card?: boolean;
}

/** Every part a rule names, at any depth, also inside a choice. */
export function partsOf(rule: SwapRule | undefined, out: Set<string> = new Set()): Set<string> {
  if (rule === undefined) return out;
  for (const [name, part] of Object.entries(rule.parts ?? {})) {
    out.add(name);
    partsOf(part, out);
  }
  for (const body of Object.values(rule.choose?.values ?? {})) partsOf(body, out);
  return out;
}

/**
 * Says which recipe stands in for each use. A shadcn/ui module matches the recipe that names the same file. A MUI component
 * matches by its name. A part of a component, such as `DialogTitle` or `DropdownMenuItem`, goes with the recipe of the whole.
 */
export function matchUses(uses: readonly LibraryUse[], matches: readonly RecipeMatch[]): SwapEntry[] {
  return uses.map(use => {
    const same = matches.filter(m => m.library === use.library);
    const byModule = use.library === 'shadcn' ? same.filter(m => shadcnFile(m.importFrom) === shadcnFile(use.module)) : [];
    const byName = same.filter(m => m.component === use.name);
    const byPart = same.filter(m => use.name.startsWith(m.component) && use.name !== m.component);
    // Two recipes may name one component: a set of looks, and the rule that rewrites it. The one with the rule is used.
    const first = [byModule, byName, byPart].find(list => list.length > 0);
    const found = first?.find(m => m.swap !== undefined) ?? first?.[0];
    if (found === undefined) return { use };
    const whole = byModule.length > 0 ? byModule.filter(m => m.component === use.name) : byName;
    const exact = whole.find(m => m.swap !== undefined) ?? whole[0];
    const part = exact === undefined && partsOf(found.swap).has(use.name);
    return { use, recipe: found.recipe, measured: found.measured, ...(found.card === true ? { card: true } : {}), ...(part ? { part: true } : {}), ...(exact !== undefined && exact.component === use.name && exact.swap !== undefined ? { swap: exact.swap } : {}) };
  });
}

/** The code of a to-do item that is a library component to swap for a recipe or atom. */
export const SWAP = 'swap';

/** Whether a rule rewrites anything, or only says why the component stays. */
const rewrites = (rule: SwapRule | undefined): boolean => rule !== undefined && rule.leave === undefined;

/**
 * To-do items: one for each recipe with uses to swap, and one for the uses no recipe covers. Most uses first. A recipe covers a use
 * when it has a card to register, or a rule that rewrites it. One that only says why a component stays covers nothing.
 */
export function swapTodo(entries: readonly SwapEntry[]): TodoItem[] {
  const by = new Map<string, SwapEntry[]>();
  for (const entry of entries) {
    const covered = entry.recipe !== undefined && (entry.card === true || rewrites(entry.swap) || entry.part === true);
    const key = covered ? (entry.recipe as string) : '';
    by.set(key, [...(by.get(key) ?? []), entry]);
  }
  const items: TodoItem[] = [];
  for (const [recipe, list] of by) {
    const names = [...new Set(list.map(e => `${e.use.name} (${e.use.library === 'shadcn' ? 'shadcn/ui' : 'MUI'})`))].join(', ');
    const where = [...new Set(list.map(e => e.use.file))];
    // A component a recipe will not rewrite in JSX says why, and the to-do says it too.
    const stays = [...new Set(list.map(e => e.swap?.leave).filter((r): r is string => r !== undefined))];
    const why = stays.length === 0 ? '' : ` Not rewritten by the swap: ${stays.join(' ')}`;
    const place = list.slice(0, 5).map(e => ({ file: e.use.file, line: 1, what: `Imports ${e.use.name} from ${e.use.module}.` }));
    const card = list.some(e => e.card === true);
    const many = list.length === 1;
    const message =
      recipe === ''
        ? `${names} ${many ? 'has' : 'have'} no recipe yet.`
        : card
          ? `${names} can be swapped for the recipe "${recipe}".${list.some(e => e.measured === true) ? '' : ' Its likeness was not measured yet.'}`
          : `${names} can be rewritten as atoms by migrate swap.`;
    const fix =
      recipe === ''
        ? `Find the job each does with find. Use a shared block if one does it, or add a recipe for it.${why}`
        : card
          ? `Register the recipe "${recipe}" (recipes/${recipe}) and use it where these components are used. Their settings are in the recipe's recipe.json. Classes or sx written straight on a use stay as findings.${why}`
          : `Run migrate swap. There is nothing to register. A use it leaves alone says why.${why}`;
    items.push({ code: SWAP, severity: 'warning', message, fix, where, clears: list.length, findings: place });
  }
  return items.sort((a, b) => b.clears - a.clears || a.message.localeCompare(b.message));
}

/** A `useState` in a file that uses library components, holding an open or selected value. */
export interface LocalValue {
  readonly file: string;
  readonly line: number;
  readonly name: string;
  /** The key drafted for it: the file's name and the value's name, in plain lower-case words. A person confirms it. */
  readonly key: string;
}

const HELD = /\b(?:const|let)\s*\[\s*([A-Za-z_$][\w$]*)\s*,\s*set[A-Z][\w$]*\s*\]\s*=\s*(?:React\.)?useState\b/g;
const OPEN_OR_SELECTED = /open|select|check|expand|active|current|value|visible|tab/i;
const words = (text: string): string =>
  text
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** The open or selected values a file keeps in local state, when it also uses a library component. The key is a draft, never written. */
export function localValuesIn(file: string, source: string): LocalValue[] {
  if (libraryUsesIn(file, source).length === 0) return [];
  const out: LocalValue[] = [];
  HELD.lastIndex = 0;
  for (let m = HELD.exec(source); m !== null; m = HELD.exec(source)) {
    const name = m[1] ?? '';
    if (!OPEN_OR_SELECTED.test(name)) continue;
    const base = (file.split('/').pop() ?? file).replace(/\.[jt]sx?$/, '');
    out.push({ file, line: source.slice(0, m.index).split('\n').length, name, key: `${words(base)}.${words(name)}` });
  }
  return out;
}

/** A to-do item for the local values drafted as state keys. Nothing is changed in the site: a person confirms each key. */
export function stateTodo(values: readonly LocalValue[]): TodoItem[] {
  if (values.length === 0) return [];
  return [
    {
      code: 'state',
      severity: 'warning',
      message: `${values.length} open or selected value${values.length === 1 ? ' is' : 's are'} kept in local state beside a library component: ${values.slice(0, 5).map(v => `${v.name} in ${v.file} as the key "${v.key}"`).join(', ')}${values.length > 5 ? ` and ${values.length - 5} more` : ''}.`,
      fix: 'Confirm each key, register it as UI-only state, and read and set the value by that key where the recipe is used. Each key is a draft: nothing is written for you.',
      where: [...new Set(values.map(v => v.file))],
      clears: values.length,
      findings: values.slice(0, 5).map(v => ({ file: v.file, line: v.line, what: `Holds ${v.name} in useState. Drafted key: ${v.key}.` })),
    },
  ];
}
