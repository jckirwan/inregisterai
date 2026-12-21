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
}

export interface SwapAttribute {
  /** The attribute written. */
  readonly to: string;
  /** For a prop given a string: each library value and the value written. A value not listed leaves the use alone. */
  readonly values?: Readonly<Record<string, string>>;
  /** For a prop that is only present or absent (`disabled`). */
  readonly flag?: boolean;
  /** The written value names a variant of this recipe's card. The variant's settings are written as attributes, since a bare element does not read a variant by name. */
  readonly variant?: boolean;
  /** For a variant: the settings each variant sets, read from the recipe's own card. */
  readonly looks?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** A number of the site's own theme spacing, written as the brand's space step of that size. Only `spacing` is known. */
  readonly scale?: 'spacing';
  /** The value written when the prop is absent, where the library's default look is not the atom's. */
  readonly whenAbsent?: string;
}

const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const ATTR = /^[a-z][\w-]*$/;
const VALUE = /^(?!__proto__$)[\w-]+$/;
const PROP = /^[A-Za-z][\w]*$/;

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

/** A swap rule read from a recipe, or undefined when any part of it is not a plain name. Nothing odd is ever written into code. */
export function readSwapRule(raw: unknown, variants?: unknown): SwapRule | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as { tag?: unknown; text?: unknown; attributes?: unknown; leave?: unknown; keep?: unknown; choose?: unknown };
  if (r.leave !== undefined) return typeof r.leave === 'string' && r.leave.length <= 300 && /^[^<>{}`\x00-\x1f\x7f]+$/.test(r.leave) ? { tag: '', attributes: {}, leave: r.leave } : undefined;
  let choose: SwapRule['choose'];
  if (r.choose !== undefined) {
    const c = r.choose as { prop?: unknown; values?: unknown; whenAbsent?: unknown };
    if (typeof c.prop !== 'string' || !PROP.test(c.prop) || typeof c.values !== 'object' || c.values === null) return undefined;
    if (c.whenAbsent !== undefined && (typeof c.whenAbsent !== 'string' || !VALUE.test(c.whenAbsent))) return undefined;
    const values: Record<string, SwapRule> = {};
    for (const [value, body] of Object.entries(c.values)) {
      const one = VALUE.test(value) ? readSwapRule(body, variants) : undefined;
      if (one === undefined || one.choose !== undefined || one.leave !== undefined) return undefined;
      values[value] = one;
    }
    if (typeof c.whenAbsent === 'string' && !Object.hasOwn(values, c.whenAbsent)) return undefined;
    choose = { prop: c.prop, values, ...(typeof c.whenAbsent === 'string' ? { whenAbsent: c.whenAbsent } : {}) };
  }
  if (typeof r.tag !== 'string' || !NAME.test(r.tag) || typeof r.attributes !== 'object' || r.attributes === null) return undefined;
  if (r.text !== undefined && (typeof r.text !== 'string' || !ATTR.test(r.text))) return undefined;
  const attributes: Record<string, SwapAttribute> = {};
  for (const [prop, a] of Object.entries(r.attributes as Record<string, unknown>)) {
    const one = a as { to?: unknown; values?: unknown; flag?: unknown; whenAbsent?: unknown; variant?: unknown; scale?: unknown };
    if (one.scale !== undefined && one.scale !== 'spacing') return undefined;
    if (!PROP.test(prop) || typeof one !== 'object' || one === null || typeof one.to !== 'string' || !ATTR.test(one.to)) return undefined;
    const values: Record<string, string> = {};
    if (one.values !== undefined) {
      if (typeof one.values !== 'object' || one.values === null) return undefined;
      for (const [from, to] of Object.entries(one.values)) {
        if (!VALUE.test(from) || typeof to !== 'string' || !VALUE.test(to)) return undefined;
        values[from] = to;
      }
    }
    if (one.whenAbsent !== undefined && (typeof one.whenAbsent !== 'string' || !VALUE.test(one.whenAbsent))) return undefined;
    const looks = one.variant === true ? looksOf(variants, [...Object.values(values), ...(typeof one.whenAbsent === 'string' ? [one.whenAbsent] : [])]) : undefined;
    if (one.variant === true && looks === undefined) return undefined;
    attributes[prop] = { to: one.to, ...(looks === undefined ? {} : { variant: true, looks }), ...(one.scale === 'spacing' ? { scale: 'spacing' as const } : {}), ...(one.values === undefined ? {} : { values }), ...(one.flag === true ? { flag: true } : {}), ...(typeof one.whenAbsent === 'string' ? { whenAbsent: one.whenAbsent } : {}) };
  }
  return { tag: r.tag, ...(typeof r.text === 'string' ? { text: r.text } : {}), ...(r.keep === true ? { keep: true } : {}), ...(choose === undefined ? {} : { choose }), attributes };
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
      out.push({ recipe: typeof data.name === 'string' ? data.name : entry.name, library: match.library, component: match.component, importFrom: match.importFrom, measured: match.parity !== null && match.parity !== undefined, ...(readSwapRule(match.swap, variants) === undefined ? {} : { swap: readSwapRule(match.swap, variants) as SwapRule }) });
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
    const names = (m[2] ?? '').split(',').map(part => /^\s*(?:type\s+)?([\w$]+)/.exec(part)?.[1]).filter((n): n is string => n !== undefined && n !== 'type');
    // `import Button from '@mui/material/Button'`: the default import is named by the module's last part.
    if (m[1] !== undefined && library === 'mui' && module.includes('/', 1) && module !== '@mui/material') names.push(module.split('/').pop() ?? m[1]);
    else if (m[1] !== undefined) names.push(m[1]);
    for (const name of new Set(names)) out.push({ file, library, module, name });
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
    const found = [byModule, byName, byPart].find(list => list.length > 0)?.[0];
    if (found === undefined) return { use };
    const exact = byModule[0] ?? byName[0];
    return { use, recipe: found.recipe, measured: found.measured, ...(exact !== undefined && exact.component === use.name && exact.swap !== undefined ? { swap: exact.swap } : {}) };
  });
}

/** The code of a to-do item that is a library component to swap for a recipe or atom. */
export const SWAP = 'swap';

/** To-do items: one for each recipe with uses to swap, and one for the uses no recipe covers yet. Most uses first. */
export function swapTodo(entries: readonly SwapEntry[]): TodoItem[] {
  const by = new Map<string, SwapEntry[]>();
  for (const entry of entries) by.set(entry.recipe ?? '', [...(by.get(entry.recipe ?? '') ?? []), entry]);
  const items: TodoItem[] = [];
  for (const [recipe, list] of by) {
    const names = [...new Set(list.map(e => `${e.use.name} (${e.use.library === 'shadcn' ? 'shadcn/ui' : 'MUI'})`))].join(', ');
    const where = [...new Set(list.map(e => e.use.file))];
    const place = list.slice(0, 5).map(e => ({ file: e.use.file, line: 1, what: `Imports ${e.use.name} from ${e.use.module}.` }));
    items.push(
      recipe === ''
        ? {
            code: SWAP,
            severity: 'warning',
            message: `${names} ${list.length === 1 ? 'has' : 'have'} no recipe yet.`,
            fix: 'Find the job each does with find. Use a shared block if one does it, or add a recipe for it.',
            where,
            clears: list.length,
            findings: place,
          }
        : {
            code: SWAP,
            severity: 'warning',
            message: `${names} can be swapped for the recipe "${recipe}".${list.some(e => e.measured === true) ? '' : ' Its likeness was not measured yet.'}`,
            fix: `Register the recipe "${recipe}" (recipes/${recipe}) and use it where these components are used. Their settings are in the recipe's recipe.json. Classes or sx written straight on a use stay as findings.`,
            where,
            clears: list.length,
            findings: place,
          },
    );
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
