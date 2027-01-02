/**
 * Finds where a site uses the components of a library, and which recipe or atom stands in for each.
 * The mapping is data: the `matches` of every recipe's recipe.json. A recipe for a new component, or a new library, needs no change here.
 * Only names are matched. Nothing about how a library looks is read from here: a site's own theme is its own.
 */
import { importsIn } from './imports.ts';
import type { Import } from './imports.ts';
import { packageOf, shadcnFile } from './recipe-matches.ts';
import type { RecipeMatch } from './recipe-matches.ts';
import { partsOf } from './swap-rule.ts';
import type { SwapRule } from './swap-rule.ts';
import type { TodoItem } from './todo.ts';

export { readMatches } from './recipe-matches.ts';
export type { RecipeMatch } from './recipe-matches.ts';
export { partsOf, readSwapRule } from './swap-rule.ts';
export type { SwapAttribute, SwapRule } from './swap-rule.ts';

/** One component a file takes from a library. */
export interface LibraryUse {
  readonly file: string;
  /** What a recipe calls the library, such as `shadcn` or `mui`. */
  readonly library: string;
  /** The library's name as a person reads it. */
  readonly libraryName: string;
  /** The module it comes from, as written. Empty for an element in a template. */
  readonly module: string;
  /** The package of the module. Left out for a file of shadcn/ui, which is the site's own. */
  readonly package?: string;
  /** The library's own name for it, with a dot for a member, such as `Tabs.List`. */
  readonly name: string;
  /** What the file writes for it, where an alias, a default import or a whole module gives it another name. */
  readonly local?: string;
  /** The element it is in a template, such as `x-button`. */
  readonly tag?: string;
  /** The line it is first used on. Known only in a template. */
  readonly line?: number;
}

/** The one package known with no recipe, so that a site on it is told what has none. */
const MUI = '@mui/material';
const GIVEN_NAMES: ReadonlyMap<string, string> = new Map([['shadcn', 'shadcn/ui'], ['mui', 'MUI']]);
/** The library's name as a person reads it. */
export const nameOf = (match: Pick<RecipeMatch, 'library' | 'libraryName'>): string => match.libraryName ?? GIVEN_NAMES.get(match.library) ?? match.library;
/** Whether a recipe's library is one of the two with no need to be named in a report. */
export const isUsual = (library: string): boolean => GIVEN_NAMES.has(library);
/** Whether a use is of shadcn/ui or of MUI's own package, whose parts, theme and files this tool has rules for. Any other is held to the careful rule. */
export const isGiven = (use: LibraryUse): boolean => use.package === undefined || use.package === MUI;

/** What the recipes say about one package. */
interface Known {
  readonly matches: readonly RecipeMatch[];
  /** Every component and part named for it. */
  readonly names: ReadonlySet<string>;
}
const KNOWN = new WeakMap<readonly RecipeMatch[], ReadonlyMap<string, Known>>();

/** The packages the recipes name, with what they say about each. Worked out once for a list of matches. */
function packagesOf(matches: readonly RecipeMatch[]): ReadonlyMap<string, Known> {
  const before = KNOWN.get(matches);
  if (before !== undefined) return before;
  const by = new Map<string, { matches: RecipeMatch[]; names: Set<string> }>();
  for (const match of matches) {
    const name = match.library === 'shadcn' ? undefined : packageOf(match.importFrom);
    if (name === undefined) continue;
    const known = by.get(name) ?? { matches: [], names: new Set<string>() };
    by.set(name, known);
    known.matches.push(match);
    known.names.add(match.component);
    partsOf(match.swap, known.names);
  }
  KNOWN.set(matches, by);
  return by;
}

/** `date-picker`, `DatePicker` and `date_picker` are one name. */
const squash = (name: string): string => name.replace(/[-_]/g, '').toLowerCase();
const stem = (name: string): string => name.split('.')[0] as string;
/** The last part of a module that says something: `button` of `x/es/button/index.js`. */
const lastOf = (module: string): string => module.replace(/\.[cm]?js$/, '').replace(/\/index$/, '').split('/').pop() as string;
/** Folders a package is built into, or keeps its components in. They say nothing about which component it is. */
const BUILT = new Set(['es', 'esm', 'cjs', 'lib', 'dist', 'build', 'src', 'components', 'index']);
/** Where in its package a module is, without the folders it is built into and the component's own file, and whether it had that file. */
function placeOf(module: string, names: readonly string[]): { readonly place: string; readonly own: boolean } {
  const parts = module.replace(/\.[cm]?js$/, '').split('/').slice(module.startsWith('@') ? 2 : 1).filter(part => !BUILT.has(part));
  const own = names.some(name => squash(stem(name)) === squash(parts.at(-1) ?? ''));
  return { place: (own ? parts.slice(0, -1) : parts).join('/'), own };
}
/** Whether two uses come from one place of a package, so that one may be a part of the other. `acme/icons` is another place than `acme`. */
export const samePlace = (a: LibraryUse, b: LibraryUse): boolean => a.module === b.module || placeOf(a.module, [a.name, b.name]).place === placeOf(b.module, [a.name, b.name]).place;
/**
 * How sure it is that a match speaks for the module a use is from: 2 when it names it, or names the package and the module is the
 * component's own file in it; 1 when only the place is the same; 0 for another path, which may give another component the same name.
 */
export function standsFor(use: LibraryUse, match: RecipeMatch): 0 | 1 | 2 {
  if (use.package === undefined || use.package === MUI || match.importFrom === use.module) return 2;
  const names = [match.component, use.name];
  const from = placeOf(use.module, names);
  return from.place !== placeOf(match.importFrom, names).place ? 0 : from.own ? 2 : 1;
}
/** A name a component may have. Hooks, helpers and constants are none, unless a recipe names one. */
const isComponent = (name: string): boolean => /^[A-Z]/.test(name) && !/^[A-Z][A-Z0-9_]+$/.test(name);

/** The names a file writes as elements, read from its text. A name in angle brackets may also be a type's argument. */
const tagsIn = (source: string): Set<string> => new Set([...source.matchAll(/<([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)(?=[\s/<>])/g)].map(m => m[1] as string));
/** The members among them, such as `Tabs.List`, by the name in front of the first dot. */
function membersOf(tags: ReadonlySet<string>): ReadonlyMap<string, ReadonlySet<string>> {
  const out = new Map<string, Set<string>>();
  for (const tag of tags) {
    const dot = tag.indexOf('.');
    if (dot < 0) continue;
    const of = out.get(tag.slice(0, dot)) ?? new Set<string>();
    of.add(tag.slice(dot + 1));
    out.set(tag.slice(0, dot), of);
  }
  return out;
}

/** What a parser read of a file, where one did. */
export interface ReadSource {
  readonly imports: readonly Import[];
  /** The names it writes as elements. */
  readonly tags?: ReadonlySet<string>;
}
/** Whether a file's text names anything the recipes speak of, so that no other is parsed. */
export function mayUse(source: string, matches: readonly RecipeMatch[]): boolean {
  return source.includes('<') && (source.includes('components/ui/') || source.includes(MUI) || [...packagesOf(matches).keys()].some(name => source.includes(name)));
}

/** The library's name for a member of a whole module: `Button` of `<Acme.Button>`, or `Dialog.Root` of `<Dialog.Root>` where the module is the dialog. */
function memberOf(known: Known, module: string, whole: string, member: string): string {
  if (known.names.has(member)) return member;
  const named = (matches: readonly RecipeMatch[]): string[] => [...new Set(matches.flatMap(m => [m.component, ...partsOf(m.swap)]))].filter(name => name === `${stem(name)}.${member}`);
  const near = named(known.matches.filter(m => m.importFrom === module));
  const all = near.length > 0 ? near : named(known.matches);
  const one = all.length === 1 ? all[0] : all.find(name => squash(stem(name)) === squash(lastOf(module))) ?? all.find(name => stem(name) === whole);
  return one ?? member;
}

/**
 * The library components one source file imports. shadcn/ui is a file under `components/ui/`, whatever alias stands in front. Any
 * other library is a package, or a path inside one, that a recipe names. The file's text is read, unless a parser already did.
 */
export function libraryUsesIn(file: string, source: string, matches: readonly RecipeMatch[] = [], read?: ReadSource): LibraryUse[] {
  const out: LibraryUse[] = [];
  const packages = packagesOf(matches);
  let tags: ReadonlySet<string> | undefined;
  let members: ReadonlyMap<string, ReadonlySet<string>> | undefined;
  for (const one of read?.imports ?? importsIn(source)) {
    const { module } = one;
    const from = packageOf(module);
    const given = shadcnFile(module) !== undefined ? 'shadcn' : from === MUI ? 'mui' : undefined;
    // Each name the file calls something by, with the library's name for it.
    const names = new Map<string, string>();
    if (given !== undefined) {
      for (const { local, name } of one.names) names.set(local, name);
      // `import Button from '@mui/material/Button'`: the default import is named by the module's last part.
      if (one.fallback !== undefined) names.set(one.fallback, given === 'mui' && module !== MUI ? (module.split('/').pop() ?? one.fallback) : one.fallback);
      for (const [local, name] of names) out.push({ file, library: given, libraryName: GIVEN_NAMES.get(given) as string, module, ...(given === 'mui' ? { package: MUI } : {}), name, ...(local === name ? {} : { local }) });
      continue;
    }
    const known = from === undefined ? undefined : packages.get(from);
    if (from === undefined || known === undefined || one.type || !one.plain) continue;
    const named = (name: string): string | undefined => [...known.names].map(stem).find(base => squash(base) === squash(name));
    for (const { local, name, type } of one.names) if (!type) names.set(local, name);
    if (one.fallback !== undefined) {
      const last = lastOf(module);
      const name = module === from ? ([...known.names].map(stem).find(base => base === one.fallback) ?? named(last) ?? one.fallback) : (named(last) ?? last);
      names.set(one.fallback, name);
    }
    tags ??= read?.tags ?? tagsIn(source);
    members ??= membersOf(tags);
    const found = new Map<string, string>();
    for (const [local, name] of names) {
      const inside = members.get(local) ?? new Set<string>();
      for (const member of inside) found.set(`${local}.${member}`, `${name}.${member}`);
      // A name used only for its members, as in `<Accordion.Root>`, is no component itself.
      if (inside.size === 0 || tags.has(local)) found.set(local, name);
    }
    if (one.whole !== undefined) for (const member of members.get(one.whole) ?? []) found.set(`${one.whole}.${member}`, memberOf(known, module, one.whole, member));
    for (const [local, name] of found) {
      if (!known.names.has(name) && !isComponent(name)) continue;
      const first = known.matches.find(m => m.component === name && m.importFrom === module) ?? known.matches.find(m => m.component === name) ?? (known.matches[0] as RecipeMatch);
      out.push({ file, library: first.library, libraryName: nameOf(first), module, package: from, name, ...(local === name ? {} : { local }) });
    }
  }
  return out;
}

/** A use and the recipe that stands in for it, if one does. */
export interface SwapEntry {
  readonly use: LibraryUse;
  readonly recipe?: string;
  /** The recipe's folder, from the recipes folder. */
  readonly folder?: string;
  /** The library the recipe names, which may be another than the use's where two share a package. */
  readonly library?: string;
  readonly libraryName?: string;
  readonly measured?: boolean;
  /** How this use is rewritten, when its match carries a rule and the use is the component itself (not a part of it). */
  readonly swap?: SwapRule;
  /** A part of a component its recipe's rule rewrites with the whole, so it has no rule of its own. */
  readonly part?: boolean;
  /** Whether the recipe has a card a site can register. */
  readonly card?: boolean;
  /** A recipe that names the component at another path of the package. Whether it is the same one, a person says. */
  readonly elsewhere?: { readonly recipe: string; readonly importFrom: string };
}

/** Whether a name is that of a part by how it is written: `DialogTitle` or `Dialog.Title` of `Dialog`, and never `Table` of `Tab`. */
function startsAs(name: string, component: string): boolean {
  const base = component.includes('.') ? `${stem(component)}.` : component;
  return name !== component && name.startsWith(base) && (component.includes('.') || /^[A-Z0-9.]/.test(name.slice(base.length)));
}

/** The matches that speak for the package a use is from. Two libraries may share one package, so the package decides, and then the name. */
export function matchesFor(use: LibraryUse, matches: readonly RecipeMatch[]): RecipeMatch[] {
  if (use.tag !== undefined) return matches.filter(m => m.tag === use.tag);
  if (use.library === 'shadcn' && use.package === undefined) return matches.filter(m => m.library === 'shadcn' && m.tag === undefined);
  const same = (packagesOf(matches).get(use.package ?? '')?.matches ?? []) as readonly RecipeMatch[];
  const first = (m: RecipeMatch): number => (use.package === MUI ? Number(m.library !== 'mui') : Number(m.importFrom !== use.module));
  return [...same].sort((a, b) => first(a) - first(b));
}

/**
 * Says which recipe stands in for each use. A shadcn/ui module matches the recipe that names the same file. Any other component
 * matches by its package, its path in it and its name. A part of a component, such as `DialogTitle` or `Tabs.List`, goes with the recipe of the whole.
 */
export function matchUses(uses: readonly LibraryUse[], matches: readonly RecipeMatch[]): SwapEntry[] {
  return uses.map(use => {
    const same = matchesFor(use, matches);
    const byModule = use.tag !== undefined ? same : use.package === undefined ? same.filter(m => shadcnFile(m.importFrom) === shadcnFile(use.module)) : [];
    const byName = same.filter(m => m.component === use.name);
    const careful = use.package !== undefined && use.package !== MUI;
    const partOf = (from: readonly RecipeMatch[]): readonly RecipeMatch[] =>
      careful
        ? [from.filter(m => partsOf(m.swap).has(use.name)), from.filter(m => startsAs(use.name, m.component)).sort((a, b) => b.component.length - a.component.length)].find(list => list.length > 0) ?? []
        : from.filter(m => use.name.startsWith(m.component) && use.name !== m.component);
    // In a package, a match that names the use's own path speaks first, then one for the same component by another way in.
    const near = (test: (m: RecipeMatch) => boolean): (readonly RecipeMatch[])[] => [byName.filter(test), partOf(same.filter(test))];
    const lists = careful ? [...near(m => m.importFrom === use.module), ...near(m => standsFor(use, m) === 2), ...near(m => standsFor(use, m) === 1)] : [byModule, byName, partOf(same)];
    // Two recipes may name one component: a set of looks, and the rule that rewrites it. The one with the rule is used.
    const first = lists.find(list => list.length > 0);
    const found = first?.find(m => m.swap !== undefined) ?? first?.[0];
    const sure = found !== undefined && standsFor(use, found) === 2;
    const other = sure ? undefined : byName.find(m => m.swap !== undefined) ?? byName[0];
    const elsewhere = other === undefined ? {} : { elsewhere: { recipe: other.recipe, importFrom: other.importFrom } };
    if (found === undefined) return { use, ...elsewhere };
    const whole = careful ? (first ?? []).filter(m => m.component === use.name) : byModule.length > 0 ? byModule.filter(m => m.component === use.name) : byName;
    const exact = whole.find(m => m.swap !== undefined) ?? whole[0];
    const part = sure && exact === undefined && partsOf(found.swap).has(use.name);
    return { use, recipe: found.recipe, ...(found.folder === undefined ? {} : { folder: found.folder }), library: found.library, libraryName: nameOf(found), measured: found.measured, ...(found.card === true ? { card: true } : {}), ...(part ? { part: true } : {}), ...elsewhere, ...(sure && exact !== undefined && exact.component === use.name && exact.swap !== undefined ? { swap: exact.swap } : {}) };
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
    const key = covered ? (entry.folder ?? (entry.recipe as string)) : '';
    by.set(key, [...(by.get(key) ?? []), entry]);
  }
  const items: TodoItem[] = [];
  for (const [folder, list] of by) {
    const recipe = folder === '' ? '' : (list[0]?.recipe as string);
    const names = [...new Set(list.map(e => `${e.use.name} (${e.libraryName ?? e.use.libraryName})`))].join(', ');
    const where = [...new Set(list.map(e => e.use.file))];
    // A component a recipe will not rewrite in JSX says why, and the to-do says it too.
    const stays = [...new Set(list.map(e => e.swap?.leave).filter((r): r is string => r !== undefined))];
    const why = stays.length === 0 ? '' : ` Not rewritten by the swap: ${stays.join(' ')}`;
    const others = [...new Set(list.map(e => (e.elsewhere === undefined ? '' : ` The recipe "${e.elsewhere.recipe}" stands for ${e.use.name} of ${e.elsewhere.importFrom}, and not of ${e.use.module}. Use it only if this is the same component.`)))].join('');
    const place = list.slice(0, 5).map(e => (e.use.tag === undefined ? { file: e.use.file, line: 1, what: `Imports ${e.use.name} from ${e.use.module}.` } : { file: e.use.file, line: e.use.line ?? 1, what: `Writes <${e.use.tag}>.` }));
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
        ? `Find the job each does with find. Use a shared block if one does it, or add a recipe for it.${others}${why}`
        : card
          ? `Register the recipe "${recipe}" (recipes/${folder}) and use it where these components are used. Their settings are in the recipe's recipe.json. Classes or sx written straight on a use stay as findings.${why}`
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
export function localValuesIn(file: string, source: string, matches: readonly RecipeMatch[] = []): LocalValue[] {
  if (libraryUsesIn(file, source, matches).length === 0) return [];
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
