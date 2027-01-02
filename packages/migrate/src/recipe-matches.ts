/**
 * Reads a recipes folder: what each `recipe.json` says it matches in a component library. What a library is, is this data, so a
 * recipe for a new one needs no change here (0285). The folder is not trusted: only plain names are read, no path leaves it,
 * and what is refused says why, which `migrate recipes` shows.
 */
import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { projectFile } from './project.ts';
import { isRecord, swapRuleOrWhy } from './swap-rule.ts';
import type { SwapRule } from './swap-rule.ts';

/** One library component a recipe says it stands in for. */
export interface RecipeMatch {
  readonly recipe: string;
  /** The recipe's folder, from the recipes folder, with forward slashes: `dialog`, or `acme/dialog`. */
  readonly folder?: string;
  /** What the recipe calls the library, such as `shadcn` or `mui`. */
  readonly library: string;
  /** The library's name as a person reads it, when the recipe gives one. */
  readonly libraryName?: string;
  /** The component by the library's own name, which may be a member, such as `Accordion.Root`. */
  readonly component: string;
  /** The module it is imported from. Empty for a match by tag. */
  readonly importFrom: string;
  /** The element it is written as in a template, such as `x-button`, in place of an import. */
  readonly tag?: string;
  /** Whether the parity work measured it against the recipe. */
  readonly measured: boolean;
  /** How the component is rewritten as the recipe's atom, when the recipe says. Read only when every part of it is plain. */
  readonly swap?: SwapRule;
  /** Whether the recipe has a card a site can register. One with none only says how the swap goes. */
  readonly card?: boolean;
  /** Whether that card is a set of looks (0063), which adds to an atom and is no stand-in for it. */
  readonly looks?: boolean;
}

/** One recipe's folder, as read. */
export interface RecipeFolder {
  /** From the recipes folder, with forward slashes. */
  readonly folder: string;
  readonly name: string;
  /** What `recipe.json` holds, or undefined when it could not be read. */
  readonly data?: Readonly<Record<string, unknown>>;
  /** Why it could not be read. */
  readonly why?: string;
  readonly card: boolean;
  /** The main card is a set of looks. */
  readonly looks: boolean;
  /** Something in it that is passed over, and why. */
  readonly note?: string;
  /** The `variants` of its card. */
  readonly variants?: unknown;
}

const FOLDER = /^[A-Za-z0-9@_][\w@.-]*$/;
const NAME = /^[A-Za-z0-9][\w-]*$/;
const LIBRARY = /^[\w@][\w @./+&-]{0,59}$/;
const COMPONENT = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)*$/;
/** A package on npm, or a path inside one. */
const MODULE = /^(?:@[\w-][\w.-]*\/)?[A-Za-z0-9_][\w.-]*(?:\/[\w.-]+)*$/;
const TAG = /^[a-z][a-z0-9]*(?:(?:-|\.|::?)[a-z0-9]+)+$/;
const MOST_LONG = 120;

/** The file of shadcn/ui that a module names: any path that ends in `components/ui/<file>`. */
export const shadcnFile = (module: string): string | undefined => /(?:^|\/)components\/ui\/([\w-]+)$/.exec(module)?.[1];

/** The package a module is in, or undefined when it is a file of the site's own: a relative path or a usual alias. */
export function packageOf(module: string): string | undefined {
  if (!MODULE.test(module) || module.split('/').includes('..')) return undefined;
  const parts = module.split('/');
  return module.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** The JSON of a file inside the recipes folder, never one a link leads out to. */
function jsonAt(root: string, path: string): unknown {
  const file = projectFile(root, path);
  if (file === undefined) throw new Error('is a link out of the recipes folder');
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error('is not JSON');
  }
}

/** The folders in a folder, and the links. A link is never followed: it may lead anywhere. */
const foldersIn = (path: string): { name: string; link: boolean }[] =>
  readdirSync(path, { withFileTypes: true })
    .filter(entry => (entry.isDirectory() || entry.isSymbolicLink()) && !entry.name.startsWith('.'))
    .map(entry => ({ name: entry.name, link: entry.isSymbolicLink() }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));

function readFolder(root: string, folder: string): RecipeFolder {
  const own = folder.split('/').pop() as string;
  const none = { folder, name: own, card: false, looks: false };
  if (!folder.split('/').every(part => FOLDER.test(part))) return { ...none, why: 'its folder has a name that is not plain' };
  let data: unknown;
  try {
    data = jsonAt(root, `${folder}/recipe.json`);
  } catch (error) {
    return { ...none, why: `its recipe.json ${(error as Error).message}` };
  }
  if (!isRecord(data)) return { ...none, why: 'its recipe.json is not an object' };
  const name = typeof data['name'] === 'string' && NAME.test(data['name']) ? data['name'] : own;
  const blocks = join(root, folder, 'blocks');
  const first = [`${own}.json`, `${name}.json`];
  const there = lstatSync(blocks, { throwIfNoEntry: false });
  const found = there?.isDirectory() === true ? readdirSync(blocks, { withFileTypes: true }).filter(entry => entry.isFile() && entry.name.endsWith('.json')).map(entry => entry.name).sort() : [];
  const cards = [...new Set([...first.filter(file => found.includes(file)), ...found])];
  const variants = cards.map(file => {
    try {
      const card = jsonAt(root, `${folder}/blocks/${file}`);
      return isRecord(card) ? card['variants'] : undefined;
    } catch {
      return undefined;
    }
  });
  const held = variants.find(one => one !== undefined);
  return { folder, name, data, card: cards.length > 0, looks: variants[0] !== undefined, ...(there === undefined || there.isDirectory() ? {} : { note: 'Its "blocks" is not a real folder, so it has no card.' }), ...(held === undefined ? {} : { variants: held }) };
}

/** Every recipe of a folder: `<name>/recipe.json`, and one level deeper, `<library>/<name>/recipe.json`. */
export function readRecipeFolders(root: string): RecipeFolder[] {
  if (statSync(root, { throwIfNoEntry: false })?.isDirectory() !== true) return [];
  const has = (folder: string): boolean => existsSync(join(root, folder, 'recipe.json'));
  const read = (folder: string, link: boolean): RecipeFolder => (link ? { folder, name: folder.split('/').pop() as string, card: false, looks: false, why: 'its folder is a link' } : readFolder(root, folder));
  return foldersIn(root).flatMap(({ name, link }) => {
    if (has(name)) return [read(name, link)];
    return link ? [] : foldersIn(join(root, name)).flatMap(inner => (has(`${name}/${inner.name}`) ? [read(`${name}/${inner.name}`, inner.link)] : []));
  });
}

/** A recipe of code a site adds (0096). Its matches name packages and no component, and are not for this tool. */
export const isCode = (recipe: RecipeFolder): boolean => recipe.data?.['kind'] === 'api' || recipe.data?.['kind'] === 'sign-in';

/** One match as the tool reads it, or why it ignores it. A match whose `swap` is refused is still read, without the rule. */
export function readMatch(recipe: RecipeFolder, raw: unknown): { readonly match: RecipeMatch; readonly refused?: string } | { readonly why: string } {
  if (!isRecord(raw)) return { why: 'it is not an object' };
  const { library, libraryName, component, importFrom, tag, swap } = raw;
  const text = (value: unknown, like: RegExp): value is string => typeof value === 'string' && value.length <= MOST_LONG && like.test(value);
  if (library === undefined) return { why: 'it has no "library"' };
  if (!text(library, LIBRARY)) return { why: '"library" is not a plain name' };
  if (component === undefined) return { why: 'it has no "component"' };
  if (!text(component, COMPONENT)) return { why: '"component" is not the plain name of one component, such as "Button" or "Tabs.List"' };
  if (libraryName !== undefined && !text(libraryName, LIBRARY)) return { why: '"libraryName" is not a plain name' };
  if (importFrom === undefined && tag === undefined) return { why: 'it has no "importFrom" and no "tag"' };
  if (importFrom !== undefined && tag !== undefined) return { why: 'it has both "importFrom" and "tag". Write a match for each' };
  if (tag !== undefined && !text(tag, TAG)) return { why: '"tag" is not the plain name of an element with a hyphen or a colon in it, such as "x-button"' };
  if (importFrom !== undefined) {
    if (typeof importFrom !== 'string' || importFrom.length > MOST_LONG) return { why: '"importFrom" is not the name of a module' };
    const file = shadcnFile(importFrom) !== undefined;
    if (library === 'shadcn' && !file) return { why: '"importFrom" is not a file under components/ui/, which is how a shadcn/ui component is found' };
    if (library !== 'shadcn' && (file || packageOf(importFrom) === undefined)) return { why: '"importFrom" is a file of a site, not a package or a path inside one' };
  }
  const read = swap === undefined ? undefined : tag !== undefined ? { why: 'a match by "tag" is only a to-do item, so its "swap" is never used' } : swapRuleOrWhy(swap, recipe.variants);
  return {
    match: {
      card: recipe.card,
      ...(recipe.looks ? { looks: true } : {}),
      recipe: recipe.name,
      folder: recipe.folder,
      library,
      ...(libraryName === undefined ? {} : { libraryName }),
      component,
      importFrom: typeof importFrom === 'string' ? importFrom : '',
      ...(tag === undefined ? {} : { tag }),
      measured: raw['parity'] !== null && raw['parity'] !== undefined,
      ...(read !== undefined && 'rule' in read ? { swap: read.rule } : {}),
    },
    ...(read !== undefined && 'why' in read ? { refused: read.why } : {}),
  };
}

/** Every match of every recipe in a recipes folder. A recipe with no `matches` adds nothing. */
export function readMatches(recipes: string): RecipeMatch[] {
  return readRecipeFolders(recipes).flatMap(recipe => {
    const matches = recipe.data?.['matches'];
    if (!Array.isArray(matches) || isCode(recipe)) return [];
    return matches.flatMap(raw => {
      const read = readMatch(recipe, raw);
      return 'match' in read ? [read.match] : [];
    });
  });
}
