/**
 * Recipes (0062): every composition the product once shipped in its base is a recipe a site registers in its own block
 * registry. A recipe is a folder, `recipes/<name>/`, with the composition card in `blocks/<name>.json` and `recipe.json`:
 * what it matches in shadcn/ui, MUI or MUI X, how close it measured, and notes. The service reads them so `find` and `get`
 * can give one to an AI tool, which then registers it with `register`.
 */
import { ownValue } from '@inregister/definition';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** One library component a recipe stands in for, and what was measured against it in the parity harness. */
export interface RecipeMatch {
  readonly library: string;
  readonly component: string;
  readonly importFrom: string;
  /** The harness page the figures come from. */
  readonly page?: string;
  readonly props?: Readonly<Record<string, string>>;
  readonly events?: Readonly<Record<string, string>>;
  /** Null when the match has no harness page to measure. `reason` then says why. */
  readonly parity: { readonly visual: number; readonly visualOpen?: number; readonly behaviourDiffs: number; readonly gaps?: readonly string[] } | null;
  /** Why `parity` is null: what stops it being measured. */
  readonly reason?: string;
  /** Picture paths inside the recipe's folder: the library's, and InRegisterAi's. */
  readonly screenshots?: { readonly reference: string; readonly inregisterai: string };
}

/** What `recipe.json` holds. */
export interface RecipeFile {
  readonly name: string;
  readonly matches: readonly RecipeMatch[];
  /** The worst figures over the measured matches, or null when none was measured. */
  readonly parity: { readonly visual: number; readonly behaviourDiffs: number } | null;
  /** Why `parity` is null: what stops it being measured. */
  readonly reason?: string;
  readonly notes: string;
  /** Block cards of other recipes that this one is made with, by name. */
  readonly uses?: readonly string[];
  /** What a site writes around the blocks, in the shape `register` takes: owners of state, calls, a page, words and content. */
  readonly wiring?: Readonly<Record<string, unknown>>;
}

export interface Recipe extends RecipeFile {
  /** The card as written (the shorthand), ready to hand to `register` as a card. */
  readonly card: Record<string, unknown>;
  /** The card's own words about what it does. */
  readonly purpose: string;
  readonly aliases: readonly string[];
  /** Every other card to register with the main one: the rest of its folder, and what it `uses`. */
  readonly parts: readonly Record<string, unknown>[];
}

/** Reads every recipe under `dir`. A folder without a card or a `recipe.json` is skipped. */
export function loadRecipes(dir: string): Recipe[] {
  if (!existsSync(dir)) return [];
  // Every block card of every recipe, so one recipe can name a block that another holds.
  const cards = new Map<string, Record<string, unknown>>();
  const read = (file: string): Record<string, unknown> => JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  const own = new Map<string, string[]>();
  for (const folder of readdirSync(dir).sort()) {
    const blocks = join(dir, folder, 'blocks');
    if (!existsSync(blocks)) continue;
    const names = readdirSync(blocks).filter(file => file.endsWith('.json')).sort().map(file => file.slice(0, -'.json'.length));
    for (const name of names) cards.set(name, read(join(blocks, `${name}.json`)));
    own.set(folder, names);
  }
  // Other names on a variant set are for finding the recipe. The door takes none on a set, so what is handed out leaves them off.
  const toSend = (card: Record<string, unknown>): Record<string, unknown> => {
    if (card['kind'] !== 'variants') return card;
    const { aliases: _aliases, ...rest } = card;
    return rest;
  };
  const out: Recipe[] = [];
  for (const name of readdirSync(dir).sort()) {
    const meta = join(dir, name, 'recipe.json');
    const card = join(dir, name, 'blocks', `${name}.json`);
    if (!existsSync(meta) || !existsSync(card)) continue;
    const file = JSON.parse(readFileSync(meta, 'utf8')) as RecipeFile;
    const written = read(card);
    const others = [...new Set([...(own.get(name) ?? []), ...(file.uses ?? [])])].filter(one => one !== name);
    const parts: Record<string, unknown>[] = others.flatMap(one => { const held = cards.get(one); return held === undefined ? [] : [toSend(held)]; });
    out.push({ ...file, name, card: toSend(written), purpose: typeof written['purpose'] === 'string' ? written['purpose'] : '', aliases: Array.isArray(written['aliases']) ? (written['aliases'] as string[]) : [], parts });
  }
  return out;
}

/** Where a registry looks for recipes: beside its definition folder, inside it, or beside its library (a release). */
export function recipeFolders(root: string, library?: string): string[] {
  return [resolve(root, '..', 'recipes'), resolve(root, 'recipes'), ...(library === undefined ? [] : [resolve(root, library, '..', 'recipes')])];
}

const split = (text: string): string[] =>
  text
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(word => word !== '');

/** Recipes that fit a search, best first: by name, other name, the library component it matches, or its purpose. */
export function findRecipes(recipes: readonly Recipe[], query: string): Recipe[] {
  const wanted = split(query);
  if (wanted.length === 0) return [];
  const joined = wanted.join('-');
  const scored = recipes.map(recipe => {
    const names = [recipe.name, ...recipe.aliases];
    const components = recipe.matches.map(match => split(match.component).join('-'));
    const parts = new Set([...names.flatMap(split), ...components.flatMap(part => part.split('-'))]);
    const purpose = new Set(split(recipe.purpose));
    let score = 0;
    if (recipe.name === joined) score = 100;
    else if (names.includes(joined) || components.includes(joined)) score = 80;
    else {
      const shared = wanted.filter(word => parts.has(word)).length;
      score = shared === 0 ? 0 : 40 + (30 * shared) / wanted.length;
    }
    if (score === 0) score = (15 * wanted.filter(word => word.length >= 4 && purpose.has(word)).length) / wanted.length;
    return { recipe, score };
  });
  return scored
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.recipe.name.localeCompare(b.recipe.name))
    .slice(0, 6)
    .map(item => item.recipe);
}

const LIBRARY_NAMES: Readonly<Record<string, string>> = { shadcn: 'shadcn/ui', mui: 'MUI', 'mui-x': 'MUI X' };

/** The matches of a recipe in one line: `shadcn/ui Dialog (18% apart), MUI Dialog (not measured)`. */
export function matchLine(recipe: Recipe): string {
  if (recipe.matches.length === 0) return 'matches no shadcn/ui or MUI component';
  return recipe.matches.map(match => `${ownValue(LIBRARY_NAMES, match.library) ?? match.library} ${match.component}${match.parity === null ? ' (not measured)' : ` (${match.parity.visual}% apart, ${match.parity.behaviourDiffs} behaviour ${match.parity.behaviourDiffs === 1 ? 'difference' : 'differences'})`}`).join(', ');
}

/** The first sentence of a purpose, for a list. */
function firstSentence(text: string): string {
  const end = text.search(/\.(\s|$)/);
  return end === -1 ? text : text.slice(0, end + 1);
}

/** Recipe hits for `find`: one line each, saying whether the registry already has it. */
export function formatRecipes(found: readonly Recipe[], registered: (name: string) => boolean): string {
  if (found.length === 0) return '';
  const lines = found.map(recipe => `- ${recipe.name}${registered(recipe.name) ? ' (already registered here)' : ' (a recipe: not registered here)'}: ${firstSentence(recipe.purpose)} It ${matchLine(recipe)}.`);
  return `Recipes (a composition a site registers; get one by name to read it and register it):\n${lines.join('\n')}`;
}

/** One recipe in full for `get`: what it matches, how close, the card to register, and the call to make. */
export function formatRecipe(recipe: Recipe, registered: boolean): string {
  const matches = recipe.matches.map(match => {
    const figures = match.parity === null ? (match.reason === undefined ? 'not measured yet' : `not measured: ${match.reason}`) : `${match.parity.visual}% visual difference${match.parity.visualOpen === undefined ? '' : ` (${match.parity.visualOpen}% open)`}, ${match.parity.behaviourDiffs} behaviour differences${match.parity.gaps === undefined || match.parity.gaps.length === 0 ? '' : `, open gaps ${match.parity.gaps.join(', ')}`}`;
    const props = match.props === undefined ? [] : Object.entries(match.props).map(([from, to]) => `    ${from} -> ${to}`);
    return [`- ${ownValue(LIBRARY_NAMES, match.library) ?? match.library} ${match.component} (import from ${match.importFrom}): ${figures}.`, ...(props.length === 0 ? [] : ['  Settings:', ...props])].join('\n');
  });
  return [
    `${recipe.name}: a recipe${registered ? ', already registered in this registry' : ', not registered in this registry'}.`,
    recipe.purpose,
    recipe.matches.length === 0 ? 'It matches no shadcn/ui or MUI component.' : 'It matches:',
    ...matches,
    recipe.notes,
    registered ? 'To bring it up to date, send the card below again with register.' : 'To use it, send the card below with register, as one of "cards". It needs no code of its own.',
    'Card:',
    JSON.stringify(recipe.card, null, 2),
    ...(recipe.parts.length === 0 ? [] : ['It is made with these cards too. Send them in "cards" with it:', ...recipe.parts.map(part => JSON.stringify(part, null, 2))]),
    ...(recipe.wiring === undefined ? [] : ['Wiring: write these with your own names, in the same register call. The check refuses a piece left out and says how to add it.', JSON.stringify(recipe.wiring, null, 2)]),
  ].join('\n');
}
