/**
 * The registry, as a running service over one definition folder.
 *
 * It is the one door a change goes through. A change is checked before anything is written. A change that would add a
 * problem is refused, and the answer says what is wrong and what to do instead. A change that passes is written to the
 * definition's files in the shorthand, the version goes up by one, and everyone who subscribed is told.
 *
 * The files stay the source of truth, so the command line and a build still work with no service running.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { SIDE_NAMES, SIDE_WORDS, sideFile, FORMATTER_KINDS, SHIPPED_HELPERS, LEGACY_OWNER, expandCardComposition, expandCardShapes, expandItems, expandNode, loadDefinition, ownerFromFile, ownerToFile, ownValue, wordArea, print, shortenCard, shortenItems, shortenNode, variantKey, variantKeys, MOST_NESTED, nestsPast, iconsMeant, fillOptional, ownWords, isFileName, isInside, readCode } from '@inregister/definition';
import { cannedAnswers, cannedFile } from './canned.ts';
import { childLists as listsInside, firstFamily, inAtomsFolder, isReadableFont, isWordRef, sniffImage, unsafeSvg } from '@inregister/definition';
import type { BehaviourCard, BlockCard, CompositionNode, Definition, FontAsset, IconSet, ImageAsset, PageCard, PluralForms, WrittenCard } from '@inregister/definition';
import { MAX_SET_BYTES, SET_NAME, TooMuchFound, applyOverlay, checkByRule, nestsTooDeep, roomFor, unsafeBrandText } from '../../check/src/index.ts';
import type { Checked } from '../../check/src/index.ts';
import type { Overlay, Problem, Room } from '../../check/src/index.ts';
import { held, newErrors, unreadable } from './guard.ts';
import type { Held } from './guard.ts';
import { nameProblems } from './names.ts';
import { partsNamed } from './parts.ts';
import { OutsideFolder, capitalsFinder, placeIn, saidWithin } from './place.ts';
import { apiMapProblems, findKinds, newStepFloors, scaleStepProblems, scalesFile } from './door-kinds.ts';
import { regionsAfter, withRegions } from './regions.ts';
import { askedToTakeOut, stillUsed, takenFiles, withoutTaken } from './take-out.ts';
import { UPLOADS_FILE, namedIn, neverNamed, uploadsText } from './clean-up.ts';
import { newSends } from './sends.ts';
import type { ScaleSteps } from './door-kinds.ts';
import { find, findFormatters } from '../../generate/src/find.ts';
import type { FindResult } from '../../generate/src/find.ts';
import { writeGenerated } from '../../generate/src/index.ts';
import { sharedList } from '../../generate/src/web.ts';
import { findCodeRecipes, loadCodeRecipes } from './code-recipes.ts';
import type { CodeRecipe } from './code-recipes.ts';
import { findRecipes, loadRecipes, recipeFolders, unpackRecipes } from './recipes.ts';
import type { Recipe, RecipeByName } from './recipes.ts';
import { closestIn } from '../../check/src/lookup.ts';
import { parseTokens } from '../../definition/src/index.ts';

type Json = unknown;
type Card = BlockCard | PageCard;

/** One change to a placed block inside a page or a composite. Exactly one of the five things to do is given. */
export interface Edit {
  /** The page or composite to change. */
  readonly card: string;
  /** Where: the address `get` shows in a card's outline, such as "0.2.1". Empty means the card's top list. */
  readonly at: string;
  /** Put this placed block in place of the one at the address. */
  readonly replace?: Json;
  /** Put this placed block just before the one at the address. */
  readonly before?: Json;
  /** Put this placed block just after the one at the address. */
  readonly after?: Json;
  /** Add this placed block as the last child of the one at the address. */
  readonly append?: Json;
  /** With `append`, for a block with several slots: which slot. */
  readonly slot?: string;
  /** Take the placed block at the address out. */
  readonly remove?: boolean;
}

/** What is handed to the registry. Every part may be left out. Shapes and placed blocks may be in the shorthand. */
export interface Change {
  /** Recipes (0062) to register by name, optionally under another name. The door reads each card itself. */
  readonly recipes?: readonly (string | RecipeByName)[];
  /** Whole pages and composites. A card with the name of an existing one replaces it. */
  readonly cards?: readonly WrittenCard[];
  /** Small changes inside existing pages and composites. They are applied in order. */
  readonly edits?: readonly Edit[];
  /** Names of pages and composites to take off the shared list. */
  readonly removeCards?: readonly string[];
  /** Languages to add to the definition. Give the words for each one in the same change. */
  readonly languages?: readonly string[];
  /** Regions to add to the definition, such as "NZ" (0164). */
  readonly regions?: readonly string[];
  /** The region a page is written for when nobody gives it one. One of the regions. `null` takes it away. */
  readonly defaultRegion?: string | null;
  /** words[language][key]. `null` removes a key. */
  readonly words?: Readonly<Record<string, Readonly<Record<string, string | PluralForms | null>>>>;
  /**
   * Things to take out. `words` are keys, removed from every language at once. A word a page still uses is refused.
   * `assets` are fonts, icon sets and images by name, and `files` are stored files by their sha256. An asset or a file
   * something still uses is refused, so only what the check says nothing uses (IR830, IR831) can go. `brands` and `steps`
   * (steps[scale]) take out a brand or a scale step nothing uses, on the maintainer's word only (0135). `regions` are the same,
   * and never the default one (0164).
   */
  readonly remove?: { readonly words?: readonly string[]; readonly assets?: readonly string[]; readonly files?: readonly string[]; readonly brands?: readonly string[]; readonly steps?: Readonly<Record<string, readonly (string | number)[]>>; readonly regions?: readonly string[] };
  /**
   * The clean-up of unused files (0135), sent alone. "list" gives the stored files that nothing has named since they were
   * uploaded, and writes nothing. A list of their hashes takes exactly those out.
   */
  readonly cleanUp?: 'list' | readonly string[];
  /** content[page's content key][language]: what a page says, for a page whose content is kept in the definition. */
  readonly content?: Readonly<Record<string, Readonly<Record<string, Json>>>>;
  /**
   * brands[brand][setting]. `null` removes a setting. The brand "shared" is the shared file. A brand the definition
   * does not have is added, when it is sent with every setting the default brand sets.
   */
  readonly brands?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /**
   * dark[brand][setting]: what a brand's dark side differs by (0130), written to brands/<brand>.dark.css. `null` removes a
   * setting, and a side with nothing left is taken away.
   */
  readonly dark?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /** The same for a brand's more contrast side, in brands/<brand>.more-contrast.css, and for that side in the dark. */
  readonly 'more-contrast'?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  readonly 'dark.more-contrast'?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /**
   * scales[scale]: new steps for a scale the definition has (0024, 0127), written to brands/scales.json. Send the setting
   * each step reads in every brand. A floor the scale asks for is added with the step. A step is taken out with `remove`.
   */
  readonly scales?: Readonly<Record<string, ScaleSteps>>;
  /** APIs besides the app's own backend (0035, 0127), by name, written to contract/apis.json. `null` removes one. */
  readonly apis?: Readonly<Record<string, Json>>;
  /** Maps from a call's answer to a shape (0035, 0127), by name, written to contract/maps.json. `null` removes one. */
  readonly maps?: Readonly<Record<string, Json>>;
  /**
   * Brand assets. An icon set or a font with the name of an existing one replaces it. Each is written to assets/<name>.json.
   * A font names its faces, and an image its variants, by the hash of their files, which must already be stored: see `addAssetFile`.
   */
  readonly assets?: { readonly iconSets?: readonly Omit<IconSet, 'file'>[]; readonly fonts?: readonly Omit<FontAsset, 'file'>[]; readonly images?: readonly Omit<ImageAsset, 'file'>[] };
  /**
   * Owners of state, by name: each is written to state/<owner>.json with its slices and actions. `null` removes one.
   * An owner's file is the home of its slices and actions. Every name in it starts with the owner's name.
   */
  readonly owners?: Readonly<Record<string, Json>>;
  /** What state/tiers.json holds, such as { "always": ["session"] }. `null` removes the file. Only the maintainer may send this. */
  readonly tiers?: Json;
  /** Shared state slices, by name, in the old central file. `null` removes one. Prefer `owners`. */
  readonly state?: Readonly<Record<string, Json>>;
  /** Actions, by name, in the old central file. `null` removes one. Prefer `owners`. */
  readonly actions?: Readonly<Record<string, Json>>;
  /** Calls, by name. `null` removes one. */
  readonly calls?: Readonly<Record<string, Json>>;
  /** Canned answers, by call name, written to contract/mock/<call>.json and held to the call's `returns`. `null` removes one. */
  readonly mocks?: Readonly<Record<string, unknown>>;
  /**
   * The site's own formatters (0067), by name, written to formatters.json: a coded kind, its settings and worked cases.
   * `null` removes one the file holds. The product's one of each kind cannot be changed or taken out.
   */
  readonly formatters?: Readonly<Record<string, Json>>;
  /** The site's own helpers (0084), by name with a dot in it: steps made of the product's helpers. `null` removes one. */
  readonly helpers?: Readonly<Record<string, Json>>;
  /**
   * The owner's locks, in locks.json (0053, answer 6): locks[composition]["<handle>.<setting>"] = why it is locked. Each
   * composition given replaces its locks; `null` lifts them all. Only the maintainer may send this, because a lock any
   * writer could lift would hold no one.
   */
  readonly locks?: Readonly<Record<string, Readonly<Record<string, string>> | null>>;
}

export interface Answer {
  readonly accepted: boolean;
  /** The registry's version after this change. It only goes up when a change is accepted and written. */
  readonly version: number;
  /** What is wrong. For a refused change: the problems it would add. For an accepted one: its warnings. */
  readonly problems: readonly Problem[];
  /** The definition's files that were written or removed, relative to the definition folder. */
  readonly written: readonly string[];
  /** Cards a recipe in this change is made with that the registry already had. They were left as they are. */
  readonly kept?: readonly string[];
  /**
   * Errors in the files this accepted change wrote, and after a brand change in any brand file, that were in the definition
   * before it, such as from a file changed by hand.
   * A change is refused only for errors it adds, so these are said here, or "accepted" would read as "nothing is wrong".
   */
  readonly standing?: readonly Problem[];
}

export interface Got {
  readonly name: string;
  readonly file: string;
  /** True for a block that came from a released library. It can be used, not changed. */
  readonly locked: boolean;
  /** The card, or the one placed block asked for, in the shorthand. */
  readonly card: Json;
  /** For a page or a composite: every placed block with its address and its own settings and words, one per line. */
  readonly outline?: string;
  /** For a page or a composite: the words it uses, by key, as they read in the default language. */
  readonly words?: Readonly<Record<string, unknown>>;
  /** For a behaviour, a formatter or a name left out on purpose: what it is, and one use of it. */
  readonly note?: string;
}

export interface RegistryEvent {
  readonly version: number;
  readonly written: readonly string[];
  /** Who made the change, when the caller said: a signed-in login, or "write-key". */
  readonly who?: string;
}

export interface RegistryOptions {
  /** A folder to write the generated files to after every accepted change, so a running site picks the change up. */
  readonly outDir?: string;
  /** The folder the site serves as it stands. Font and picture files are written there too, under `assets/files/`. */
  readonly filesDir?: string;
  /**
   * Run the manifest's `postGenerate` command after each accepted change. Off unless asked: only a registry on your own
   * machine asks, because the command is a shell command and a hosted registry must never run one.
   */
  readonly runPostGenerate?: boolean;
  /** Where to say how a `postGenerate` command ended, and what to do with the answer (for tests). */
  readonly log?: (line: string) => void;
  readonly onPostGenerate?: (result: { readonly ok: boolean; readonly message: string }) => void;
  /**
   * Asked before any write, with what the change would add: how many bytes and how many files that are not there yet.
   * Answer a sentence to refuse the change, with nothing written.
   */
  readonly room?: (added: { readonly bytes: number; readonly files: number }) => string | undefined;
  /**
   * A hosted registry (record 0126): files changed outside the service are taken only when they add no error. Otherwise
   * the last good definition stays, and `held` says why. Left out, as on your own machine, every edit is taken.
   */
  readonly strict?: boolean;
  /** What was not taken before this registry was made, such as saved files held back at start. */
  readonly held?: Held;
  /** The folder of recipes (0062) `find` and `get` give. Left out, a `recipes` folder beside the definition, inside it, or beside its library. */
  readonly recipes?: string;
}

/** How long a `postGenerate` command may run. */
const POST_GENERATE_MS = 120_000;

/**
 * The most one change may hold. A first import of a whole site ten times the size of the sample fits in it. The door is one
 * process, so what is over this is refused before anything reads it.
 */
export const MAX_CHANGE_CARDS = 2_000;
/** The most recipes one change may name. A name is a few bytes and becomes whole cards, so it is counted before any is read. */
export const MAX_CHANGE_RECIPES = 100;
export const MAX_CHANGE_BYTES = 8 * 1024 * 1024;
/** How many errors a change may add, and how many letters all its problems may hold, before the check stops. */
const MOST_FOUND = 10_000;
const MOST_FOUND_LETTERS = 64 * 1024 * 1024;

/** Why a change is too much for one call, or `undefined`. Cards, edits and removals are counted together, as each is worked through one by one. */
function tooMuch(given: Change): Problem | undefined {
  const cards = (given.cards?.length ?? 0) + (given.edits?.length ?? 0) + (given.removeCards?.length ?? 0);
  const inParts = 'Send it in parts, one after another: the cards others are made of first, each part with the words and calls its cards need.';
  if (cards > MAX_CHANGE_CARDS) return refusal(`This change holds ${cards} cards, edits and removals. The most in one change is ${MAX_CHANGE_CARDS}.`, '(the change)', inParts);
  if (Buffer.byteLength(JSON.stringify(given)) > MAX_CHANGE_BYTES) return refusal('This change is too large. The most in one change is 8 MB.', '(the change)', inParts);
  return undefined;
}

/** The most a font file may be, unless the service is told otherwise. */
export const MAX_ASSET_BYTES = 2 * 1024 * 1024;
/** What the door says about a file handed to `addAssetFile`. */
export type FileAnswer =
  | { readonly accepted: true; readonly file: string; /** The type of the file, which ends its address: `woff2`, `png`, `jpg`, `webp`, `avif` or `svg`. */ readonly type: string; /** False when these bytes were already stored. */ readonly created: boolean; readonly version: number }
  | { readonly accepted: false; /** The HTTP status that fits: 413 too large, 415 not a font or an image, 500 could not be written. */ readonly status: 413 | 415 | 500; readonly message: string };

/**
 * The parts a change is made of, and what the parts that have parts of their own are made of. The types are tied to
 * `Change`, so a part added there and not here does not compile. The door holds what it is sent to this one shape.
 */
const EDIT_PARTS = { card: true, at: true, replace: true, before: true, after: true, append: true, slot: true, remove: true } as const satisfies Record<keyof Required<Edit>, true>;
const REMOVE_PARTS = { words: true, assets: true, files: true, brands: true, steps: true, regions: true } as const satisfies Record<keyof Required<NonNullable<Change['remove']>>, true>;
const ASSET_PARTS = { iconSets: true, fonts: true, images: true } as const satisfies Record<keyof Required<NonNullable<Change['assets']>>, true>;
const CHANGE_PARTS = {
  recipes: { name: true, as: true },
  cards: true,
  edits: EDIT_PARTS,
  removeCards: true,
  languages: true,
  regions: true,
  defaultRegion: true,
  words: true,
  remove: REMOVE_PARTS,
  content: true,
  brands: true,
  dark: true,
  'more-contrast': true,
  'dark.more-contrast': true,
  scales: true,
  apis: true,
  maps: true,
  assets: ASSET_PARTS,
  owners: true,
  tiers: true,
  state: true,
  actions: true,
  calls: true,
  mocks: true,
  formatters: true,
  helpers: true,
  locks: true,
  cleanUp: true,
} as const satisfies Record<keyof Required<Change>, true | Readonly<Record<string, true>>>;

/** What is said about a part the door does not know, here and by the MCP tool's own reading of what it is sent. */
export function unknownPart(part: string, known: readonly string[], inside?: string): { message: string; fix: string } {
  const place = inside === undefined ? 'a change' : `"${inside}"`;
  return { message: `"${part}" is not a part the door knows in ${place}, so nothing would be kept of it.`, fix: `Take "${part}" out. ${inside === undefined ? 'A change' : `"${inside}"`} takes ${known.join(', ')}.` };
}

/** Every part of a change, or of one of its parts, that the door does not know. */
function unknownParts(change: object, parts: Readonly<Record<string, true | Readonly<Record<string, true>>>> = CHANGE_PARTS, inside?: string): Problem[] {
  return Object.entries(change).flatMap(([part, value]) => {
    if (!Object.hasOwn(parts, part)) {
      const said = unknownPart(part, Object.keys(parts), inside);
      return [refusal(said.message, inside === undefined ? '(the change)' : `(the change): ${inside}`, said.fix)];
    }
    const own = ownValue(parts, part);
    if (own === undefined || own === true) return [];
    return (Array.isArray(value) ? (value as unknown[]) : [value]).flatMap(one => (isObject(one) ? unknownParts(one as object, own, part) : []));
  });
}

/** The place of a name no map can hold: setting it changes what the map is, and the name itself is lost. */
function lostName(value: unknown, at = '(the change)'): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  if (Object.hasOwn(value, '__proto__')) return at;
  for (const [name, one] of Object.entries(value)) {
    const found = lostName(one, `${at}.${name}`);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** Names a change takes out with `null` that are not there to take out. A word is there when any language has it. */
function absentNames(change: Change, before: Definition): Problem[] {
  const { shared, ...brands } = change.brands ?? {};
  const anyWord = Object.assign({}, ...Object.values(before.words)) as Readonly<Record<string, unknown>>;
  const maps: [Readonly<Record<string, unknown>> | undefined, Readonly<Record<string, unknown>>, string][] = [
    ...Object.entries(change.words ?? {}).map(([language, words]): [typeof words, typeof anyWord, string] => [words, anyWord, `words.${language}`]),
    [shared, before.sharedTokens, 'brands.shared'],
    ...SIDE_NAMES.flatMap(side => Object.entries(change[side] ?? {}).map(([brand, settings]): [typeof settings, Readonly<Record<string, unknown>>, string] => [settings, ownValue(before.sides?.[side], brand) ?? {}, `${side}.${brand}`])),
    ...Object.entries(brands).map(([brand, settings]): [typeof settings, Readonly<Record<string, unknown>>, string] => [settings, ownValue(before.brands, brand) ?? {}, `brands.${brand}`]),
    [change.owners, before.owners, 'owners'],
    [change.state, before.contract.state, 'state'],
    [change.actions, before.contract.actions, 'actions'],
    [change.calls, before.contract.calls, 'calls'],
    [change.mocks, before.mocks ?? {}, 'mocks'],
    [change.formatters, before.formatters ?? {}, 'formatters'],
    [change.helpers, before.helpers, 'helpers'],
    [change.apis, before.contract.apis ?? {}, 'apis'],
    [change.maps, before.contract.maps ?? {}, 'maps'],
    [change.locks, before.locks ?? {}, 'locks'],
  ];
  return maps.flatMap(([given, held, where]) =>
    Object.entries(given ?? {}).flatMap(([name, value]) => (value === null && !Object.hasOwn(held, name) ? [refusal(`There is no "${name}" in ${where} to take out.`, `${where}: ${name}`, 'Leave it out of the change, or give the name as it is registered.')] : [])),
  );
}

const refusal = (message: string, where: string, fix?: string): Problem => ({ code: 'IR900', severity: 'error', message, where, ...(fix === undefined ? {} : { fix }) });
/** A variant set the door takes is written here, and only a set written here may be replaced through the door. */
const variantFile = (name: string): string => join('variants', `${name}.json`);
/** The most a variant set may hold: the card as written, its variants, and the settings of each. */
export const MAX_VARIANT_SET_BYTES = 64 * 1024;
export const MAX_SETS = 128;
/** The most brands the door grows a definition to. Only the maintainer may take one out (0135), so a writer must not add without end. */
export const MAX_BRANDS = 64;
const MAX_BRAND_NAME = 64;
const MAX_VARIANTS_PER_BLOCK = 128;
const MAX_VARIANTS_IN_SET = 64;
const MAX_SETTINGS_IN_VARIANT = 32;
/** The definition with the named variant sets taken out, and their names taken off the `variant` setting of each block that is left (0063). */
function withoutSets(candidate: Definition, before: Definition, gone: ReadonlySet<string>): Definition {
  const names = new Map<string, Set<string>>();
  for (const name of gone) {
    const set = ownValue(before.variants, name);
    if (set !== undefined) names.set(set.block, new Set([...(names.get(set.block) ?? []), ...variantKeys(set)]));
  }
  const entries = { ...candidate.entries };
  for (const [block, taken] of names) {
    const card = ownValue(entries, block);
    const have = card?.props?.properties?.['variant'];
    if (card === undefined || have === undefined) continue;
    const left = ((have.enum ?? []) as readonly string[]).filter(step => !taken.has(step));
    const { variant: _variant, ...rest } = card.props?.properties ?? {};
    entries[block] = { ...card, props: { type: 'object', ...card.props, properties: left.length === 0 ? rest : { ...rest, variant: { ...have, enum: left } } } } as typeof card;
  }
  return { ...candidate, entries, variants: Object.fromEntries(Object.entries(candidate.variants ?? {}).filter(([name]) => !gone.has(name))) };
}
const TIERS_FILE = 'state/tiers.json';
const LOCKS_FILE = 'locks.json';
const OWNER_NAME = /^[A-Za-z][A-Za-z0-9]*$/;
/** The same for two problems that say the same thing of the same place. */
const problemKey = (problem: Problem): string => JSON.stringify([problem.code, problem.where, problem.message]);
const isObject = (value: Json): value is Record<string, Json> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** The same text for the same value, whatever order its fields were written in. `undefined` for nothing. */
const stableJson = (value: unknown): string | undefined =>
  value === undefined ? undefined : JSON.stringify(value, (_key, inner: unknown) => (typeof inner === 'object' && inner !== null && !Array.isArray(inner) ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => a.localeCompare(b))) : inner));

/** The placed blocks directly inside one, slot by slot in the order the block lists its slots. */
function childLists(node: CompositionNode): CompositionNode[][] {
  return listsInside(node).map(([, list]) => list as CompositionNode[]);
}

function outlineOf(nodes: readonly CompositionNode[], cards: Definition['entries'], prefix: string, depth: number, lines: string[]): void {
  nodes.forEach((node, index) => {
    const address = prefix === '' ? String(index) : `${prefix}.${index}`;
    // The block's own settings, words, repeat, condition and events, as they are written in the shorthand. Not its children, nor what it draws otherwise: those are listed under it, after its slots.
    const { slots: _slots, otherwise: _otherwise, ...own } = node;
    const use = node.use ?? '';
    const short = use === '' ? undefined : shortenNode(own, cards);
    const body = isObject(short) && Object.hasOwn(short, use) ? ownValue(short, use) : undefined;
    const written = node.outlet !== undefined ? `outlet ${node.outlet}` : isObject(body) && Object.keys(body).length > 0 ? JSON.stringify(body) : '';
    lines.push(`${'  '.repeat(depth)}${address}  ${node.use ?? ''}${written === '' ? '' : `  ${written}`}`.trimEnd());
    outlineOf(childLists(node).flat(), cards, address, depth + 1, lines);
  });
}

/** The keys of every word a list of placed blocks uses, and the blocks inside them. */
function wordKeys(nodes: readonly CompositionNode[], found: Set<string> = new Set()): Set<string> {
  for (const node of nodes) {
    for (const value of [...Object.values(node.text ?? {}), ...Object.values(node.props ?? {})]) if (isWordRef(value)) found.add(value.$word);
    wordKeys(childLists(node).flat(), found);
  }
  return found;
}

/** A number that changes when any file under a folder is added, removed or written. */
function stamp(folder: string): number {
  if (!existsSync(folder)) return 0;
  let total = 0;
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) total += statSync(join(entry.parentPath, entry.name)).mtimeMs + 1;
  }
  return total;
}

/** Finds the list a placed block sits in, and its place in that list. */
function locate(composition: CompositionNode[], address: string): { list: CompositionNode[]; index: number } | undefined {
  const steps = address.split('.').map(Number);
  if (address === '' || steps.some(step => !Number.isInteger(step) || step < 0)) return undefined;
  let list = composition;
  for (const [position, step] of steps.entries()) {
    if (position === steps.length - 1) return step < list.length ? { list, index: step } : undefined;
    const parent = list[step];
    if (parent === undefined) return undefined;
    // Children are counted across the block's slots, in order. The step lands in exactly one of them.
    let rest = steps[position + 1] as number;
    const lists = childLists(parent);
    const inside = lists.find(children => {
      if (rest < children.length) return true;
      rest -= children.length;
      return false;
    });
    if (inside === undefined) return undefined;
    steps[position + 1] = rest;
    list = inside;
  }
  return undefined;
}

/** A running registry over one definition folder. */
export class Registry {
  readonly root: string;
  #definition: Definition;
  // Worked out from the definition the first time something asks, then kept until the files are read again. Reading
  // after an outside edit must stay cheap: a `get` needs the files, not the whole check (#217).
  #found: Checked | undefined;
  #version = 1;
  #recipes: readonly Recipe[] | undefined;
  #codeRecipes: readonly CodeRecipe[] | undefined;
  #names: string[] | undefined;
  #stamp = 0;
  /** What is on disk and not taken, on a hosted registry. */
  #outside: Held | undefined;
  readonly #outDir: string | undefined;
  readonly #filesDir: string | undefined;
  readonly #runPostGenerate: boolean;
  readonly #options: RegistryOptions;
  #postRunning = false;
  #postAgain = false;
  readonly #listeners = new Set<(event: RegistryEvent) => void>();

  constructor(root: string, options: RegistryOptions = {}) {
    this.root = resolve(root);
    if (!existsSync(join(this.root, 'inregister.json'))) throw new Error(`${root} is not a definition folder. It has no inregister.json.`);
    this.#outDir = options.outDir === undefined ? undefined : resolve(options.outDir);
    this.#filesDir = options.filesDir === undefined ? undefined : resolve(options.filesDir);
    this.#runPostGenerate = options.runPostGenerate === true;
    this.#options = options;
    this.#definition = loadDefinition(this.root);
    this.#found = undefined;
    this.#stamp = this.#stampNow();
    // A hosted registry checks what it starts with now, so a later outside edit is measured against it, not against itself.
    if (options.strict === true) this.#checked();
  }

  /** The definition's own files and any folders it registers from. A released library does not change while the service runs. */
  #stampNow(): number {
    return [this.root, ...(this.#definition.manifest.registerFrom ?? []).map(folder => resolve(this.root, folder))].reduce((sum, folder) => sum + stamp(folder), 0);
  }

  /**
   * Writes what the site draws from into the `--out` folder, when there is one. So the folder says what `generate` would,
   * whoever changed the files: the door, an editor, or a person before the service started. Like `generate`, it does not
   * wait for the check to pass.
   */
  writeOut(): void {
    if (this.#outDir === undefined || this.#definition.tooDeep !== undefined) return;
    try {
      writeGenerated(this.#definition, this.#outDir, this.#filesDir === undefined ? {} : { files: this.#filesDir });
      // An `--out` folder inside the definition is not a change to it.
      this.#stamp = this.#stampNow();
    } catch (problem) {
      this.#options.log?.(`The generated files could not be written: ${problem instanceof Error ? problem.message : String(problem)}`);
    }
  }

  /** Reads the files again when something outside the service has changed them, such as an editor or a person. */
  #catchUp(): void {
    // Something outside changed the files. That is a change too: the version goes up and listeners hear of it. The
    // definition's own files are left as they are; only the `--out` folder is brought up to date.
    if (this.#stampNow() === this.#stamp) return;
    try {
      this.#adopt([]);
    } catch (problem) {
      // A hosted registry has said why in `reload`, and goes on serving what it has.
      if (this.#options.strict !== true) throw problem;
      return;
    }
    this.writeOut();
  }

  get version(): number {
    return this.#version;
  }

  get definition(): Definition {
    return this.#definition;
  }

  /** What is wrong with the definition as it stands. */
  get problems(): readonly Problem[] {
    return this.#checked();
  }

  /** The check, told which recipe gives each block a site may ask for and not hold, so a refusal can name it. */
  #check(definition: Definition, room?: Room, brandsChangedSince?: Checked): Checked {
    const fromRecipe: Record<string, string> = {};
    // A recipe of the block's own name wins over one that is only made with it.
    for (const recipe of this.recipes) for (const card of recipe.parts) fromRecipe[String(card['name'])] ??= recipe.name;
    for (const recipe of this.recipes) fromRecipe[recipe.name] = recipe.name;
    return checkByRule({ ...definition, fromRecipe }, { ...(room === undefined ? {} : { room }), ...(brandsChangedSince === undefined ? {} : { brandsChangedSince }) });
  }

  /** The check over the definition as it stands, run once per read of the files. */
  #checked(): Problem[] {
    return this.#checkedByRule().problems;
  }

  #checkedByRule(): Checked {
    this.#found ??= this.#check(this.#definition);
    return this.#found;
  }

  /** Tells `listener` about every accepted change. Returns the way to stop. */
  subscribe(listener: (event: RegistryEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** What a hosted registry is not taking, and why. `undefined` when it serves what its files and its store hold. */
  get held(): Held | undefined {
    if (this.#options.strict === true) this.#catchUp();
    return this.#outside ?? this.#options.held;
  }

  /**
   * Reads the files again. For when something outside the service changed them. A hosted registry throws, and keeps what
   * it has, when the files fail the check. So a write through the door is put back too, rather than bring them with it.
   */
  reload(): void {
    if (this.#options.strict !== true) {
      this.#definition = loadDefinition(this.root);
      this.#found = undefined;
      this.#stamp = this.#stampNow();
      return;
    }
    const before = this.#checked();
    // As at the door, a change with far more errors than there are now is refused whatever they are, so the check stops there.
    const now = roomFor(before);
    let next: Definition | undefined;
    let found: Checked | undefined;
    let after: Problem[];
    try {
      next = loadDefinition(this.root);
      found = this.#check(next, { errors: now.errors + MOST_FOUND, letters: now.letters + MOST_FOUND_LETTERS });
      after = found.problems;
    } catch (thrown) {
      next = undefined;
      after = [unreadable(thrown, this.root)];
    }
    const added = next === undefined ? after : newErrors(after, before);
    // The same files are not read again until they change.
    this.#stamp = this.#stampNow();
    if (next === undefined || added.length > 0) {
      const why = held(added);
      if (why.reason !== this.#outside?.reason) this.#options.log?.(`The files on disk are not taken, and the last good definition is still served. ${added.length} problem(s):\n${added.slice(0, 20).map(one => `  ${one.code}: ${one.message} (${one.where})`).join('\n')}`);
      this.#outside = why;
      throw new Error(`The files on disk fail the check, so they are not taken: ${why.reason} Put them right, then send this again.`);
    }
    this.#definition = next;
    // Again, for the folders the definition now registers from.
    this.#stamp = this.#stampNow();
    this.#found = found;
    this.#outside = undefined;
  }

  /** Every recipe (0062) this registry can give, whether or not the site has registered it. Read once. */
  get recipes(): readonly Recipe[] {
    this.#recipes ??= this.#recipeFolders().flatMap(folder => loadRecipes(folder)).filter((one, index, all) => all.findIndex(other => other.name === one.name) === index);
    return this.#recipes;
  }

  #recipeFolders(): string[] {
    return this.#options.recipes === undefined ? recipeFolders(this.root, this.#definition.manifest.library) : [this.#options.recipes];
  }

  /** Every api and sign-in recipe this registry can give: code a site adds, which the registry never runs. Read once. */
  get codeRecipes(): readonly CodeRecipe[] {
    this.#codeRecipes ??= this.#recipeFolders().flatMap(folder => loadCodeRecipes(folder)).filter((one, index, all) => all.findIndex(other => other.name === one.name) === index);
    return this.#codeRecipes;
  }

  /** Api and sign-in recipes that fit a search, best first. */
  findCodeRecipes(words: string): CodeRecipe[] {
    return findCodeRecipes(this.codeRecipes, words);
  }

  /** One api or sign-in recipe by name, or undefined. */
  codeRecipe(name: string): CodeRecipe | undefined {
    return this.codeRecipes.find(one => one.name === name);
  }

  /** Recipes that fit a search, best first. */
  findRecipes(words: string): Recipe[] {
    return findRecipes(this.recipes, words);
  }

  /** One recipe by name, or undefined. */
  recipe(name: string): Recipe | undefined {
    return this.recipes.find(one => one.name === name);
  }

  /** Searches the shared list by name, other name and purpose. */
  find(words: string): FindResult {
    this.#catchUp();
    const result = find(sharedList(this.#definition), words);
    const formatters = findFormatters(this.#definition.formatters ?? {}, words);
    return { ...result, ...(formatters.length === 0 ? {} : { formatters }), found: result.found.map(item => (this.outsideRelease(item.name) ? { ...item, outsideRelease: true as const } : item)) };
  }

  /** What the definition's own formatters.json holds. The release's formatters are not in it. */
  #ownFormatters(): Record<string, Json> {
    const path = join(this.root, 'formatters.json');
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, Json>) : {};
  }

  /**
   * Words already written whose key or text in the default language has every word of a search, so one is used again
   * rather than written twice. The shortest first, five at most.
   */
  findWords(query: string): { readonly key: string; readonly text: string | PluralForms }[] {
    this.#catchUp();
    // A search is a few words. A long one is cut, so its cost does not grow with what a caller sends.
    const wanted = [...new Set(query.slice(0, 200).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 2))];
    if (wanted.length === 0) return [];
    const said = ownValue(this.#definition.words, this.#definition.manifest.defaultLanguage) ?? {};
    return Object.entries(said)
      .filter(([key, text]) => {
        const about = `${key} ${typeof text === 'string' ? text : Object.values(text).join(' ')}`.toLowerCase();
        return wanted.every(word => about.includes(word));
      })
      .sort(([a, first], [b, second]) => JSON.stringify(first).length - JSON.stringify(second).length || a.localeCompare(b))
      .slice(0, 5)
      .map(([key, text]) => ({ key, text }));
  }

  /** The helpers a search names, or whose first sentence has most of its words: the best few, the site's own first (0084). */
  findHelpers(words: string): { readonly name: string; readonly own: boolean; readonly purpose: string; readonly takes: readonly string[] }[] {
    this.#catchUp();
    const split = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9]+/).filter(word => word !== '');
    const wanted = split(words).filter(word => word.length > 2);
    return Object.entries(this.#definition.helpers)
      .map(([name, card]) => {
        const purpose = (typeof card.purpose === 'string' ? card.purpose : '').split(/(?<=\.)\s/)[0] ?? '';
        const about = new Set(split(purpose));
        // Its own name always gives it, however short: `or` has too few letters to be a word of a search.
        const named = words.trim().toLowerCase() === name ? Infinity : wanted.filter(word => split(name).some(part => part.startsWith(word))).length;
        const told = wanted.filter(word => about.has(word) || about.has(`${word}s`)).length;
        return { named, told, item: { name, own: !SHIPPED_HELPERS.includes(name), purpose, takes: Object.keys(card.takes?.properties ?? {}) } };
      })
      .filter(({ named, told }) => named > 0 || told > wanted.length / 2)
      .sort((a, b) => 2 * b.named + b.told - (2 * a.named + a.told) || Number(b.item.own) - Number(a.item.own) || a.item.name.localeCompare(b.item.name))
      .slice(0, 5)
      .map(({ item }) => item);
  }

  /** The icons a search asks for, by meaning or by name, in the set pages draw with by default. Only a short search names one. */
  findIcons(words: string): string[] {
    this.#catchUp();
    const asked = words.toLowerCase().split(/[^a-z0-9-]+/).filter(word => word !== '' && word !== 'icon' && word !== 'icons');
    if (asked.length === 0 || (asked.length > 2 && !/\bicons?\b/i.test(words))) return [];
    const set = ownValue(this.#definition.iconSets, this.#definition.baseIconSet);
    const names = Object.keys(set?.icons ?? {});
    const found = new Set<string>();
    for (const word of [...new Set(asked)].slice(0, 8)) {
      for (const name of iconsMeant(word, names)) if (found.size < 12) found.add(name);
      if (found.size >= 12) break;
    }
    return [...found];
  }

  /** What a search for a filled drawing of a symbol needs to know: there are few, and a site registers the rest (#375). Empty for any other search. */
  iconNote(words: string): string {
    if (!/\b(filled|solid)\b/i.test(words) || this.findIcons(words).length === 0) return '';
    return 'A filled drawing is an icon of its own, named with -filled. The base set has star-filled and thumbs-down-filled, and no filled set has twins for the rest. Register a small icon set of your own with "style": "fill" and name its icon "<set>:<name>", such as in currenticon on a link.';
  }

  /** The variant sets (0063) whose name, block, purpose or variant names have every word of the search, for `find`. */
  findVariants(words: string): { readonly name: string; readonly block: string; readonly purpose: string; readonly variants: readonly string[] }[] {
    this.#catchUp();
    const wanted = words.toLowerCase().split(/\s+/).filter(word => word !== '');
    return Object.values(this.#definition.variants ?? {})
      .map(set => ({ name: set.name, block: set.block, purpose: set.purpose, variants: variantKeys(set) }))
      .filter(set => wanted.length > 0 && wanted.every(word => [set.name, set.block, set.purpose, ...set.variants].join(' ').toLowerCase().includes(word)));
  }

  /**
   * True for a coded block that is registered here and is not in the release. With a library, the release is the
   * locked blocks. From source, the release is the product's own `atoms/` folder, and the rest came by `registerFrom`.
   */
  outsideRelease(name: string): boolean {
    const card = ownValue(this.#definition.entries, name);
    if (card === undefined || card.kind !== 'coded' || this.#definition.locked.includes(name)) return false;
    return this.#definition.locked.length > 0 || !inAtomsFolder(card.file);
  }

  /**
   * Looks words up by key, so nobody opens the words file. A query is a whole key, or a prefix that ends in a dot or a star
   * ("nav." or "nav.*"). Answers in the default language, with the languages that have no text for the key.
   */
  lookWords(queries: readonly string[]): { readonly key: string; readonly text: unknown; readonly missing: readonly string[] }[] {
    this.#catchUp();
    const { words, manifest } = this.#definition;
    const said = ownValue(words, manifest.defaultLanguage) ?? {};
    const keys = new Set<string>();
    for (const query of queries) {
      const prefix = query.endsWith('*') ? query.slice(0, -1) : query.endsWith('.') ? query : undefined;
      for (const key of Object.keys(said)) if (prefix === undefined ? key === query : key.startsWith(prefix)) keys.add(key);
    }
    return [...keys].sort().map(key => ({ key, text: ownValue(said, key), missing: Object.keys(words).filter(language => ownValue(ownValue(words, language), key) === undefined) }));
  }

  /** The brands, scales, APIs and maps a search asks for, as the lines `find` adds. */
  findKinds(words: string): string {
    this.#catchUp();
    return findKinds(this.#definition, words);
  }

  /**
   * One word by its key, in every language that has it, each said to be the site's own or the product's (0139). `find`
   * names words, so `get` gives them. `undefined` when no language has the key.
   */
  word(key: string): { readonly language: string; readonly text: string | PluralForms; readonly product: boolean }[] | undefined {
    this.#catchUp();
    const { words, filledWords, manifest } = this.#definition;
    const said = manifest.languages.flatMap(language => {
      const text = ownValue(ownValue(words, language), key);
      return text === undefined ? [] : [{ language, text, product: (ownValue(filledWords, language) ?? []).includes(key) }];
    });
    return said.length === 0 ? undefined : said;
  }

  /** The behaviours, formatters and names left out on purpose that have this name. `get` gives the first where no block has it. */
  parts(name: string): readonly Got[] {
    return partsNamed(this.#definition, this.recipes, name);
  }

  /**
   * The canned answer the definition keeps for a call, or `undefined`. It is looked up by its name in what was read, never
   * as a path. On your own machine a file changed by hand is read again first, as for `find`.
   */
  cannedAnswer(call: string): unknown {
    if (this.#options.strict !== true) {
      try {
        this.#catchUp();
      } catch {
        // A file is broken while it is typed. What was read last is still answered.
      }
    }
    return Object.hasOwn(this.#definition.contract.calls, call) ? ownValue(this.#definition.mocks, call) : undefined;
  }

  /** One card in the shorthand, or one placed block of it when `at` is given. `undefined` when there is no such thing. */
  get(name: string, at?: string): Got | undefined {
    this.#catchUp();
    if ((at === undefined || at === '') && !Object.hasOwn(this.#definition.entries, name) && !Object.hasOwn(this.#definition.variants ?? {}, name)) {
      const [part] = this.parts(name);
      // A helper of the same name, such as "tone", comes first. `get` gives the part after it.
      if (part !== undefined && ownValue(this.#definition.helpers, name) === undefined) return part;
    }
    const entry = Object.hasOwn(this.#definition.entries, name) ? this.#definition.entries[name] : undefined;
    if (entry === undefined) {
      // A variant set (0063) is read by its name like any card. It is never locked here: the door replaces only the ones it wrote.
      const set = at === undefined || at === '' ? (Object.hasOwn(this.#definition.variants ?? {}, name) ? this.#definition.variants?.[name] : undefined) : undefined;
      if (set === undefined) {
        const helper = at === undefined || at === '' ? ownValue(this.#definition.helpers, name) : undefined;
        return helper === undefined ? undefined : { name, file: `helpers.json: ${name}`, locked: SHIPPED_HELPERS.includes(name), card: shortenItems({ [name]: helper as unknown as Json })[name] };
      }
      const { file: setFile, ...setCard } = set;
      return { name, file: setFile, locked: false, card: setCard as unknown as Json };
    }
    const { file, ...card } = entry;
    const locked = this.#definition.locked.includes(name);
    const composition = (entry.composition ?? []) as CompositionNode[];
    if (at !== undefined && at !== '') {
      const found = locate(structuredClone(composition), at);
      if (found === undefined) return undefined;
      return { name, file, locked, card: shortenNode(found.list[found.index] as CompositionNode, this.#definition.entries) };
    }
    const lines: string[] = [];
    outlineOf(composition, this.#definition.entries, '', 0, lines);
    const said = ownValue(this.#definition.words, this.#definition.manifest.defaultLanguage) ?? {};
    const words = Object.fromEntries([...wordKeys(composition)].sort().map(key => [key, ownValue(said, key) ?? null]));
    return {
      name,
      file,
      locked,
      card: shortenCard(card as unknown as WrittenCard, this.#definition.entries),
      ...(lines.length === 0 ? {} : { outline: lines.join('\n') }),
      ...(Object.keys(words).length === 0 ? {} : { words }),
    };
  }

  /**
   * Checks a change, and writes it when it adds no problem. With `dryRun` nothing is written either way.
   * A change is all or nothing: one part that is refused refuses the whole change.
   */
  register(sent_: Change, options: { dryRun?: boolean; who?: string; maintainer?: boolean } = {}): Answer {
    this.#catchUp();
    const before = this.#definition;
    if (Array.isArray(sent_.recipes) && sent_.recipes.length > MAX_CHANGE_RECIPES) {
      return { accepted: false, version: this.#version, problems: [refusal(`This change names ${sent_.recipes.length} recipes. The most in one change is ${MAX_CHANGE_RECIPES}.`, '(the change)', 'Send them in parts, one after another.')], written: [] };
    }
    // Recipes named in the change become cards first, so every check below is the one a hand-written card gets.
    const unpacked = unpackRecipes(sent_, {
      recipes: this.recipes,
      isCode: name => this.codeRecipe(name) !== undefined,
      has: name => Object.hasOwn(before.entries, name) || Object.hasOwn(before.variants ?? {}, name),
      near: name => closestIn(before, name, (this.#names ??= this.recipes.map(recipe => recipe.name))),
    });
    if (unpacked.problems.length > 0) return { accepted: false, version: this.#version, problems: unpacked.problems.map(one => refusal(one.message, one.where, one.fix)), written: [] };
    const answer = this.#write(unpacked.change, before, options);
    return unpacked.kept.length === 0 ? answer : { ...answer, kept: unpacked.kept };
  }

  #write(given: Change, before: Definition, options: { dryRun?: boolean; who?: string; maintainer?: boolean }): Answer {
    // First of all, before anything walks the change: one that nests too deep would end the service, or hold it for minutes (IR182).
    const deep = [
      ...(given.cards ?? []).filter(card => nestsPast(card, MOST_NESTED)).map(card => String(card['name'])),
      ...Object.entries(given).filter(([part, value]) => part !== 'cards' && nestsPast(value, MOST_NESTED)).map(([part]) => `(the change): ${part}`),
    ];
    if (deep.length > 0) return { accepted: false, version: this.#version, problems: deep.map(nestsTooDeep), written: [] };
    const over = tooMuch(given);
    if (over !== undefined) return { accepted: false, version: this.#version, problems: [over], written: [] };
    const lost = lostName(given);
    const unknown = lost === undefined ? unknownParts(given) : [refusal('"__proto__" cannot be a name, so what it holds would not be kept.', lost, 'Give it another name.')];
    if (unknown.length > 0) return { accepted: false, version: this.#version, problems: unknown, written: [] };
    if (given.cleanUp !== undefined) return this.#cleanUp(given, before, options);
    const languages = [...before.manifest.languages, ...(given.languages ?? []).filter(language => !before.manifest.languages.includes(language))];
    const inLanguages = new Set(languages);
    const refused: Problem[] = absentNames(given, before);
    // `remove.words` is the same as a null for the key in every language, so it takes the same road through the check.
    const defaults = ownValue(before.words, before.manifest.defaultLanguage) ?? {};
    const gone = given.remove?.words ?? [];
    for (const key of gone) {
      if (ownValue(defaults, key) === undefined) refused.push(refusal(`There is no word called "${key}" to remove.`, `words/${before.manifest.defaultLanguage}.json: ${key}`, 'Use get on a page to see the words it uses.'));
    }
    const change: Change =
      gone.length === 0
        ? given
        : { ...given, words: { ...given.words, ...Object.fromEntries(languages.map(language => [language, { ...ownValue(given.words, language), ...Object.fromEntries(gone.map(key => [key, null])) }])) } };
    // A word only the base holds (0139) is the product's. A site changes it by giving its own, and cannot take it out.
    const ownHas = (key: string): boolean => Object.entries(before.words).some(([language, words]) => Object.hasOwn(words, key) && !(ownValue(before.filledWords, language) ?? []).includes(key));
    const products = new Set(Object.values(change.words ?? {}).flatMap(words => Object.entries(words ?? {}).flatMap(([key, value]) => (value === null && !ownHas(key) && Object.values(before.filledWords ?? {}).some(keys => keys.includes(key)) ? [key] : []))));
    for (const key of products) refused.push(refusal(`"${key}" is one of the product's words, so it cannot be taken out.`, `words/${before.manifest.defaultLanguage}.json: ${key}`, `Give your own words under "${key}" to change what it says.`));
    for (const [name, card] of Object.entries(change.formatters ?? {})) {
      // The product gives one formatter of each kind under the kind's own name (0067). A site's own takes another name.
      if ((FORMATTER_KINDS as readonly string[]).includes(name)) refused.push(refusal(`"${name}" is the product's formatter of that kind, so it cannot be changed or taken out.`, `formatters.json: ${name}`, 'Register yours under another name, such as "price" or "distance".'));
      else if (card !== null && !isObject(card)) refused.push(refusal(`The formatter "${name}" is not a card.`, `formatters.json: ${name}`, 'Give { "purpose", "kind", "cases" } and the settings of its kind.'));
      else if (card === null && !Object.hasOwn(this.#ownFormatters(), name) && Object.hasOwn(before.formatters ?? {}, name)) refused.push(refusal(`"${name}" comes with the release, so it cannot be taken out.`, `formatters.json: ${name}`, 'Leave it. A formatter no page uses costs nothing.'));
    }
    for (const [name, card] of Object.entries(change.helpers ?? {})) {
      if (SHIPPED_HELPERS.includes(name)) refused.push(refusal(`"${name}" is one of the product's helpers, so it cannot be changed or taken out.`, `helpers.json: ${name}`, 'Use it as it is, or make your own from it, under a name with a dot such as "stock.tone".'));
      else if (card !== null && !isObject(card)) refused.push(refusal(`The helper "${name}" is not a card.`, `helpers.json: ${name}`, 'Give { "purpose", "value", "takes", "returns", "steps", "gives", "cases" }, or null to take it out.'));
    }
    refused.push(...nameProblems(change, before));
    const written: string[] = [];
    const cards = new Map<string, WrittenCard>();
    // A behaviour's card (0053). Its code is never sent through the door: it lives in a folder named in "registerFrom".
    const behaviourCards = new Map<string, WrittenCard>();
    // A sign-in adapter's card (0060). Its code runs in a site's gateway, so only the owner may add one or point it at code.
    const providerCards = new Map<string, WrittenCard>();
    const sent = new Map<string, string>();
    // A variant set (0063). It holds only names of a block's settings and steps, and the check holds it to that (IR174, IR175).
    const variantCards = new Map<string, WrittenCard>();
    // The tiers file decides what loads on every page, so only the maintainer may change it. It is the door's first rule about which file.
    if (change.tiers !== undefined && options.maintainer !== true) {
      refused.push({ code: 'IR901', severity: 'error', message: `Only the maintainer may change ${TIERS_FILE}, which decides what loads on every page.`, where: TIERS_FILE, fix: `Leave ${TIERS_FILE} out of this change, and ask the maintainer (on a project, one of its owners) to make the tier change while signed in.` });
    }
    // An owner's code runs on every site that activates it, so only the maintainer may add it, point it elsewhere or take it away (record 0034).
    if (options.maintainer !== true) {
      for (const [name, value] of Object.entries(change.owners ?? {})) {
        const had = ownValue(before.owners, name)?.code;
        const wants = isObject(value) ? (value as Record<string, unknown>)['code'] : undefined;
        if (stableJson(had) !== stableJson(wants)) {
          refused.push({ code: 'IR902', severity: 'error', message: `Only the maintainer may change the code of the owner "${name}", which runs on every site that activates it.`, where: `state/${name}.json: code`, fix: `Leave "code" as it is in this change, and ask the maintainer (on a project, one of its owners) to make the code change while signed in.` });
        }
      }
    }
    // The owner's locks bind every writer of this registry, people and AI tools alike, so only the maintainer may set or lift one (0053).
    if (change.locks !== undefined && options.maintainer !== true) {
      refused.push({ code: 'IR905', severity: 'error', message: `Only the maintainer may change ${LOCKS_FILE}, the locks the owner of this registry puts on compositions.`, where: LOCKS_FILE, fix: `Leave ${LOCKS_FILE} out of this change, and ask the maintainer (on a project, one of its owners) to make the lock change while signed in.` });
    } else if (change.locks !== undefined && !isObject(change.locks as Json)) {
      refused.push(refusal(`${LOCKS_FILE} must be a map of compositions.`, LOCKS_FILE, 'Send locks as { "<composition>": { "<handle>.<setting>": "<why it is locked>" } }, or a composition with null to lift its locks.'));
    }
    for (const name of Object.keys(change.owners ?? {})) {
      if (!OWNER_NAME.test(name) || !isFileName(name) || name === 'tiers' || name === LEGACY_OWNER) refused.push(refusal(`"${name}" cannot be the name of an owner.`, `state/${name}.json`, 'Use letters and digits only, starting with a letter, such as "cart". "tiers" and "app" are taken.'));
      else if (ownValue(change.owners, name) !== null && !isObject(ownValue(change.owners, name))) refused.push(refusal(`The owner "${name}" must be an object, with its slices and actions.`, `state/${name}.json`));
    }
    for (const kind of ['state', 'actions'] as const) {
      for (const name of Object.keys(change[kind] ?? {})) {
        const holder = Object.values(before.owners).find(owner => owner.legacy !== true && Object.hasOwn(owner[kind === 'state' ? 'slices' : 'actions'], name));
        if (holder !== undefined) refused.push(refusal(`"${name}" belongs to the owner "${holder.name}", so it is changed there.`, `${holder.file}: ${name}`, `Send the change in "owners", as "${holder.name}".`));
      }
    }

    // Whole cards first, then the small changes, which may build on them.
    for (const given of change.cards ?? []) {
      const name = typeof given['name'] === 'string' ? given['name'] : '';
      // A variant set and a card of any other kind never share a name: not with one that is stored, and not within this change (0063).
      const clash = given['kind'] === 'variants' ? sent.has(name) : Object.hasOwn(before.variants ?? {}, name) || sent.get(name) === 'variants';
      if (name !== '' && clash) {
        refused.push(refusal(`"${name}" is the name of a variant set and of another card, and a variant set shares its name with no card.`, name, 'Give one of them another name.'));
        continue;
      }
      if (name !== '' && !sent.has(name)) sent.set(name, String(given['kind']));
      if (name === '') refused.push(refusal('A card needs a name.', '(the change)'));
      else if (before.locked.includes(name)) refused.push(refusal(`"${name}" comes from the released library and cannot be changed.`, name, 'Register a card of your own with another name.'));
      else if (given['kind'] === 'api' || given['kind'] === 'sign-in' || (given['kind'] === undefined && this.codeRecipe(name) !== undefined)) {
        const kind = this.codeRecipe(name)?.kind ?? String(given['kind']);
        refused.push(refusal(`"${name}" is ${kind === 'api' ? 'an api' : 'a sign-in'} recipe: code for the site to add, not a card. The registry does not keep or run it.`, name, `Use get with the name "${name}" for its README and files, and put them in the site's own code.`));
      }
      else if (given['kind'] === 'behaviour') {
        const had = ownValue(before.behaviours, name);
        const file = had?.file ?? join('behaviours', `${name}.json`);
        const targets = isObject(given['targets']) ? (given['targets'] as Record<string, unknown>) : {};
        // A behaviour's code runs on every site that uses it, so only the maintainer may name it or point it elsewhere, as with an owner's code (IR902).
        if (options.maintainer !== true && stableJson(had?.targets ?? {}) !== stableJson(targets)) {
          refused.push({ code: 'IR903', severity: 'error', message: `Only the maintainer may name or change the code of the behaviour "${name}", which runs on every site that uses it.`, where: `${file}: targets`, fix: 'Leave "targets" as the stored card has them, and ask the maintainer (on a project, one of its owners) to make the code change while signed in.' });
          continue;
        }
        // Its code sits beside its card or in a folder named in "registerFrom", never anywhere else on the machine.
        const folders = [dirname(resolve(this.root, file)), ...(before.manifest.registerFrom ?? []).map(folder => resolve(this.root, folder))];
        const unsafe = Object.entries(targets).filter(([, path]) => typeof path !== 'string' || path === '' || isAbsolute(path) || path.split(/[\\/]/).includes('..') || !folders.some(folder => isInside(folder, resolve(dirname(resolve(this.root, file)), path))));
        for (const [target, path] of unsafe) {
          refused.push({ code: 'IR904', severity: 'error', message: `The behaviour "${name}" names its ${target} code as ${JSON.stringify(path)}, which is not a file beside its card.`, where: `${file}: targets.${target}`, fix: `Give a path relative to the card with no "..", such as "${name}.ts", and put the file beside the card or in a folder named in "registerFrom".` });
        }
        if (unsafe.length === 0) behaviourCards.set(name, given);
      }
      else if (given['kind'] === 'provider') {
        const had = ownValue(before.providers, name);
        const file = had?.file ?? join('providers', `${name}.json`);
        const targets = isObject(given['targets']) ? (given['targets'] as Record<string, unknown>) : {};
        if (options.maintainer !== true && (had === undefined || stableJson(had.targets) !== stableJson(targets))) {
          refused.push({ code: 'IR653', severity: 'error', message: `Only the maintainer may add the sign-in adapter "${name}" or change its code, which runs in every gateway that signs a visitor in with it.`, where: `${file}: targets`, fix: 'Leave the adapter out of this change, and ask the maintainer (on a project, one of its owners) to register it while signed in.' });
          continue;
        }
        const folders = [dirname(resolve(this.root, file)), ...(before.manifest.registerFrom ?? []).map(folder => resolve(this.root, folder))];
        const unsafe = Object.entries(targets).filter(([, path]) => typeof path !== 'string' || path === '' || isAbsolute(path) || path.split(/[\\/]/).includes('..') || !folders.some(folder => isInside(folder, resolve(dirname(resolve(this.root, file)), path))));
        for (const [target, path] of unsafe) {
          refused.push({ code: 'IR654', severity: 'error', message: `The sign-in adapter "${name}" names its ${target} code as ${JSON.stringify(path)}, which is not a file beside its card.`, where: `${file}: targets.${target}`, fix: `Give a path relative to the card with no "..", such as "${name}.ts", and put the file beside the card or in a folder named in "registerFrom".` });
        }
        if (unsafe.length === 0) providerCards.set(name, given);
      }
      else if (given['kind'] === 'variants') {
        const problems = this.#variantSetProblems(name, given, before, variantCards);
        if (problems.length > 0) refused.push(...problems);
        else variantCards.set(name, given);
      }
      else if (given['kind'] === 'coded') refused.push(refusal(`"${name}" is a coded atom, and code is not sent through the door.`, name, `Write the card to a folder of the definition, such as own/${name}.json with its code in own/${name}/web.ts, and name that folder in "registerFrom" in inregister.json ("registerFrom": ["own"]). This registry reads both at its next call, with no restart; a hosted one reads them when it is deployed. The site then runs generate and calls registerOwnBlocks().`));
      else if (given['kind'] !== 'composition') refused.push(refusal(`"${name}" is not a page, a composite, a behaviour or a sign-in provider. Only those can be registered here.`, name, 'A block with its own code is registered from a folder named in inregister.json.'));
      else if (given['targets'] !== undefined) refused.push({ code: 'IR916', severity: 'error', message: `"${name.slice(0, 80)}" is not coded, so its card takes no "targets".`, where: `${name.slice(0, 80)}: targets`, fix: 'Take "targets" out. Only a behaviour names its code through the door, and only the maintainer may send that.' });
      else cards.set(name, given);
    }
    // Edits build on each other: each card is opened once, and the shapes of the cards in this change are read once.
    const shapes = (change.edits ?? []).length === 0 ? {} : { ...before.entries, ...Object.fromEntries([...cards].map(([name, written]) => [name, expandCardShapes(written)])) } as unknown as Definition['entries'];
    const opened = new Map<string, CompositionNode[]>();
    for (const edit of change.edits ?? []) {
      const entry = ownValue(before.entries, edit.card);
      const current = cards.get(edit.card) ?? (entry === undefined ? undefined : (({ file: _file, ...rest }) => rest as unknown as WrittenCard)(entry));
      if (current === undefined || before.locked.includes(edit.card) || !Array.isArray(current['composition'])) {
        refused.push(refusal(`There is no page or composite called "${edit.card}" to change.`, edit.card, 'Use find to look for it, or register it whole.'));
        continue;
      }
      const result = this.#applyEdit(current, edit, shapes, opened);
      if (typeof result === 'string') refused.push(refusal(result, `${edit.card} at "${edit.at}"`, `Use get with the name "${edit.card}" to see its outline and addresses.`));
      else {
        cards.set(edit.card, result);
        (shapes as Record<string, unknown>)[edit.card] = expandCardShapes(result);
      }
    }
    for (const name of change.removeCards ?? []) {
      if (variantCards.has(name)) refused.push(refusal(`The variant set "${name}" is both removed and sent in this change.`, name, 'Send it to replace it, or remove it, not both.'));
    }
    // Variant sets this change takes out: the ones named, and the door-written ones of a block that is being removed (0063).
    const goneSets = new Set<string>();
    for (const name of change.removeCards ?? []) {
      const set = Object.hasOwn(before.variants ?? {}, name) ? before.variants?.[name] : undefined;
      if (ownValue(before.entries, name) === undefined && set !== undefined) {
        if (set.file === variantFile(name)) goneSets.add(name);
        else refused.push(refusal(`The variant set "${name}" comes from ${set.file}, not from a register call, so it cannot be removed here.`, name));
        continue;
      }
      for (const own of Object.values(before.variants ?? {})) if (own.block === name && own.file === variantFile(own.name)) goneSets.add(own.name);
      if (ownValue(before.entries, name) === undefined) refused.push(refusal(`There is no entry called "${name}" to remove.`, name));
      else if (before.locked.includes(name)) refused.push(refusal(`"${name}" comes from the released library and cannot be removed.`, name));
    }
    for (const language of Object.keys(change.words ?? {})) {
      if (!inLanguages.has(language)) refused.push(refusal(`"${language}" is not one of this definition's languages.`, 'inregister.json', `To add it, put "languages": ["${language}"] in the same change as its words. The languages are ${before.manifest.languages.join(', ')}.`));
    }
    for (const byLanguage of Object.values(change.content ?? {})) {
      for (const language of Object.keys(byLanguage)) {
        if (!inLanguages.has(language)) refused.push(refusal(`"${language}" is not one of this definition's languages.`, 'inregister.json', `To add it, put "languages": ["${language}"] in the same change. The languages are ${before.manifest.languages.join(', ')}.`));
      }
    }
    for (const language of change.languages ?? []) {
      if (!/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(language) || !isFileName(language)) refused.push(refusal(`"${language}" is not a language code.`, 'inregister.json', 'Use a code such as "es" or "pt-BR".'));
    }
    // A brand the definition does not have is a new one (0007). It is data held to the same check as any brand, so any
    // writer may add one, as with a language.
    const newBrands = Object.keys(change.brands ?? {}).filter(brand => brand !== 'shared' && !before.manifest.brands.includes(brand));
    if (newBrands.length > 0) refused.push(...this.#newBrandProblems(newBrands, change.brands ?? {}, before));
    for (const [brand, settings] of Object.entries(change.brands ?? {})) {
      if (!isObject(settings as Json)) {
        refused.push(refusal(`The brand "${brand}" was not sent with settings. "brands" cannot take a brand out, so nothing changes for the pages and sites that show it.`, `brands/${brand}.css`, `Send { "--setting": "value" }. The maintainer takes a brand out with "remove": { "brands": ["${brand}"] }, once nothing uses it.`));
        continue;
      }
      for (const [setting, value] of Object.entries(settings)) {
        const why = typeof value !== 'string' ? undefined : unsafeBrandText(setting, value, before.optionalSettings[setting]?.kind);
        if (value !== null && typeof value !== 'string') refused.push(refusal(`In brand "${brand}", "${setting}" is not text.`, `brands/${brand}.css: ${setting}`, `Write "${setting}" as text in quotes, or null to take it out.`));
        else if (why !== undefined) refused.push(refusal(`In brand "${brand}", ${why}. A value may not hold ; { } < /* */ a backslash, a new line or @import, may call only the plain colour, length and timing functions, and must close its quotes.`, `brands/${brand}.css: ${setting}`, `Write "${setting}" as a plain value such as a colour, a length or a font stack.`));
      }
    }
    for (const side of SIDE_NAMES) {
      for (const [brand, settings] of Object.entries(change[side] ?? {})) {
        const file = sideFile(brand, side);
        if (!isObject(settings as Json)) {
          refused.push(refusal(`The ${SIDE_WORDS[side]} of "${brand}" was not sent with settings.`, file, 'Send { "--setting": "value" }, or null for a setting to take out.'));
          continue;
        }
        for (const [setting, value] of Object.entries(settings)) {
          const why = typeof value !== 'string' ? undefined : unsafeBrandText(setting, value, before.optionalSettings[setting]?.kind);
          if (value !== null && typeof value !== 'string') refused.push(refusal(`On the ${SIDE_WORDS[side]} of brand "${brand}", "${setting}" is not text.`, `${file}: ${setting}`, `Write "${setting}" as text in quotes, or null to take it out.`));
          else if (why !== undefined) refused.push(refusal(`On the ${SIDE_WORDS[side]} of brand "${brand}", ${why}. A value may not hold ; { } < /* */ a backslash, a new line or @import, may call only the plain colour, length and timing functions, and must close its quotes.`, `${file}: ${setting}`, `Write "${setting}" as a plain value such as a colour.`));
        }
      }
    }
    refused.push(...scaleStepProblems(change.scales, before), ...apiMapProblems(change.apis, change.maps));
    // Brands and steps to take out (0135). Only the maintainer's word takes one.
    const asked = askedToTakeOut(change.remove, change, before, this.root, options.maintainer === true);
    refused.push(...asked.problems);
    const places = regionsAfter(change, before.manifest, options.maintainer === true);
    refused.push(...places.problems);
    for (const set of change.assets?.iconSets ?? []) {
      const name = typeof set.name === 'string' ? set.name : '';
      if (!SET_NAME.test(name) || !isFileName(name)) refused.push(refusal(`"${name}" is not a safe file name for an icon set.`, '(the change)', 'Use lowercase letters, digits and hyphens, such as "brandmarks".'));
      else if (JSON.stringify(set).length > MAX_SET_BYTES) refused.push(refusal(`The icon set "${name}" is too large. The most is 2 MB.`, `assets/${name}.json`, 'Register fewer icons, or split them into more than one set.'));
    }
    for (const image of change.assets?.images ?? []) {
      const name = typeof image.name === 'string' ? image.name : '';
      if (!SET_NAME.test(name) || !isFileName(name)) refused.push(refusal(`"${name}" is not a safe file name for an image.`, '(the change)', 'Use lowercase letters, digits and hyphens, such as "logo".'));
      else if (JSON.stringify(image).length > MAX_SET_BYTES) refused.push(refusal(`The image "${name}" is too large. The most is 2 MB.`, `assets/${name}.json`, 'Name fewer variants.'));
    }
    for (const font of change.assets?.fonts ?? []) {
      const name = typeof font.name === 'string' ? font.name : '';
      if (!SET_NAME.test(name) || !isFileName(name)) refused.push(refusal(`"${name}" is not a safe file name for a font.`, '(the change)', 'Use lowercase letters, digits and hyphens, such as "brand-sans".'));
      else if (JSON.stringify(font).length > MAX_SET_BYTES) refused.push(refusal(`The font "${name}" is too large. The most is 2 MB.`, `assets/${name}.json`, 'Name fewer faces, or split them into more than one font.'));
    }
    // Assets and stored files to take out. Each must be this definition's own: a library's asset or the base icon set cannot go.
    const goneAssets: { kind: 'fonts' | 'iconSets' | 'images'; name: string; path: string }[] = [];
    const lockedAssets = new Set(before.lockedAssets ?? []);
    for (const name of change.remove?.assets ?? []) {
      const kind = Object.hasOwn(before.fonts, name) ? 'fonts' : Object.hasOwn(before.iconSets, name) ? 'iconSets' : Object.hasOwn(before.images, name) ? 'images' : undefined;
      const file = kind === undefined ? undefined : ownValue<{ readonly file?: string }>(before[kind], name)?.file;
      const path = file === undefined ? undefined : this.#ownAssetPath(join(this.root, file), 'assets');
      if (kind === undefined) refused.push(refusal(`There is no font, icon set or image called "${name}" to remove.`, `assets/${name}.json`, 'Run the check: IR830 names each asset nothing uses.'));
      else if (path === undefined || lockedAssets.has(name) || name === before.baseIconSet) refused.push(refusal(`"${name}" is not this definition's own asset, so it cannot be removed here.`, file ?? name));
      else goneAssets.push({ kind, name, path });
    }
    const goneFiles: { hash: string; path: string }[] = [];
    const goneHashes = new Set(change.remove?.files ?? []);
    for (const hash of change.remove?.files ?? []) {
      const stored = Object.hasOwn(before.assetFiles, hash) ? before.assetFiles[hash] : undefined;
      const path = stored === undefined ? undefined : this.#ownAssetPath(stored.path, join('assets', 'files'));
      if (stored === undefined) refused.push(refusal(`There is no stored file ${hash.slice(0, 12)} to remove.`, 'assets/files', 'Give the whole sha256 of a stored file. Run the check: IR831 names each file nothing uses.'));
      else if (path === undefined || lockedAssets.has(hash)) refused.push(refusal(`The file ${hash.slice(0, 12)} is not this definition's own, so it cannot be removed here.`, 'assets/files'));
      else goneFiles.push({ hash, path });
    }
    const canned = cannedAnswers(this.root, before, change.calls, change.mocks);
    refused.push(...canned.refused.map(one => refusal(one.message, `mocks: ${one.name}`, 'Name a call the definition has, or one this change adds in "calls".')));
    if (refused.length > 0) return { accepted: false, version: this.#version, problems: refused, written: [] };

    // Where each card lives, so the check can name the file.
    const fileOf = (name: string, card: WrittenCard): string => ownValue(before.entries, name)?.file ?? join(card['level'] === 'page' ? 'pages' : 'compositions', `${name}.json`);
    const shapeProblems: string[] = [];
    const contract = {
      calls: this.#items(change.calls, 'calls', shapeProblems),
      actions: this.#items(change.actions, 'actions', shapeProblems),
      state: this.#items(change.state, 'state', shapeProblems),
      ...(change.apis === undefined ? {} : { apis: change.apis }),
      ...(change.maps === undefined ? {} : { maps: this.#items(change.maps, 'maps', shapeProblems) }),
      ...(Object.keys(canned.answers).length === 0 ? {} : { mock: canned.answers }),
    };
    const stepFloors = change.scales === undefined ? [] : newStepFloors(before, change.scales);
    const overlay = {
      entries: [...cards.values()],
      ...(behaviourCards.size === 0 ? {} : { behaviours: Object.fromEntries([...behaviourCards].map(([name, card]) => [name, card as unknown as Omit<BehaviourCard, 'file'>])) }),
      // Code a card newly names is read from where it now points, so the check sees that file, or says it is missing.
      ...(behaviourCards.size === 0 ? {} : { behaviourSources: this.#newBehaviourCode(before, behaviourCards) }),
      ...(variantCards.size === 0 ? {} : { variants: Object.fromEntries(variantCards) }),
      ...(providerCards.size === 0 ? {} : { providers: Object.fromEntries(providerCards), providerSources: this.#providerCode(before, providerCards) }),
      ...(change.removeCards === undefined ? {} : { removeEntries: change.removeCards }),
      // A language added here takes the base's words as the loader would give them (0139).
      ...(languages.length === before.manifest.languages.length ? {} : { manifest: { languages } }),
      ...(change.words === undefined ? {} : { words: change.words }),
      ...(change.brands === undefined ? {} : { brands: change.brands }),
      ...Object.fromEntries(SIDE_NAMES.filter(side => change[side] !== undefined).map(side => [side, change[side]])),
      ...(change.content === undefined ? {} : { content: change.content }),
      ...(change.scales === undefined ? {} : { scales: change.scales, floors: stepFloors }),
      // Assets registered through the door are checked too, by name, as the loader would read them. One being removed is null.
      iconSets: { ...Object.fromEntries(goneAssets.filter(gone => gone.kind === 'iconSets').map(gone => [gone.name, null])), ...Object.fromEntries((change.assets?.iconSets ?? []).map(set => [set.name, set])) },
      fonts: { ...Object.fromEntries(goneAssets.filter(gone => gone.kind === 'fonts').map(gone => [gone.name, null])), ...Object.fromEntries((change.assets?.fonts ?? []).map(font => [font.name, { ...font, ...(font.faces === undefined ? { faces: [] } : {}) }])) },
      images: { ...Object.fromEntries(goneAssets.filter(gone => gone.kind === 'images').map(gone => [gone.name, null])), ...Object.fromEntries((change.assets?.images ?? []).map(image => [image.name, image])) },
      ...(change.owners === undefined ? {} : { owners: change.owners }),
      ...(change.tiers === undefined ? {} : { tiers: change.tiers }),
      ...(change.locks === undefined ? {} : { locks: change.locks }),
      ...(change.formatters === undefined ? {} : { formatters: change.formatters }),
      ...(change.helpers === undefined ? {} : { helpers: this.#items(change.helpers, 'helpers', shapeProblems) }),
      contract,
    } as unknown as Overlay;
    let candidate = applyOverlay(before, overlay, '(registered)');
    // A new set is named by the file it will be written to, so a problem says where to look.
    if (goneSets.size > 0) candidate = withoutSets(candidate, before, goneSets);
    if (variantCards.size > 0) candidate = { ...candidate, variants: Object.fromEntries(Object.entries(candidate.variants ?? {}).map(([name, set]) => [name, variantCards.has(name) ? { ...set, file: variantFile(name) } : set])) };
    if (languages.length !== before.manifest.languages.length) candidate = { ...candidate, manifest: { ...candidate.manifest, languages } };
    if (places.changed) candidate = { ...candidate, manifest: withRegions(candidate.manifest, places) };
    if (newBrands.length > 0) {
      // Held as the loader will read it: listed, named, and each optional setting it leaves out filled in.
      const full = newBrands.map(brand => [brand, fillOptional(candidate.brands[brand] ?? {}, candidate.sharedTokens, before.optionalSettings)] as const);
      candidate = {
        ...candidate,
        manifest: { ...candidate.manifest, brands: [...candidate.manifest.brands, ...newBrands], brandNames: { ...candidate.manifest.brandNames, ...Object.fromEntries(newBrands.map(brand => [brand, brand])) } },
        brands: { ...candidate.brands, ...Object.fromEntries(full.map(([brand, one]) => [brand, one.tokens])) },
        filled: { ...candidate.filled, ...Object.fromEntries(full.map(([brand, one]) => [brand, one.filled])) },
      };
    }
    if (goneFiles.length > 0) candidate = { ...candidate, assetFiles: Object.fromEntries(Object.entries(candidate.assetFiles).filter(([hash]) => !goneHashes.has(hash))) };
    const takesOut = asked.taken.brands.length > 0 || Object.keys(asked.taken.steps).length > 0;
    if (takesOut) {
      candidate = withoutTaken(candidate, asked.taken);
      refused.push(...stillUsed(candidate, asked.taken));
    }
    // A font a brand still draws in would only bring a warning (IR816), so the door refuses its removal itself.
    const drawn = new Set(Object.values([candidate.sharedTokens, ...Object.values(candidate.brands)]).flatMap(tokens => Object.entries(tokens).flatMap(([setting, value]) => (setting.startsWith('--font-') ? [firstFamily(value)] : []))));
    for (const gone of goneAssets.filter(gone => gone.kind === 'fonts')) {
      const family = ownValue(before.fonts, gone.name)?.family;
      if (family !== undefined && drawn.has(family)) refused.push(refusal(`The font "${gone.name}" cannot be removed: a brand still draws in "${family}".`, gone.path, `Put another family first in that brand's --font-* setting in the same change, then remove "${gone.name}".`));
    }
    if (refused.length > 0) return { accepted: false, version: this.#version, problems: refused, written: [] };
    candidate = { ...candidate, entries: Object.fromEntries(Object.entries(candidate.entries).map(([name, card]) => [name, cards.has(name) ? ({ ...card, file: fileOf(name, cards.get(name) as WrittenCard) } as Card) : card])) };

    // No locks left is no file at all, as the loader reads it.
    if (candidate.locks !== undefined && Object.keys(candidate.locks).length === 0) {
      const { locks: _locks, ...rest } = candidate;
      candidate = rest;
    }

    // Small edits add up: a card is held to the same depth as it will be written, or it could not be read again.
    for (const name of cards.keys()) {
      const written = Object.hasOwn(candidate.entries, name) ? candidate.entries[name] : undefined;
      if (written === undefined) continue;
      const { file, ...long } = written;
      if (nestsPast(long, MOST_NESTED) && nestsPast(shortenCard(long as unknown as WrittenCard, candidate.entries), MOST_NESTED)) refused.push(nestsTooDeep(file));
    }
    if (refused.length > 0) return { accepted: false, version: this.#version, problems: refused, written: [] };

    // Every page is checked again, so a lock that would break a use that already sets it is refused (IR308).
    // A change with this many more errors than the definition has now is refused whatever they are, so the check stops there.
    const now = roomFor(this.#checked());
    let after: Problem[];
    try {
      // Values of brands that are already here change nothing for a rule that reads no brand, so only the others run again.
      // The shared settings are not a brand's: rules of every kind read them.
      // A change that takes anything out runs every rule.
      const brandsOnly = !takesOut && newBrands.length === 0 && !Object.hasOwn(change.brands ?? {}, 'shared') && Object.entries(change).every(([part, value]) => part === 'brands' || value === undefined);
      after = this.#check(candidate, { errors: now.errors + MOST_FOUND, letters: now.letters + MOST_FOUND_LETTERS }, brandsOnly ? this.#checkedByRule() : undefined).problems;
    } catch (thrown) {
      if (!(thrown instanceof TooMuchFound)) throw thrown;
      return { accepted: false, version: this.#version, problems: [refusal(`This change has more than ${MOST_FOUND} problems, too many to list.`, '(the change)', 'Send a few of its cards first, with the words and calls they need. Put right what the check says of them, then send the rest in parts.')], written: [] };
    }
    const old = new Set(this.#checked().map(problemKey));
    // A definition with more to follow than the check can is not read to the end (IR672), so what a change adds may be missed.
    // While it stays so, that problem refuses every change, though it is not new.
    const fresh = after.filter(problem => problem.severity === 'error' && (problem.code === 'IR672' || !old.has(problemKey(problem))));
    const added = [
      ...shapeProblems.map(problem => refusal(problem, '(the change)')),
      ...this.#writingProblems(cards, candidate),
      ...(change.locks === undefined ? [] : locksThatBreak(change.locks, before, fresh)),
      // A login or a secret goes to a new place only on the maintainer's word (0127).
      ...(options.maintainer === true ? [] : newSends(before, candidate)),
      ...fresh,
    ];
    if (added.length > 0) return { accepted: false, version: this.#version, problems: added, written: [] };
    const warnings = after.filter(problem => problem.severity === 'warning' && !old.has(problemKey(problem)));
    // The door cannot see which release a site runs, so it says it once, with the first helper.
    const hasOwn = (definition: Definition): boolean => Object.keys(definition.helpers).some(name => !SHIPPED_HELPERS.includes(name));
    if (hasOwn(candidate) && !hasOwn(before)) warnings.push({ ...refusal('This is the first helper of your own here. A site that follows this registry must run release 0.12.0 or later, or a page that uses one will not draw.', 'helpers.json', 'Move each site to 0.12.0 before a page uses it.'), severity: 'warning' });

    // Accepted: work out every write and removal first, then put them all in place or none of them. A dry run stops before that.
    const writes = new Map<string, string>();
    const removals: string[] = [];
    for (const [name, card] of cards) {
      const { file: _file, ...long } = ownValue(candidate.entries, name) as Card;
      writes.set(fileOf(name, card), print(shortenCard(long as unknown as WrittenCard, candidate.entries)));
    }
    for (const [name, card] of variantCards) writes.set(variantFile(name), print(card as unknown as Json));
    for (const [name, card] of providerCards) writes.set(ownValue(before.providers, name)?.file ?? join('providers', `${name}.json`), print(card as unknown as Json));
    for (const [name, card] of behaviourCards) writes.set(ownValue(before.behaviours, name)?.file ?? join('behaviours', `${name}.json`), print(card as unknown as Json));
    for (const name of change.removeCards ?? []) {
      const file = ownValue(before.entries, name)?.file;
      if (file !== undefined) removals.push(file);
    }
    for (const name of goneSets) removals.push(variantFile(name));
    if (languages.length !== before.manifest.languages.length || newBrands.length > 0 || asked.taken.brands.length > 0 || places.changed) {
      const held = JSON.parse(readFileSync(join(this.root, 'inregister.json'), 'utf8')) as Record<string, Json>;
      const manifest = places.changed ? withRegions(held, places) : held;
      const { brands, brandNames } = candidate.manifest;
      writes.set('inregister.json', print({ ...manifest, ...(languages.length === before.manifest.languages.length ? {} : { languages }), ...(newBrands.length === 0 && asked.taken.brands.length === 0 ? {} : { brands, brandNames }) }));
    }
    const split = existsSync(join(this.root, 'words', before.manifest.defaultLanguage)) && !existsSync(join(this.root, 'words', `${before.manifest.defaultLanguage}.json`));
    for (const [language, changed] of Object.entries(change.words ?? {})) {
      // The words the base fills are not written: the site's files hold its own (0139).
      const all = ownWords(ownValue(candidate.words, language) ?? {}, ownValue(candidate.filledWords, language));
      if (!split && !existsSync(join(this.root, 'words', language))) {
        writes.set(join('words', `${language}.json`), `${JSON.stringify(all, null, 2)}\n`);
        continue;
      }
      // Split by area: write only the areas this change touched, and drop an area that is now empty.
      for (const area of new Set(Object.keys(changed).map(wordArea))) {
        const inArea = Object.fromEntries(Object.entries(all).filter(([key]) => wordArea(key) === area));
        const path = join('words', language, `${area}.json`);
        if (Object.keys(inArea).length > 0) writes.set(path, `${JSON.stringify(inArea, null, 2)}\n`);
        else if (existsSync(join(this.root, path))) removals.push(path);
      }
    }
    for (const [key, byLanguage] of Object.entries(change.content ?? {})) {
      for (const [language, content] of Object.entries(byLanguage)) writes.set(join('content', `${key}.${language}.json`), `${JSON.stringify(content, null, 2)}\n`);
    }
    for (const [brand, settings] of Object.entries(change.brands ?? {})) {
      const path = join('brands', `${brand}.css`);
      writes.set(path, withSettings(existsSync(join(this.root, path)) ? readFileSync(join(this.root, path), 'utf8') : '', settings));
    }
    // Only a brand the definition has gets a file, so no name sent here reaches outside its folder.
    for (const side of SIDE_NAMES) {
      for (const [brand, settings] of Object.entries(change[side] ?? {})) {
        if (!candidate.manifest.brands.includes(brand)) continue;
        const path = sideFile(brand, side);
        const held = existsSync(join(this.root, path));
        if (ownValue(candidate.sides?.[side], brand) !== undefined) writes.set(path, withSettings(held ? readFileSync(join(this.root, path), 'utf8') : '', settings));
        else if (held) removals.push(path);
      }
    }
    if (change.scales !== undefined && Object.keys(change.scales).length > 0) writes.set(join('brands', 'scales.json'), scalesFile(this.root, before, candidate, change.scales));
    if (stepFloors.length > 0) {
      const path = join(this.root, 'brands', 'floors.json');
      const held = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Json[]) : [];
      writes.set(join('brands', 'floors.json'), print([...held, ...stepFloors] as unknown as Json));
    }
    if (change.apis !== undefined) writes.set(join('contract', 'apis.json'), print((candidate.contract.apis ?? {}) as unknown as Json));
    if (change.maps !== undefined) writes.set(join('contract', 'maps.json'), print(shortenItems((candidate.contract.maps ?? {}) as unknown as Record<string, Json>)));
    for (const [name, answer] of Object.entries(canned.answers)) {
      if (answer === null) removals.push(cannedFile(name));
      else writes.set(cannedFile(name), `${JSON.stringify(answer, null, 2)}\n`);
    }
    for (const set of change.assets?.iconSets ?? []) writes.set(join('assets', `${set.name}.json`), `${JSON.stringify(set, null, 2)}\n`);
    for (const image of change.assets?.images ?? []) writes.set(join('assets', `${image.name}.json`), `${JSON.stringify(image, null, 2)}\n`);
    for (const font of change.assets?.fonts ?? []) writes.set(join('assets', `${font.name}.json`), `${JSON.stringify(font, null, 2)}\n`);
    for (const gone of [...goneAssets, ...goneFiles]) if (!writes.has(gone.path)) removals.push(gone.path);
    for (const kind of ['calls', 'actions', 'state'] as const) {
      if (change[kind] === undefined) continue;
      // The old central files hold only what no owner's file holds.
      const own = kind === 'calls' ? candidate.contract.calls : kind === 'state' ? (candidate.owners[LEGACY_OWNER]?.slices ?? {}) : (candidate.owners[LEGACY_OWNER]?.actions ?? {});
      writes.set(join('contract', `${kind}.json`), print(shortenItems(own as unknown as Record<string, Json>)));
    }
    if (change.formatters !== undefined) {
      const sent = Object.entries(change.formatters);
      const kept = Object.entries(this.#ownFormatters()).filter(([name]) => !Object.hasOwn(change.formatters ?? {}, name));
      writes.set('formatters.json', print(Object.fromEntries([...kept, ...sent.filter(([, card]) => card !== null)])));
    }
    if (change.helpers !== undefined) {
      // Only what was sent changes: the file may be missing, or hold the product's own as well.
      const path = join(this.root, 'helpers.json');
      const held = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, Json>) : {};
      const sent = Object.fromEntries(Object.keys(change.helpers).flatMap(name => (Object.hasOwn(candidate.helpers, name) ? [[name, candidate.helpers[name] as Json]] : [])));
      const kept = Object.fromEntries(Object.entries(held).filter(([name]) => !Object.hasOwn(change.helpers ?? {}, name)));
      writes.set('helpers.json', print({ ...kept, ...shortenItems(sent) }));
    }
    for (const [name, value] of Object.entries(change.owners ?? {})) {
      const path = join('state', `${name}.json`);
      const owner = ownValue(candidate.owners, name);
      if (value === null || owner === undefined) {
        if (existsSync(join(this.root, path))) removals.push(path);
      } else writes.set(path, print(ownerToFile(owner) as unknown as Json));
    }
    if (change.tiers !== undefined) {
      if (change.tiers === null) {
        if (existsSync(join(this.root, TIERS_FILE))) removals.push(TIERS_FILE);
      }
      else writes.set(TIERS_FILE, print(change.tiers));
    }
    if (change.locks !== undefined) {
      if (candidate.locks !== undefined) writes.set(LOCKS_FILE, print(candidate.locks as Json));
      else if (existsSync(join(this.root, LOCKS_FILE))) removals.push(LOCKS_FILE);
    }

    takenFiles(this.root, candidate, asked.taken, writes, removals);

    // Older errors where this change writes are said. A brand change touches the brands' rules too, such as floors.json,
    // where an error may wait for the very settings that were sent, such as the colours of a step added by hand.
    const touched = [...writes.keys(), ...(change.brands === undefined && SIDE_NAMES.every(side => change[side] === undefined) ? [] : ['brands/'])];
    const left = after.filter(problem => problem.severity === 'error' && touched.some(file => problem.where.startsWith(file)));
    const standing = left.length === 0 ? {} : { standing: left };

    const misplaced = this.#placeProblems([...writes.keys(), ...removals], before);
    if (misplaced.length > 0) return { accepted: false, version: this.#version, problems: misplaced, written: [] };
    if (writes.size + removals.length === 0) return { accepted: false, version: this.#version, problems: [refusal('There is nothing in this change to register, so nothing was written.', '(the change)', `Send at least one thing to add, change or take out. A change takes ${Object.keys(CHANGE_PARTS).join(', ')}.`)], written: [] };
    if (options.dryRun === true) return { accepted: true, version: this.#version, problems: warnings, written: [], ...standing };

    const adding = { bytes: [...writes.values()].reduce((sum, text) => sum + Buffer.byteLength(text), 0), files: [...writes.keys()].filter(path => !existsSync(join(this.root, path))).length };
    const full = this.#options.room?.(adding);
    if (full !== undefined) return { accepted: false, version: this.#version, problems: [refusal(full, '(the definition folder)', 'Remove something that is not needed, then send the change again.')], written: [] };
    // A stored file this change names, or takes out, is no longer one that nothing has named (0135).
    const unnamed = neverNamed(this.root);
    const still = unnamed.filter(hash => !goneHashes.has(hash) && ![...writes.values()].some(text => text.includes(hash)));
    if (still.length < unnamed.length) writes.set(UPLOADS_FILE, uploadsText(still));
    const failure = this.#putInPlace(writes, removals);
    if (failure !== undefined) return { accepted: false, version: this.#version, problems: [refusal(`Nothing was written. ${failure}`, '(the definition folder)', 'Check that the folder can be written to, then send the change again.')], written: [] };
    written.push(...writes.keys(), ...removals);

    // The files are in place. The version goes up and everyone is told, always together.
    this.#adopt(written, options.who, true);
    if (this.#outDir !== undefined) {
      try {
        writeGenerated(this.#definition, this.#outDir, this.#filesDir === undefined ? {} : { files: this.#filesDir });
      } catch (problem) {
        warnings.push({ code: 'IR900', severity: 'warning', message: `The change was accepted and written, but the generated files could not be written: ${problem instanceof Error ? problem.message : String(problem)}`, where: this.#outDir });
      }
    }
    this.#postGenerate();
    return { accepted: true, version: this.#version, problems: warnings, written, ...standing };
  }

  /**
   * The clean-up of unused files (0135). Only a file on the list of those nothing has named, that no file of the definition
   * names now and that is the definition's own, is listed or taken out.
   */
  #cleanUp(change: Change, before: Definition, options: { dryRun?: boolean; who?: string }): Answer {
    const no = (code: string, message: string, fix: string): Answer => ({ accepted: false, version: this.#version, problems: [{ code, severity: 'error', message, where: '(the change): cleanUp', fix }], written: [] });
    const { cleanUp, ...rest } = change;
    if (Object.values(rest).some(part => part !== undefined)) return no('IR912', '"cleanUp" is sent alone, so what it takes out is what it listed.', 'Send the rest of the change in a call of its own.');
    if (cleanUp !== 'list' && !(Array.isArray(cleanUp) && cleanUp.length > 0 && cleanUp.every(hash => typeof hash === 'string'))) return no('IR912', '"cleanUp" is "list", or the hashes of the files to take out.', 'Send { "cleanUp": "list" } first.');
    const listed = neverNamed(this.root);
    const named = namedIn([this.root, ...(before.manifest.registerFrom ?? []).map(folder => resolve(this.root, folder))], listed);
    // Content handed in for a page may name a file stored after it came, or one whose strike could not be written.
    for (const hash of listed) if ([...this.#handedIn.values()].some(text => text.includes(hash))) named.add(hash);
    const locked = new Set(before.lockedAssets ?? []);
    const free = new Map(
      listed.flatMap(hash => {
        const stored = named.has(hash) || locked.has(hash) ? undefined : ownValue(before.assetFiles, hash);
        const path = stored === undefined ? undefined : this.#ownAssetPath(stored.path, join('assets', 'files'));
        return stored === undefined || path === undefined ? [] : [[hash, { path, size: stored.bytes }] as const];
      }),
    );
    if (cleanUp === 'list') {
      const problems: Problem[] = [...free].map(([hash, file]) => ({ code: 'IR910', severity: 'warning', message: `The clean-up would take out ${hash}, ${file.size} bytes, which nothing has named since it was uploaded. Content kept only in an outside system is not seen: check it does not use this file.`, where: file.path, fix: `Send { "cleanUp": ["${hash}"] }, with each hash to take out.` }));
      return { accepted: true, version: this.#version, problems, written: [] };
    }
    const wrong = cleanUp.filter(hash => !free.has(hash));
    if (wrong.length > 0) return no('IR911', `The clean-up cannot take out ${wrong.map(hash => `"${hash.slice(0, 12)}"`).join(', ')}. Something names it, or once did, or there is no such stored file.`, 'Send { "cleanUp": "list" } and give hashes from its answer, whole.');
    if (options.dryRun === true) return { accepted: true, version: this.#version, problems: [], written: [] };
    const removals = [...new Set(cleanUp)].map(hash => free.get(hash)!.path);
    const writes = new Map([[UPLOADS_FILE, uploadsText(listed.filter(hash => !cleanUp.includes(hash)))]]);
    const failure = this.#putInPlace(writes, removals);
    if (failure !== undefined) return no('IR900', `Nothing was removed. ${failure}`, 'Check that the folder can be written to, then send the change again.');
    const written = [...writes.keys(), ...removals];
    this.#adopt(written, options.who, true);
    return { accepted: true, version: this.#version, problems: [], written };
  }

  /** Content handed in for a page and held in memory (`PUT /content/<page>`), as text, by page. */
  readonly #handedIn = new Map<string, string>();

  /**
   * Takes note of content handed in for a page: what it names is in use (0135). Such a file is struck from the list of
   * those nothing has named, so it stays struck after a restart, when the content itself is gone.
   */
  noteContent(page: string, content: unknown): void {
    this.#catchUp();
    const text = JSON.stringify(content) ?? '';
    this.#handedIn.set(page, text);
    const unnamed = neverNamed(this.root);
    const still = unnamed.filter(hash => !text.includes(hash));
    if (still.length < unnamed.length && this.#putInPlace(new Map([[UPLOADS_FILE, uploadsText(still)]]), []) === undefined) this.#adopt([UPLOADS_FILE], undefined, true);
  }

  /** What stops each brand the definition does not have from being added. */
  #newBrandProblems(names: readonly string[], sent: NonNullable<Change['brands']>, before: Definition): Problem[] {
    const out: Problem[] = [];
    const listed = before.manifest.brands;
    if (listed.length + names.length > MAX_BRANDS) out.push(refusal(`This would make ${listed.length + names.length} brands. The most the door adds up to is ${MAX_BRANDS}.`, 'inregister.json', `Change a brand that is there. The brands are ${listed.join(', ')}.`));
    const main = before.manifest.defaultBrand;
    // What the default brand's own file sets. A brand's `--palette-` values are its own, so they are not asked for.
    const file = join(this.root, 'brands', `${main}.css`);
    const needed = Object.keys(existsSync(file) ? parseTokens(readFileSync(file, 'utf8')).tokens : {}).filter(setting => !setting.startsWith('--palette-'));
    for (const name of names) {
      // "constructor" reads as a name, and every object already has one.
      if (!SET_NAME.test(name) || name.length > MAX_BRAND_NAME || name in {}) {
        out.push(refusal(`"${name}" cannot be the name of a brand.`, '(the change): brands', `Use lowercase letters, digits and hyphens, at most ${MAX_BRAND_NAME} of them, such as "draft-dark".`));
        continue;
      }
      const given = ownValue(sent, name) ?? {};
      const missing = needed.filter(setting => typeof ownValue(given, setting) !== 'string');
      if (missing.length > 0) out.push(refusal(`"${name}" is not one of this definition's brands. To add it, send every setting the default brand "${main}" sets. Missing: ${missing.join(', ')}.`, `brands.${name}`, `The brands are ${listed.join(', ')}. To add "${name}", send all of them with its own values, in one change.`));
      else if (existsSync(join(this.root, 'brands', `${name}.css`))) out.push(refusal(`brands/${name}.css is there already, and inregister.json does not list it, so it is not written over.`, `brands/${name}.css`, 'List it in inregister.json, or give the new brand another name.'));
    }
    return out;
  }

  /**
   * Runs the manifest's `postGenerate` command, when this registry was asked to. It runs on its own: the answer to the
   * change does not wait for it, and how it ended is said in the log. A change that comes while it runs asks for one more
   * run after it, so two never run together. It gets a short list of environment variables, not the service's own.
   */
  #postGenerate(): void {
    const command = this.#definition.manifest.postGenerate;
    if (!this.#runPostGenerate || command === undefined || command.trim() === '') return;
    if (this.#postRunning) {
      this.#postAgain = true;
      return;
    }
    this.#postRunning = true;
    const env: Record<string, string> = {};
    for (const name of ['PATH', 'HOME', 'USERPROFILE', 'SystemRoot', 'ComSpec', 'TMPDIR', 'TEMP', 'TMP', 'LANG', 'SHELL']) {
      const value = process.env[name];
      if (value !== undefined) env[name] = value;
    }
    env['INREGISTER_VERSION'] = String(this.#version);
    if (this.#outDir !== undefined) env['INREGISTER_OUT_DIR'] = this.#outDir;
    let said = '';
    let finished = false;
    const done = (ok: boolean, why: string): void => {
      if (finished) return;
      finished = true;
      this.#postRunning = false;
      const tail = said.trim().split('\n').slice(-6).join('\n');
      const message = ok ? 'the postGenerate command ran' : `the postGenerate command failed: ${why}.${tail === '' ? '' : `\n${tail}`} Run "${command}" yourself in ${this.root} and fix what it says.`;
      this.#options.log?.(`postGenerate: ${message}`);
      this.#options.onPostGenerate?.({ ok, message });
      if (this.#postAgain) {
        this.#postAgain = false;
        this.#postGenerate();
      }
    };
    try {
      const child = spawn(command, { cwd: this.root, shell: true, env, stdio: ['ignore', 'pipe', 'pipe'] });
      const timer = setTimeout(() => child.kill('SIGKILL'), POST_GENERATE_MS);
      timer.unref();
      child.stdout.on('data', (chunk: Buffer) => (said = `${said}${chunk.toString()}`.slice(-2000)));
      child.stderr.on('data', (chunk: Buffer) => (said = `${said}${chunk.toString()}`.slice(-2000)));
      child.once('error', problem => {
        clearTimeout(timer);
        done(false, problem.message);
      });
      child.once('close', code => {
        clearTimeout(timer);
        done(code === 0, `it exited with ${String(code)}`);
      });
    } catch (problem) {
      done(false, problem instanceof Error ? problem.message : String(problem));
    }
  }

  /**
   * Takes in one asset file, as its bytes: a WOFF2 font or an image. The door for files: what a file is, is found from
   * its bytes, never from its name or what the sender says. Only a readable WOFF2 or a PNG, JPEG, WebP, AVIF or SVG gets
   * in, under the SHA-256 of its bytes, at `assets/files/<sha256>.<type>`. An SVG that could carry script, an event
   * attribute or a reference outside itself is refused, not cleaned. The same bytes again change nothing. A refused file
   * writes nothing and does not move the version. A new file raises the version by one and is told to listeners like
   * any accepted change, so a store keeps it. The check's rules then see it, so an entry may name it.
   */
  addAssetFile(bytes: Uint8Array, options: { who?: string; maxBytes?: number } = {}): FileAnswer {
    this.#catchUp();
    const most = options.maxBytes ?? MAX_ASSET_BYTES;
    if (bytes.length > most) return { accepted: false, status: 413, message: `That file is too large. The most is ${most} bytes. Use a smaller file, such as a font subset or a compressed image.` };
    const signature = bytes.length >= 4 && bytes[0] === 0x77 && bytes[1] === 0x4f && bytes[2] === 0x46 && bytes[3] === 0x32;
    let type: string;
    if (signature) {
      if (!isReadableFont(bytes)) return { accepted: false, status: 415, message: 'That WOFF2 file cannot be read as a font. Check that it is whole, or export it again.' };
      type = 'woff2';
    } else {
      const image = sniffImage(bytes);
      if (image === undefined) return { accepted: false, status: 415, message: 'That is not a WOFF2 font or a PNG, JPEG, WebP, AVIF or SVG image. Convert it and send it again.' };
      if (image === 'svg') {
        const unsafe = unsafeSvg(bytes);
        if (unsafe !== undefined) return { accepted: false, status: 415, message: `That SVG ${unsafe}, which an image may not do. Export it again with only plain shapes, paths, gradients and links to its own parts. Remove scripts, event attributes, styles and anything that points at another address.` };
      }
      type = image;
    }
    const file = createHash('sha256').update(bytes).digest('hex');
    const path = `assets/files/${file}.${type}`;
    const target = join(this.root, path);
    if (ownValue(this.#definition.assetFiles, file) !== undefined && existsSync(target)) return { accepted: true, file, type, created: false, version: this.#version };
    const full = this.#options.room?.({ bytes: bytes.length, files: 1 });
    if (full !== undefined) return { accepted: false, status: 413, message: full };
    const temp = join(dirname(target), `.ir-tmp-${process.pid}-file`);
    try {
      placeIn(this.root, path);
      const list = placeIn(this.root, UPLOADS_FILE);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(temp, bytes);
      renameSync(temp, target);
      // Nothing names it yet, so the clean-up may take it out until something does (0135).
      writeFileSync(temp, uploadsText([...new Set([...neverNamed(this.root), file])]));
      renameSync(temp, list);
      this.reload();
    } catch (problem) {
      // A place outside the folder was never written to, so nothing is taken away there.
      if (!(problem instanceof OutsideFolder)) for (const path of [temp, target]) rmSync(path, { force: true });
      return { accepted: false, status: 500, message: `Nothing was stored. ${saidWithin(this.root, problem)} Check that the definition folder can be written to, then send the file again.` };
    }
    this.#adopt([path, UPLOADS_FILE], options.who, true);
    return { accepted: true, file, type, created: true, version: this.#version };
  }

  /** Reads the files again, raises the version by one, and tells every listener. A listener that fails does not stop the rest. */
  #adopt(written: readonly string[], who?: string, reloaded = false): void {
    if (!reloaded) this.reload();
    this.#version += 1;
    const event: RegistryEvent = { version: this.#version, written, ...(who === undefined ? {} : { who }) };
    for (const listener of [...this.#listeners]) {
      try {
        listener(event);
      } catch {
        // A bad listener must not hide an accepted change from the others.
      }
    }
  }

  /**
   * Puts a set of file writes and removals in place, all or none. Each new file is written under a temporary name in its
   * own folder first, then renamed. The old content of every path is kept, and any failure puts every path back.
   * Gives `undefined` when all went in, or one sentence saying what failed.
   */
  #putInPlace(writes: ReadonlyMap<string, string>, removals: readonly string[]): string | undefined {
    // Kept as bytes, so a stored font or picture that is put back after a failure is whole.
    const old = new Map<string, Buffer | undefined>();
    const temps: string[] = [];
    const made: string[] = [];
    const touched: string[] = [];
    try {
      // Every place is worked out, and refused if it is outside, before anything is read or written.
      const places = new Map([...writes.keys(), ...removals].map(path => [path, this.#place(path)]));
      for (const target of places.values()) {
        old.set(target, existsSync(target) ? readFileSync(target) : undefined);
      }
      let index = 0;
      const staged: [string, string][] = [];
      for (const [path, text] of writes) {
        const target = places.get(path) as string;
        const folder = dirname(target);
        const first = mkdirSync(folder, { recursive: true });
        if (first !== undefined) made.push(first);
        const temp = join(folder, `.ir-tmp-${process.pid}-${index++}`);
        temps.push(temp);
        writeFileSync(temp, text);
        staged.push([temp, target]);
      }
      for (const [temp, target] of staged) {
        touched.push(target);
        renameSync(temp, target);
      }
      for (const path of removals) {
        const target = places.get(path) as string;
        touched.push(target);
        rmSync(target, { force: true });
      }
      this.reload();
      return undefined;
    } catch (problem) {
      for (const temp of temps) rmSync(temp, { force: true });
      for (const target of touched.reverse()) {
        const text = old.get(target);
        try {
          if (text === undefined) rmSync(target, { force: true });
          else writeFileSync(target, text);
        } catch {
          // The rest are still put back.
        }
      }
      for (const folder of made.reverse()) rmSync(folder, { recursive: true, force: true });
      try {
        this.reload();
      } catch {
        // The folder is back as it was, so the definition held in memory is still right.
      }
      return saidWithin(this.root, problem);
    }
  }

  /**
   * The full path a file of the definition is written to or removed from. A card kept in a folder the owner names in
   * `registerFrom` is changed where it is. Every other path is inside the definition folder, or this throws.
   */
  #place(path: string, definition: Definition = this.#definition): string {
    const kept = path.startsWith('..') && [definition.entries, definition.behaviours, definition.providers ?? {}].some(record => Object.values(record as Readonly<Record<string, { readonly file: string }>>).some(card => card.file === path));
    return placeIn(this.root, path, kept ? (definition.manifest.registerFrom ?? []).map(folder => resolve(this.root, folder)) : []);
  }

  /** What stops these files from being written or removed where their names lead. */
  #placeProblems(paths: readonly string[], before: Definition): Problem[] {
    const twinOf = capitalsFinder(this.root);
    return paths.flatMap((path): Problem[] => {
      try {
        this.#place(path, before);
      } catch (problem) {
        return [{ code: 'IR914', severity: 'error', message: saidWithin(this.root, problem), where: path.slice(0, 120), fix: 'Give it a plain name. If a folder of the definition is a link to somewhere else, put a real folder there.' }];
      }
      const twin = twinOf(path);
      return twin === undefined ? [] : [{ code: 'IR915', severity: 'error', message: `"${path}" and "${twin}" differ only in capital letters, and some disks hold both as one file.`, where: path, fix: 'Use the name that is there as it is written, or give the new one another name.' }];
    });
  }

  /**
   * The path of an asset file relative to the definition, when the file is the definition's own: it lies inside `folder`
   * of the definition (followed through any link), and not inside the released library. Undefined for anything else, so
   * a crafted path into the library, or one that climbs out with `..`, can never be removed.
   */
  #ownAssetPath(path: string, folder: string): string | undefined {
    const real = (target: string): string => {
      try {
        return realpathSync(target);
      } catch {
        return resolve(target);
      }
    };
    const target = real(path);
    if (!isInside(real(join(this.root, folder)), target)) return undefined;
    const library = this.#definition.manifest.library;
    if (library !== undefined && isInside(real(resolve(this.root, library)), target)) return undefined;
    return relative(real(this.root), target);
  }

  /** Contract items as they will be laid over the definition: shapes in the long form, `null` kept as "remove". */
  /** The code each changed behaviour card now names, read from beside its card. A file that is not there is left out. */
  #newBehaviourCode(before: Definition, cards: ReadonlyMap<string, WrittenCard>): Record<string, Record<string, string>> {
    const sources: Record<string, Record<string, string>> = {};
    for (const [name, card] of cards) {
      const had = ownValue(before.behaviours, name);
      const targets = (isObject(card['targets']) ? card['targets'] : {}) as Record<string, string>;
      if (stableJson(had?.targets ?? {}) === stableJson(targets)) continue;
      const folder = dirname(resolve(this.root, had?.file ?? join('behaviours', `${name}.json`)));
      sources[name] = this.#codeIn(before, folder, targets);
    }
    return sources;
  }

  /** The text of each file of code a card names, as the loader would read it. One it would not read is left out, so the check says it is not there. */
  #codeIn(before: Definition, folder: string, targets: Readonly<Record<string, string>>): Record<string, string> {
    const homes = [this.root, ...(before.manifest.registerFrom ?? []).map(from => resolve(this.root, from))].filter(home => existsSync(home)).map(home => realpathSync.native(home));
    return Object.fromEntries(
      Object.entries(targets).flatMap(([target, path]) => {
        const read = readCode(resolve(folder, path), homes);
        return read === undefined || 'why' in read ? [] : [[target, read.text]];
      }),
    );
  }

  /** The code each provider card names, read from beside its card, so the check holds it to the fixed shape (IR649). */
  #providerCode(before: Definition, cards: ReadonlyMap<string, WrittenCard>): Record<string, Record<string, string>> {
    const sources: Record<string, Record<string, string>> = {};
    for (const [name, card] of cards) {
      const folder = dirname(resolve(this.root, ownValue(before.providers, name)?.file ?? join('providers', `${name}.json`)));
      const targets = (isObject(card['targets']) ? card['targets'] : {}) as Record<string, string>;
      sources[name] = this.#codeIn(before, folder, targets);
    }
    return sources;
  }

  #items(items: Readonly<Record<string, Json>> | undefined, kind: string, problems: string[]): Record<string, Json> {
    const given = Object.entries(items ?? {});
    const kept = expandItems(Object.fromEntries(given.filter(([, item]) => item !== null)), kind === 'helpers' ? 'helpers.json' : `contract/${kind}.json`, problems);
    return { ...Object.fromEntries(given.filter(([, item]) => item === null)), ...kept };
  }

  /** Mistakes in how a card was written, which the loader would say when it read the file. */
  /**
   * What a variant set must be before the check reads it (0063): a plain shape, a safe name, a size, and not a set someone else
   * owns. Whether each setting and step is real is the check's work (IR174, IR175), and runs on the whole candidate after.
   */
  #variantSetProblems(name: string, given: WrittenCard, before: Definition, others: ReadonlyMap<string, WrittenCard>): Problem[] {
    const here = variantFile(name);
    const refuse = (message: string, fix: string, code = 'IR900'): Problem[] => [{ code, severity: 'error', message, where: here, fix }];
    if (!SET_NAME.test(name) || name.length > 64) return refuse(`"${name}" is not a safe name for a variant set.`, 'Use lowercase letters, digits and hyphens, at most 64, such as "shadcn-badge-variants".');
    if (others.has(name)) return refuse(`The variant set "${name}" is sent twice in this change.`, 'Send it once.');
    if (Object.hasOwn(before.behaviours ?? {}, name) || Object.hasOwn(before.providers ?? {}, name)) return refuse(`"${name}" is already the name of a behaviour or a sign-in provider, so a variant set cannot take it.`, 'Give the set another name, such as "<block>-variants".');
    if (Object.hasOwn(before.entries, name)) return refuse(`"${name}" is already the name of a block or a page, so a variant set cannot take it.`, 'Give the set another name, such as "<block>-variants".');
    const had = Object.hasOwn(before.variants ?? {}, name) ? before.variants?.[name] : undefined;
    // A set that came from the library or from a folder named in "registerFrom" is not this writer's to replace. Only a set that was registered here, through the door, is.
    if (had !== undefined && had.file !== here) return refuse(`The variant set "${name}" comes from ${had.file}, not from a register call, so it cannot be replaced here.`, 'Register a set of your own with another name.');
    const text = JSON.stringify(given);
    if (Buffer.byteLength(text) > MAX_VARIANT_SET_BYTES) return refuse(`The variant set "${name}" is too large. The most is 64 KB.`, 'Name fewer variants, or split them into more than one set.');
    const written = Object.values(before.variants ?? {}).filter(set => set.file === variantFile(set.name) && set.name !== name);
    if (written.length + others.size >= MAX_SETS) return refuse(`This registry holds ${MAX_SETS} variant sets, the most.`, 'Remove one you no longer use, with removeCards.');
    const extra = Object.keys(given).filter(key => !['name', 'kind', 'block', 'as', 'purpose', 'variants'].includes(key));
    if (extra.length > 0) return refuse(`The variant set "${name}" has ${extra.map(key => `"${key}"`).join(', ')}, which a variant set does not take.`, 'A variant set has "name", "kind", "block", "purpose", "variants" and an optional "as" only.');
    const as = given['as'];
    if (as !== undefined && (typeof as !== 'string' || !SET_NAME.test(as) || as.length > 64)) return refuse(`The variant set "${name}" has an "as" that is not a plain name.`, 'Give "as" a short lower-case name such as "antd", or leave it out for bare names.', 'IR174');
    const block = given['block'];
    if (typeof block !== 'string' || !SET_NAME.test(block) || block.length > 64) return refuse(`The variant set "${name}" needs "block": the plain name of one registered block.`, 'Name a registered block, such as "badge".', 'IR174');
    const target = Object.hasOwn(before.entries, block) ? before.entries[block] : undefined;
    if (target === undefined || target.level === 'page') return refuse(`The variant set "${name}" is for "${block}", which is not a block in this registry.`, 'Name a registered block in "block", or register the block first.', 'IR174');
    if (typeof given['purpose'] !== 'string' || given['purpose'].length === 0 || given['purpose'].length > 400) return refuse(`The variant set "${name}" needs a "purpose": one short line of words.`, 'Say what the looks are for, in at most 400 characters.');
    const variants = given['variants'];
    const mine = [...written.filter(set => set.block === block), ...[...others.values()].filter(set => set['block'] === block) as unknown as typeof written].reduce((all, set) => all + Object.keys(set.variants ?? {}).length, 0);
    if (isObject(variants as Json) && mine + Object.keys(variants as object).length > MAX_VARIANTS_PER_BLOCK) return refuse(`"${block}" would have more than ${MAX_VARIANTS_PER_BLOCK} variants from registered sets, the most.`, 'Remove a set you no longer use, with removeCards.');
    if (!isObject(variants as Json) || Object.keys(variants as object).length === 0) return refuse(`The variant set "${name}" needs "variants": at least one named look.`, 'Give { "<name>": { "settings": { ... } } }.');
    const entries = Object.entries(variants as Record<string, unknown>);
    if (entries.length > MAX_VARIANTS_IN_SET) return refuse(`The variant set "${name}" has ${entries.length} variants. The most is ${MAX_VARIANTS_IN_SET}.`, 'Split them into more than one set.');
    // A look the block already has from its own card is not renamed by a set: only names that sets gave are the sets' to give.
    const fromSets = new Set(Object.values(before.variants ?? {}).filter(set => set.block === block && set.name !== name).flatMap(set => variantKeys(set)));
    const coded = (((target.props?.properties?.['variant']?.enum ?? []) as readonly string[]).filter(step => !fromSets.has(step) && !(had === undefined ? [] : variantKeys(had)).includes(step)));
    const taken = entries.map(([variant]) => variantKey(given as { as?: string }, variant)).filter(variant => coded.includes(variant));
    if (taken.length > 0) return refuse(`"${block}" already has the look ${taken.map(step => `"${step}"`).join(', ')} in its own card, so a set cannot give it again.`, 'Give the variant another name.', 'IR174');
    for (const [variant, body] of entries) {
      const at = `${here}#variants.${variant}`;
      if (!isObject(body as Json) || Object.keys(body as object).some(key => key !== 'purpose' && key !== 'settings')) return [{ code: 'IR900', severity: 'error', message: `The variant "${variant}" must be { "purpose"?, "settings" } and nothing else.`, where: at, fix: 'Give "settings" as { "<setting>": "<step>" }.' }];
      const settings = (body as Record<string, unknown>)['settings'];
      const purpose = (body as Record<string, unknown>)['purpose'];
      if (purpose !== undefined && (typeof purpose !== 'string' || purpose.length > 400)) return [{ code: 'IR900', severity: 'error', message: `The purpose of the variant "${variant}" must be words, at most 400 characters.`, where: at, fix: 'Shorten it.' }];
      if (!isObject(settings as Json) || Object.keys(settings as object).length > MAX_SETTINGS_IN_VARIANT) return [{ code: 'IR900', severity: 'error', message: `The variant "${variant}" needs "settings" with at most ${MAX_SETTINGS_IN_VARIANT} settings.`, where: at, fix: 'Give "settings" as { "<setting>": "<step>" }.' }];
      // A name a setting or a variant could use to reach a prototype is never one.
      if (['__proto__', 'constructor', 'prototype'].some(bad => variant === bad || Object.keys(settings as object).includes(bad))) return [{ code: 'IR174', severity: 'error', message: `The variant "${variant}" uses a name that is not allowed.`, where: at, fix: 'Use a plain name.' }];
    }
    return [];
  }

  #writingProblems(cards: ReadonlyMap<string, WrittenCard>, candidate: Definition): Problem[] {
    const problems: string[] = [];
    for (const card of cards.values()) expandCardComposition(expandCardShapes(card, problems), candidate.entries, problems);
    return problems.map(problem => refusal(problem, '(the change)', 'A placed block is written { "block-name": { ...settings and words } }.'));
  }

  /** Applies one small change to a card. Gives the changed card, or one plain sentence saying why it cannot be done. */
  #applyEdit(card: WrittenCard, edit: Edit, entries: Definition['entries'], opened: Map<string, CompositionNode[]>): WrittenCard | string {
    const problems: string[] = [];
    const composition = opened.get(edit.card) ?? (structuredClone((card['composition'] as Json[]).map(node => expandNode(node, entries, problems))) as CompositionNode[]);
    const asked = (['replace', 'before', 'after', 'append'] as const).filter(key => edit[key] !== undefined);
    if (asked.length + (edit.remove === true ? 1 : 0) !== 1) return 'A change does one thing: replace, before, after, append or remove.';
    const what = asked[0];
    const placed = what === undefined ? undefined : structuredClone(expandNode(edit[what], entries, problems));
    if (problems.length > 0) return problems.join(' ');
    opened.set(edit.card, composition);

    if (what === 'append' && edit.at === '') composition.push(placed as CompositionNode);
    else {
      const found = locate(composition, edit.at);
      if (found === undefined) return `There is no placed block at "${edit.at}".`;
      if (what === 'replace') found.list[found.index] = placed as CompositionNode;
      else if (what === 'before') found.list.splice(found.index, 0, placed as CompositionNode);
      else if (what === 'after') found.list.splice(found.index + 1, 0, placed as CompositionNode);
      else if (what === 'append') {
        const parent = found.list[found.index] as CompositionNode & { slots?: Record<string, CompositionNode[]> };
        const slots = ownValue(entries, parent.use ?? '')?.slots ?? [];
        const slot = edit.slot ?? (slots.length === 1 ? slots[0] : undefined);
        if (slot === undefined || !slots.includes(slot)) return `"${parent.use ?? ''}" has ${slots.length === 0 ? 'no slots' : `the slots ${slots.join(', ')}`}. Say which with "slot".`;
        const slotsNow = { ...(parent.slots ?? {}) };
        slotsNow[slot] = [...(ownValue(slotsNow, slot) ?? []), placed as CompositionNode];
        found.list[found.index] = { ...parent, slots: slotsNow };
      } else found.list.splice(found.index, 1);
    }
    return { ...card, composition };
  }
}

/**
 * For a lock change: one plain sentence per new lock that would break a use which already sets it, said before the
 * check's own IR308 problems, which say where each use is.
 */
function locksThatBreak(given: NonNullable<Change['locks']>, before: Definition, fresh: readonly Problem[]): Problem[] {
  const out: Problem[] = [];
  const breaking = fresh.filter(problem => problem.code === 'IR308');
  for (const [composition, settings] of Object.entries(given)) {
    if (!isObject(settings as Json)) continue;
    for (const key of Object.keys(settings as Record<string, string>)) {
      if (ownValue(ownValue(before.locks, composition), key) !== undefined) continue;
      // The check says `"<card>" sets "<key>" on "<composition>", which ...`, or `... which reaches "<key>", locked ...`.
      const users = [
        ...new Set(
          breaking
            .filter(problem => problem.message.includes(` on "${composition}", which `) && (problem.message.includes(` sets "${key}" on `) || problem.message.includes(`reaches "${key}"`)))
            .map(problem => /^"([^"]+)"/.exec(problem.message)?.[1])
            .filter((name): name is string => name !== undefined),
        ),
      ];
      if (users.length === 0) continue;
      out.push({ code: 'IR308', severity: 'error', message: `Locking "${key}" on "${composition}" would break ${users.map(name => `"${name}"`).join(', ')}, which ${users.length === 1 ? 'sets' : 'set'} it.`, where: `${LOCKS_FILE}: ${composition}.${key}`, fix: `Take "${key}" off those uses first, then lock it. Or leave it open.` });
    }
  }
  return out;
}

/** Lays settings over a brand file's text, keeping its comments and order. `null` takes a setting out. */
export function withSettings(css: string, settings: Readonly<Record<string, string | null>>): string {
  let text = css;
  for (const [name, value] of Object.entries(settings)) {
    const declaration = new RegExp(`(^|\\n)([ \\t]*)${name.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\s*:[^;]*;[ \\t]*`);
    if (value === null) text = text.replace(declaration, '$1').replace(/\n{3,}/g, '\n\n');
    else if (declaration.test(text)) text = text.replace(declaration, (_whole, before: string, indent: string) => `${before}${indent}${name}: ${value};`);
    else text = `${text}${text === '' || text.endsWith('\n') ? '' : '\n'}${name}: ${value};\n`;
  }
  return text;
}
