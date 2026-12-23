/**
 * Recipes that are code (0096, which widens what 0062 calls a recipe): `kind: "api"`, a connector that registers a site's own tool into the contract, and
 * `kind: "sign-in"`, code for the site's server. A folder `recipes/api-<name>/` or `recipes/sign-in-<name>/` holds
 * `recipe.json`, `README.md` and the files it names. The registry reads them as text and gives them to an AI tool. It
 * never runs, imports or registers them: the site adds them to its own code.
 */
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import type { Stats } from 'node:fs';
import { isAbsolute, join } from 'node:path';

export type CodeKind = 'api' | 'sign-in';

/** A package a recipe works with, and the path a site imports it from. */
export interface CodeMatch {
  readonly library: string;
  readonly importFrom: string;
}

export interface CodeRecipe {
  readonly name: string;
  readonly kind: CodeKind;
  readonly purpose: string;
  readonly matches: readonly CodeMatch[];
  /** Why there is no parity figure: it draws nothing. */
  readonly reason: string;
  readonly notes?: string;
  readonly readme: string;
  /** Each file as written, with its path inside the recipe's folder. */
  readonly files: readonly { readonly path: string; readonly text: string }[];
}

const FIELDS: readonly string[] = ['name', 'kind', 'purpose', 'matches', 'parity', 'reason', 'files', 'notes'];
const MATCH_FIELDS: readonly string[] = ['library', 'importFrom'];
/** The most one file may be, and the most files a recipe may name, so one answer of `get` stays readable. */
const MOST_BYTES = 64 * 1024;
const MOST_FILES = 12;

const stats = (path: string): Stats | undefined => {
  try {
    return lstatSync(path);
  } catch {
    return undefined;
  }
};

/**
 * The text of one file of a recipe, or undefined. The path is relative, goes only downwards, and no step of it is a link,
 * so nothing outside the recipe's folder can be read through it.
 */
function textInside(folder: string, path: string): string | undefined {
  const steps = path.split('/');
  if (path === '' || isAbsolute(path) || path.includes('\\') || path.includes('\0') || steps.some(step => step === '' || step === '.' || step === '..')) return undefined;
  let at = folder;
  for (const [index, step] of steps.entries()) {
    at = join(at, step);
    const found = stats(at);
    if (found === undefined || found.isSymbolicLink()) return undefined;
    if (index < steps.length - 1 ? !found.isDirectory() : !found.isFile() || found.size > MOST_BYTES) return undefined;
  }
  return readFileSync(at, 'utf8');
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const parsed = (text: string | undefined): Record<string, unknown> | undefined => {
  try {
    const value: unknown = JSON.parse(text ?? '');
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
};

/** Reads one recipe folder of kind api or sign-in, or says everything that is wrong with it. */
export function readCodeRecipe(folder: string): { readonly recipe: CodeRecipe } | { readonly problems: readonly string[] } {
  const file = parsed(textInside(folder, 'recipe.json'));
  if (file === undefined) return { problems: ['recipe.json is missing, is a link or is not a JSON object'] };
  const problems: string[] = [];
  const name = folder.split(/[\\/]/).filter(step => step !== '').at(-1) ?? '';
  const { kind, purpose, reason, notes, matches, files } = file;
  if (kind !== 'api' && kind !== 'sign-in') return { problems: ['kind must be "api" or "sign-in"'] };
  for (const key of Object.keys(file)) if (!FIELDS.includes(key)) problems.push(`"${key}" is not a field of this kind of recipe`);
  if (file['name'] !== name || !new RegExp(`^${kind}(-[a-z0-9]+)+$`).test(name)) problems.push(`name must be the folder's name and start with "${kind}-"`);
  if (!isText(purpose)) problems.push('purpose must say what it does');
  if (file['parity'] !== null) problems.push('parity must be null: it draws nothing');
  if (!isText(reason)) problems.push('reason must say why there is no parity');
  if (notes !== undefined && typeof notes !== 'string') problems.push('notes must be text');
  if (!Array.isArray(matches) || !matches.every(match => isRecord(match) && isText(match['library']) && isText(match['importFrom']) && Object.keys(match).every(key => MATCH_FIELDS.includes(key)))) {
    problems.push('matches must be a list of { "library", "importFrom" }');
  }
  const readme = textInside(folder, 'README.md');
  if (readme === undefined) problems.push('README.md is missing, is a link or is too large');
  const read: { path: string; text: string }[] = [];
  if (!Array.isArray(files) || files.length === 0 || files.length > MOST_FILES) problems.push(`files must name from 1 to ${MOST_FILES} files`);
  else {
    for (const path of files as readonly unknown[]) {
      const text = typeof path === 'string' && !/\.(test|spec)\./.test(path) ? textInside(folder, path) : undefined;
      if (typeof path === 'string' && text !== undefined) read.push({ path, text });
      else problems.push(`files: ${JSON.stringify(path)} is not a file of at most 64 KB inside this folder (no "..", no absolute path, no link, no test)`);
    }
  }
  if (problems.length > 0) return { problems };
  return { recipe: { name, kind, purpose: purpose as string, matches: matches as CodeMatch[], reason: reason as string, ...(typeof notes === 'string' ? { notes } : {}), readme: readme as string, files: read } };
}

/** Every api and sign-in recipe under `dir`. One that does not hold to its shape is not offered. */
export function loadCodeRecipes(dir: string): CodeRecipe[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^(api|sign-in)-/.test(entry.name))
    .map(entry => readCodeRecipe(join(dir, entry.name)))
    .flatMap(read => ('recipe' in read ? [read.recipe] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const words = (text: string): string[] =>
  text
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(word => word !== '');

/** Words too plain to point at one recipe: a search for a block often holds them. */
const PLAIN = new Set(
  'a an and api app auth backend button call calls client common core data download field for form from http in js link list log menu my node of on page query react send sends server sign site state store table the to toolkit ts use user visitor with your'.split(' '),
);
const SIGN_IN = /\b(sign[\s-]?(in|on)|log[\s-]?(in|on)|sso|auth|authentication)\b/i;
const BACKEND = /\b(connectors?|backend|api)\b/i;

/**
 * Api and sign-in recipes that fit a search, best first: by name, by a library it works with, or by plain need
 * ("sign in with Microsoft"). A search for a block names none of them.
 */
export function findCodeRecipes(recipes: readonly CodeRecipe[], query: string): CodeRecipe[] {
  const wanted = words(query);
  if (wanted.length === 0) return [];
  const has = (word: string): boolean => wanted.includes(word);
  const telling = (word: string): boolean => !PLAIN.has(word) && has(word);
  return recipes
    .map(recipe => {
      const own = words(recipe.name.slice(recipe.kind.length + 1));
      let score = 0;
      if (recipe.name === wanted.join('-')) score = 100;
      else if (own.every(has) || own.some(telling) || recipe.matches.some(match => words(match.library).map(word => word.replace(/(?<=..)js$/, '')).some(telling))) score = 60;
      // A need in plain words: the kind it asks for, then the words of the purpose.
      if (recipe.kind === 'sign-in' ? SIGN_IN.test(query) : BACKEND.test(query) && /\bconnect/i.test(query)) score += 10;
      const purpose = new Set(words(recipe.purpose));
      score += 15 * wanted.filter(word => word.length >= 4 && !PLAIN.has(word) && purpose.has(word)).length;
      return { recipe, score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.recipe.name.localeCompare(b.recipe.name))
    .slice(0, 6)
    .map(item => item.recipe);
}

const KIND_WORDS: Readonly<Record<CodeKind, string>> = { api: 'api recipe', 'sign-in': 'sign-in recipe' };

/** Hits for `find`: one line each, with the kind, apart from the blocks. */
export function formatCodeRecipes(found: readonly CodeRecipe[]): string {
  if (found.length === 0) return '';
  const lines = found.map(recipe => {
    const end = recipe.purpose.search(/\.(\s|$)/);
    const libraries = recipe.matches.map(match => match.library).join(', ');
    return `- ${recipe.name} (${KIND_WORDS[recipe.kind]}): ${end === -1 ? recipe.purpose : recipe.purpose.slice(0, end + 1)}${libraries === '' ? '' : ` For ${libraries}.`}`;
  });
  return `Recipes for your own code (not blocks: nothing to place on a page or to register; get one by name for its files):\n${lines.join('\n')}`;
}

/** A fence longer than any run of backticks inside, so a file's own fences stay inside it. */
function fenced(text: string, language: string): string {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map(run => run[0].length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${text.trimEnd()}\n${fence}`;
}

/** Where a file of a recipe is suggested to go in the site. */
const placeOf = (recipe: CodeRecipe, path: string): string => `${recipe.kind === 'api' ? 'src/api' : 'server/sign-in'}/${recipe.name.slice(recipe.kind.length + 1)}/${path}`;

/** One api or sign-in recipe in full for `get`. */
export function formatCodeRecipe(recipe: CodeRecipe): string {
  const use =
    recipe.kind === 'api'
      ? [
          'Register it where your site makes its client. The README shows how to make the connector from your own store, client or functions.',
          "For your app's own backend: createClient({ baseUrl, connector })",
          'For another API, by its name in the contract: createClient({ baseUrl, connectors: { <api name>: connector } })',
          "A call whose API has a session source goes through your gateway, never through a connector in the page: give your gateway its connector, in connectors. No token goes in page code.",
        ]
      : ["This code runs on your site's server, never in page code. It is not a connector, so nothing goes on createClient. The README says how your server uses it."];
  return [
    `${recipe.name}: ${recipe.kind === 'api' ? 'an' : 'a'} ${KIND_WORDS[recipe.kind]}.`,
    recipe.purpose,
    'It is code for your site to add. The registry never runs, imports or registers it, so do not send it with register.',
    ...(recipe.matches.length === 0 ? [] : [`It works with: ${recipe.matches.map(match => `${match.library} (import from ${match.importFrom})`).join(', ')}.`]),
    ...(recipe.notes === undefined || recipe.notes === '' ? [] : [recipe.notes]),
    ...use,
    'README:',
    fenced(recipe.readme, 'markdown'),
    ...recipe.files.map(file => `File ${file.path}, to put at ${placeOf(recipe, file.path)} (or where your site keeps such code):\n${fenced(file.text, /\.[cm]?tsx?$/.test(file.path) ? 'ts' : '')}`),
  ].join('\n');
}
