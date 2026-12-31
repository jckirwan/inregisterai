import { SIDE_FILE } from './sides.ts';
import type { SideName } from './sides.ts';
import { ownValue } from './own.ts';
import { fillOptional } from './optional.ts';
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGACY_OWNER, mergeOwners, ownerFromFile, tiersFrom } from './owners.ts';
import { BASE_CONFIG, floorsOnBase, scalesOnBase } from './base.ts';
import { BASE_WORDS, withBaseWords } from './words.ts';
import { parseTokens } from './brand.ts';
import baseLucide from '../base/icons/lucide.json';
import { MOST_NESTED, nestsPast } from './depth.ts';
import { importedPaths, readCode } from './place.ts';
import { ASSET_FILE } from './images.ts';
import { addedSteps, mergeScales, resolveScales } from './scales.ts';
import { ATOMS_FOLDER, OLD_ATOMS_FOLDER, OLD_LEVELS, PAGE_FRAMES, PROVIDER_FIELDS } from './types.ts';
import { expandCardComposition, expandCardShapes, expandItems } from './shorthand.ts';
import type { WrittenCard } from './shorthand.ts';
import type { Action, AnswerMap, Api, AssetFile, BackendDescription, BehaviourCard, BlockCard, Call, Definition, Floor, FontAsset, Formatter, Helper, IconSet, ImageAsset, LeftOut, LibraryNote, Locks, Manifest, KindRule, OptionalSetting, Owner, OwnerFile, PageCard, ProviderCard, ScaleFile, StateSlice, Tokens, VariantCard, Words } from './types.ts';

/** The base icon set every definition has. Its names are the shared names. */
export const BASE_ICON_SET = baseLucide as unknown as IconSet;

/**
 * The product's web code: beside this package when it runs from source, and beside the definition when a release serves the
 * product's own repository, as the registry's host does. Only a package that says it is the product's web target counts.
 */
// Worked out when it is asked for, so a bundle that takes one small function from this package holds no path of the machine it was built on.
function productWeb(root: string): string[] {
  const here = dirname(fileURLToPath(import.meta.url));
  return [join(here, '..', '..', 'web'), join(root, '..', 'packages', 'web')].filter(isProductWeb).map(folder => join(folder, 'src'));
}

function isProductWeb(folder: string): boolean {
  try {
    return (JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { name?: unknown }).name === '@inregister/web';
  } catch {
    return false;
  }
}

/** The files of the definition being read that nest too deep. Reading is one step with no wait in it, so one list serves. */
let tooDeep: string[] = [];

/** A file's JSON. One that nests too deep is noted for the check (IR182) and read as empty, so nothing after this walks it. */
function readJson<T>(file: string): T {
  const value: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!nestsPast(value, MOST_NESTED)) return value as T;
  tooDeep.push(file);
  return (Array.isArray(value) ? [] : {}) as T;
}

function jsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter(name => name.endsWith('.json'))
    .sort()
    .map(name => join(dir, name));
}

/** The most files read beside one card's code, and the most bytes of them and that code together. A real atom's helpers are a few small files. */
export const MOST_BESIDE_FILES = 40;
export const MOST_BESIDE_BYTES = 500_000;

/** Whether a real path is inside a real folder, and not in a `node_modules` there. */
function isWithin(folder: string, file: string): boolean {
  const within = relative(folder, file);
  return within !== '..' && !within.startsWith(`..${sep}`) && !isAbsolute(within) && !within.split(sep).includes('node_modules');
}

/**
 * The text of each file a card's code imports from the card's own folder, and the files those import, each once (0128). The
 * product's code, which a site's atom imports from elsewhere, is left alone: it is not the card's. So is another atom's own
 * code (`atoms`, by real path), which is checked as that atom's, with what its card allows. A link is followed to the file it
 * names, which must be in the folder too. Past the limits the answer says so, since a file left unread is a file unchecked.
 */
function importedBeside(source: string, code: string, folder: string, atoms: ReadonlySet<string>): { texts: string[]; tooMuch: boolean } {
  const home = realpathSync.native(folder);
  const seen = new Set([realpathSync.native(source)]);
  const texts: string[] = [];
  let bytes = new TextEncoder().encode(code).length;
  const queue: { from: string; text: string }[] = [{ from: source, text: code }];
  for (let at = 0; at < queue.length; at += 1) {
    const { from, text } = queue[at] as { from: string; text: string };
    for (const path of new Set(importedPaths(text).map(one => resolve(dirname(from), one)))) {
      const tried = [path, `${path}.ts`, `${path}.tsx`, path.replace(/\.js$/, '.ts'), join(path, 'index.ts')];
      const next = tried.find(one => /\.[cm]?[jt]sx?$/.test(one) && existsSync(one) && statSync(one).isFile());
      if (next === undefined) continue;
      const real = realpathSync.native(next);
      if (seen.has(real) || atoms.has(real) || !isWithin(home, real)) continue;
      seen.add(real);
      bytes += statSync(real).size;
      if (texts.length === MOST_BESIDE_FILES || bytes > MOST_BESIDE_BYTES) return { texts, tooMuch: true };
      const read = readFileSync(real, 'utf8');
      texts.push(read);
      queue.push({ from: next, text: read });
    }
  }
  return { texts, tooMuch: false };
}

/** The area a word belongs to: the part of its key before the first dot, or "common" for a key with no dot. It names the file in words/<language>/. */
export function wordArea(key: string): string {
  const dot = key.indexOf('.');
  return dot > 0 ? key.slice(0, dot).replace(/[^A-Za-z0-9_-]/g, '-') : 'common';
}

function optionalJson<T>(file: string, fallback: T): T {
  return existsSync(file) ? readJson<T>(file) : fallback;
}

/**
 * The canned answers in `contract/mock/<call>.json`, which stand in for a backend. A file that is not JSON is a load problem,
 * not a throw, so the check can name it with everything else.
 */
function mocksIn(dir: string, root: string, loadProblems: string[]): Readonly<Record<string, unknown>> | undefined {
  const found: [string, unknown][] = [];
  for (const file of jsonFiles(dir)) {
    try {
      found.push([basename(file, '.json'), readJson<unknown>(file)]);
    } catch (fault) {
      if (!(fault instanceof SyntaxError)) throw fault;
      loadProblems.push(`${relative(root, file)} is not JSON, so it cannot stand in for the call's answer`);
    }
  }
  return found.length === 0 ? undefined : Object.fromEntries(found);
}

/**
 * `app-words.json`: the word keys an app's own code reads, as `{ "keys": ["nav.home", "footer.*"] }`. A site writes it by hand,
 * or has a script or a scan of its code write it. Undefined when the file is not there; a wrong shape is a load problem.
 */
function appWordsFrom(file: string, loadProblems: string[]): readonly string[] | undefined {
  if (!existsSync(file)) return undefined;
  const written = readJson<unknown>(file);
  const keys = typeof written === 'object' && written !== null && !Array.isArray(written) ? (written as { keys?: unknown }).keys : undefined;
  if (!Array.isArray(keys) || !keys.every(key => typeof key === 'string' && key !== '')) {
    loadProblems.push('app-words.json must be { "keys": [...] }, a list of word keys the app reads, such as "nav.home", or families, such as "footer.*"');
    return [];
  }
  return keys as string[];
}

/**
 * Reads a definition folder into memory.
 *
 * It reports problems in `loadProblems` and does not throw for them,
 * so the check can list everything that is wrong in one go.
 */
export function loadDefinition(root: string): Definition {
  const loadProblems: string[] = [];
  tooDeep = [];
  const manifest = readJson<Manifest>(join(root, 'inregister.json'));
  if (tooDeep.length > 0) throw new Error(`inregister.json nests more than ${MOST_NESTED} deep, so it cannot be read.`);

  const readBrand = (file: string): Tokens => {
    if (!existsSync(file)) {
      loadProblems.push(`${relative(root, file)} is missing`);
      return {};
    }
    const { tokens, problems } = parseTokens(readFileSync(file, 'utf8'));
    for (const problem of problems) loadProblems.push(`${relative(root, file)}: ${problem}`);
    return tokens;
  };

  // A released library gives the blocks, the settings they read, the helpers and the formatters. The definition's own files are laid over it.
  const libraryRoot = manifest.library === undefined ? undefined : resolve(root, manifest.library);
  let library: LibraryNote | undefined;
  if (libraryRoot !== undefined) {
    if (existsSync(join(libraryRoot, 'library.json'))) library = readJson<LibraryNote>(join(libraryRoot, 'library.json'));
    else loadProblems.push(`the library ${relative(root, libraryRoot)} is named in inregister.json but has no library.json`);
  }
  const fromLibrary = <T>(path: string, fallback: T): T => (libraryRoot === undefined ? fallback : optionalJson<T>(join(libraryRoot, path), fallback));

  // Under the definition's own brand files is the base (0132): a library's copy of it, or the product's own when there is no library.
  const ownShared = join(root, 'brands', 'shared.css');
  const baseShared = libraryRoot === undefined ? BASE_CONFIG.sharedTokens : readBrand(join(libraryRoot, 'brands', 'shared.css'));
  // A definition needs a shared file only when it has shared settings of its own.
  const sharedTokens = { ...baseShared, ...(existsSync(ownShared) ? readBrand(ownShared) : {}) };
  const libraryOptions = fromLibrary<Record<string, OptionalSetting>>(join('brands', 'optional.json'), {});
  const baseOptions = libraryRoot === undefined ? BASE_CONFIG.optionalSettings : libraryOptions;
  const ownOptions = optionalJson<Record<string, OptionalSetting>>(join(root, 'brands', 'optional.json'), {});
  const optionalSettings = { ...baseOptions, ...ownOptions };
  const libraryOptional = Object.keys(libraryOptions).filter(name => !Object.hasOwn(ownOptions, name));
  const libraryScales = fromLibrary<ScaleFile>(join('brands', 'scales.json'), { scales: {} });
  const ownScales = optionalJson<ScaleFile>(join(root, 'brands', 'scales.json'), { scales: {} });
  const scaleFile = libraryRoot === undefined ? scalesOnBase(BASE_CONFIG.scales, ownScales, loadProblems) : mergeScales(libraryScales, ownScales, loadProblems);
  // With a library, the steps the definition's own file adds are the site's. With none, the definition is the product's own.
  const siteSteps = libraryRoot === undefined ? {} : addedSteps(libraryScales, ownScales);
  // The kinds of the settings every brand sets (0129). A library from before them gives none. A site may give its own
  // settings a kind, and never a second one to a setting the product already describes.
  const baseKinds = libraryRoot === undefined ? BASE_CONFIG.kinds : fromLibrary<Record<string, KindRule>>(join('brands', 'kinds.json'), {});
  const ownKinds = optionalJson<Record<string, KindRule>>(join(root, 'brands', 'kinds.json'), {});
  for (const [name, rule] of Object.entries(ownKinds)) {
    if (Object.hasOwn(baseKinds, name) && JSON.stringify(baseKinds[name]) !== JSON.stringify(rule)) loadProblems.push(`brands/kinds.json gives "${name}" a kind, and the product already gives it one. Take "${name}" out of the file.`);
  }
  const settingKinds = { ...ownKinds, ...baseKinds };
  const brands: Record<string, Tokens> = {};
  const filled: Record<string, readonly string[]> = {};
  // A brand that leaves an optional setting out is given the shared value or the default, so every brand ends up with the same list.
  for (const id of manifest.brands) {
    const full = fillOptional(readBrand(join(root, 'brands', `${id}.css`)), sharedTokens, optionalSettings);
    brands[id] = full.tokens;
    filled[id] = full.filled;
  }
  // A side of a brand (0130) is a file beside it. Every such file is read, so the check can say one that names no brand.
  const sides: Partial<Record<SideName, Record<string, Tokens>>> = { dark: {} };
  for (const name of existsSync(join(root, 'brands')) ? readdirSync(join(root, 'brands')).sort() : []) {
    const [, brand, side] = SIDE_FILE.exec(name) ?? [];
    if (brand !== undefined && side !== undefined) (sides[side as SideName] ??= {})[brand] = readBrand(join(root, 'brands', name));
  }
  const ownFloors = optionalJson<readonly Floor[]>(join(root, 'brands', 'floors.json'), []);
  const floors = libraryRoot === undefined ? floorsOnBase(BASE_CONFIG.floors, ownFloors) : [...fromLibrary<readonly Floor[]>(join('brands', 'floors.json'), []), ...ownFloors];
  const requiredSettings = fromLibrary<readonly string[]>(join('brands', 'required.json'), []);

  // The folders a card's code may be in: the definition, those the owner names in `registerFrom`, and the product's own web
  // code, which the cards of the product's definition name.
  const homes = [root, ...(manifest.registerFrom ?? []).map(folder => resolve(root, folder)), ...productWeb(root)].filter(folder => existsSync(folder)).map(folder => realpathSync.native(folder));
  /** The code a card names for one target. A file that is not there gives nothing, which the check says; any other fault is said here. */
  const codeOf = (file: string, target: string, path: unknown): { readonly text: string; readonly source: string; readonly real: string } | undefined => {
    const wrong = (why: string): undefined => void loadProblems.push(`${relative(root, file)} names its ${target} code as ${JSON.stringify(path)?.slice(0, 200)}, which ${why}`);
    if (typeof path !== 'string' || path === '') return wrong('is not the path of a file');
    const source = join(dirname(file), path);
    const read = readCode(source, homes);
    if (read === undefined) return undefined;
    return 'why' in read ? wrong(read.why) : { ...read, source };
  };

  // Every card is read the same way, whether it sits in the definition or in a folder named in `registerFrom`.
  const entries: Record<string, BlockCard | PageCard> = {};
  const sources: Record<string, Record<string, string>> = {};
  const codeBeside: Record<string, readonly string[]> = {};
  // What the site's code imports is read once every card is known, since another atom's own code is left to that atom.
  const webCode: { card: string; file: string; source: string; text: string; folder: string }[] = [];
  const atomCode = new Set<string>();
  // Behaviours (0053) come in through the same folders: a card whose kind is "behaviour" joins the behaviour registry, not the shared list.
  const behaviours: Record<string, BehaviourCard> = {};
  const behaviourSources: Record<string, Record<string, string>> = {};
  // Variant sets (0063) come in through the same folders: a card whose kind is "variants".
  const variants: Record<string, VariantCard> = {};
  const ownerSources: Record<string, Record<string, string>> = {};
  const locked: string[] = [];
  // A release before 0066 holds its atoms in `library/blocks/`; one after, in `library/atoms/`.
  const libraryBlocks = libraryRoot === undefined ? undefined : existsSync(join(libraryRoot, ATOMS_FOLDER)) || !existsSync(join(libraryRoot, OLD_ATOMS_FOLDER)) ? join(libraryRoot, ATOMS_FOLDER) : join(libraryRoot, OLD_ATOMS_FOLDER);
  const oldLevels: { name: string; level: string; file: string }[] = [];
  // The definition's own atoms are in `atoms/` (0066). The old `blocks/` folder is still read for this release.
  const oldAtomsFolder = existsSync(join(root, OLD_ATOMS_FOLDER));
  const libraryBehaviours = libraryRoot === undefined ? undefined : join(libraryRoot, 'behaviours');
  /** Reads one behaviour's card, and the code it names on each target. A library's behaviours are locked, as its blocks are. */
  const readBehaviour = (file: string, fromLibrary: boolean, given?: WrittenCard): void => {
    const card = { ...expandCardShapes(given ?? readJson<WrittenCard>(file), loadProblems), file: relative(root, file) } as unknown as BehaviourCard;
    if (typeof card.name !== 'string' || card.name === '') {
      loadProblems.push(`${card.file}: a behaviour needs a "name"`);
      return;
    }
    const earlier = ownValue(behaviours, card.name);
    if (earlier !== undefined) {
      loadProblems.push(`the behaviour "${card.name}" is registered twice: ${earlier.file} and ${card.file}`);
      return;
    }
    behaviours[card.name] = card;
    if (fromLibrary) locked.push(card.name);
    for (const [target, path] of Object.entries(card.targets ?? {})) {
      if (fromLibrary) {
        (behaviourSources[card.name] ??= {})[target] = '';
        continue;
      }
      const code = codeOf(file, target, path);
      if (code !== undefined) (behaviourSources[card.name] ??= {})[target] = code.text;
    }
  };
  // Sign-in adapters (0060) come in through the same folders: a card whose kind is "provider". Their code runs only in a gateway.
  const providers: Record<string, ProviderCard> = {};
  const providerSources: Record<string, Record<string, string>> = {};
  const readProvider = (file: string, given?: WrittenCard): void => {
    const written = given ?? readJson<WrittenCard>(file);
    const card = { ...written, file: relative(root, file), extra: Object.keys(written).filter(key => !(PROVIDER_FIELDS as readonly string[]).includes(key)) } as unknown as ProviderCard;
    if (typeof card.name !== 'string' || card.name === '') {
      loadProblems.push(`${card.file}: a provider needs a "name"`);
      return;
    }
    const earlier = ownValue(providers, card.name);
    if (earlier !== undefined) {
      loadProblems.push(`the provider "${card.name}" is registered twice: ${earlier.file} and ${card.file}`);
      return;
    }
    providers[card.name] = card;
    const targets = typeof card.targets === 'object' && card.targets !== null ? card.targets : {};
    for (const [target, path] of Object.entries(targets)) {
      if (typeof path !== 'string' || path === '' || isAbsolute(path) || path.split(/[\\/]/).includes('..')) continue;
      const code = codeOf(file, target, path);
      if (code !== undefined) (providerSources[card.name] ??= {})[target] = code.text;
    }
  };
  for (const file of existsSync(join(root, 'providers')) ? jsonFiles(join(root, 'providers')) : []) readProvider(file);
  const folders = [
    ...(libraryBlocks === undefined ? [] : [libraryBlocks]),
    ...(libraryBehaviours === undefined ? [] : [libraryBehaviours]),
    ...[ATOMS_FOLDER, ...(oldAtomsFolder ? [OLD_ATOMS_FOLDER] : []), 'behaviours', 'compositions', 'pages'].map(folder => join(root, folder)),
    ...(manifest.registerFrom ?? []).map(folder => resolve(root, folder)),
    // Last, so a set the owner names in `registerFrom` wins over one the door wrote, as the door itself refuses the reverse (0063).
    join(root, 'variants'),
  ];
  for (const folder of folders) {
    // A definition built on a library may have no coded blocks, composites or pages of its own yet.
    // A definition need not have behaviours of its own: the folder is read when it is there.
    if (folder === join(root, 'behaviours') || folder === libraryBehaviours) {
      for (const file of jsonFiles(folder)) readBehaviour(file, folder === libraryBehaviours);
      continue;
    }
    // The folder the door writes variant sets to is there only once one has been registered (0063).
    if (folder === join(root, 'variants') && !existsSync(folder)) continue;
    const named = folder === libraryBlocks || (manifest.registerFrom ?? []).some(other => resolve(root, other) === folder);
    if (!existsSync(folder) && (named || libraryRoot === undefined)) loadProblems.push(`the folder ${relative(root, folder)} is named in inregister.json but is missing`);
    for (const file of jsonFiles(folder)) {
      // A card may be written in the shorthand. Its shapes are turned into the long form here, its placed blocks below.
      const written = readJson<WrittenCard>(file);
      if (tooDeep.includes(file)) continue;
      if (written['kind'] === 'behaviour') {
        readBehaviour(file, false, written);
        continue;
      }
      if (written['kind'] === 'variants') {
        const card = { ...written, file: relative(root, file) } as unknown as VariantCard;
        if (typeof card.name !== 'string' || card.name === '') loadProblems.push(`${card.file}: a variant set needs a "name"`);
        else if (ownValue(variants, card.name) !== undefined) loadProblems.push(`the variant set "${card.name}" is registered twice: ${ownValue(variants, card.name)?.file ?? ''} and ${card.file}`);
        else variants[card.name] = card;
        continue;
      }
      if (written['kind'] === 'provider') {
        readProvider(file, written);
        continue;
      }
      // A level name from before 0066 is read as a block, and noted so the check can say so (IR177).
      if ((OLD_LEVELS as readonly unknown[]).includes(written['level'])) {
        oldLevels.push({ name: String(written['name']), level: String(written['level']), file: relative(root, file) });
        written['level'] = 'block';
      }
      const card = { ...expandCardShapes(written, loadProblems), file: relative(root, file) } as unknown as BlockCard | PageCard;
      const earlier = ownValue(entries, card.name);
      if (earlier !== undefined) {
        loadProblems.push(`"${card.name}" is in the shared list twice: ${earlier.file} and ${card.file}`);
        continue;
      }
      entries[card.name] = card;
      // A page's frame is a fixed list, refused here before the check runs, as a motion step is.
      const frame = (card as { frame?: unknown }).frame;
      if (card.level === 'page' && frame !== undefined && !(PAGE_FRAMES as readonly unknown[]).includes(frame)) loadProblems.push(`${card.file}: "frame" is one of ${PAGE_FRAMES.join(', ')}`);
      const backdrop = (card as { backdrop?: unknown }).backdrop;
      if (card.level === 'page' && backdrop !== undefined && typeof backdrop !== 'boolean') loadProblems.push(`${card.file}: "backdrop" is true or false`);
      if (folder === libraryBlocks) {
        // A library's blocks are locked. Their code was read when the release was made, so only the fact that it exists is kept.
        locked.push(card.name);
        for (const target of Object.keys(card.targets ?? {})) (sources[card.name] ??= {})[target] = '';
        continue;
      }
      // The other half of a registration: the code that draws the card on each target. Only a coded card has any (IR191).
      if (card.kind !== 'coded') continue;
      for (const [target, path] of Object.entries(card.targets ?? {})) {
        const code = codeOf(file, target, path);
        if (code === undefined) continue;
        (sources[card.name] ??= {})[target] = code.text;
        if (target !== 'web') continue;
        webCode.push({ card: card.name, file: card.file, source: code.source, text: code.text, folder: dirname(file) });
        if (card.level === 'atom') atomCode.add(code.real);
      }
    }
  }

  for (const one of webCode) {
    const beside = importedBeside(one.source, one.text, one.folder, atomCode);
    if (beside.tooMuch) loadProblems.push(`${one.file}: its web code imports more than ${MOST_BESIDE_FILES} files from its folder, or is more than ${MOST_BESIDE_BYTES} bytes with them, so not all of it can be checked. Keep an atom's helpers few and small.`);
    if (beside.texts.length > 0) codeBeside[one.card] = beside.texts;
  }

  // A setting that names a scale gets the scale's steps, so the checks that read an enum already refuse a step that is not there.
  for (const [name, card] of Object.entries(entries)) {
    if (card.props !== undefined) entries[name] = { ...card, props: resolveScales(card.props, scaleFile.scales) } as BlockCard | PageCard;
  }

  // A block with variants (0063) gets one more setting, `variant`, with the variants' names as its steps. Whether each variant's
  // settings are steps is the check's work (IR174, IR175).
  withVariantSettings(entries, variants);

  // Placed blocks are turned once every card is known, because a card says which of a block's names are settings, words and slots.
  for (const [name, card] of Object.entries(entries)) entries[name] = expandCardComposition(card as unknown as WrittenCard, entries, loadProblems) as unknown as BlockCard | PageCard;

  const words: Record<string, Words> = {};
  for (const language of manifest.languages) {
    // Words may be one file, words/<language>.json, or split by area, words/<language>/<area>.json. Both may be present.
    words[language] = { ...optionalJson<Words>(join(root, 'words', `${language}.json`), {}) };
    for (const file of jsonFiles(join(root, 'words', language))) Object.assign(ownValue(words, language) as Words, readJson<Words>(file));
  }

  // Under the definition's words is the base (0139): a library's copy of it, or the product's own when there is no library.
  // A library from before it has none.
  const wordBase: Readonly<Record<string, Words>> = libraryRoot === undefined ? BASE_WORDS : Object.fromEntries(jsonFiles(join(libraryRoot, 'words')).map(file => [basename(file, '.json'), readJson<Words>(file)]));
  const layered = withBaseWords(words, wordBase, manifest.languages, manifest.defaultLanguage);

  const content: Record<string, Record<string, unknown>> = {};
  for (const file of jsonFiles(join(root, 'content'))) {
    const match = /([^/\\]+)\.([a-z-]+)\.json$/i.exec(file);
    if (match === null) continue;
    const key = match[1] as string;
    const language = match[2] as string;
    (content[key] ??= {})[language] = readJson<unknown>(file);
  }

  // Icon sets: the base set, then a library's, then the definition's own. A later set of the same name replaces an earlier one.
  // Fonts the same way, and the files they are drawn from, kept by the hash of their bytes in `assets/files/`.
  const iconSets: Record<string, IconSet> = { [BASE_ICON_SET.name]: BASE_ICON_SET };
  const fonts: Record<string, FontAsset> = {};
  const images: Record<string, ImageAsset> = {};
  const assetFiles: Record<string, AssetFile> = {};
  const assetFolders = [...(libraryRoot === undefined ? [] : [join(libraryRoot, 'assets')]), join(root, 'assets')];
  // What the library brought, so nothing it brought can be removed through the door. An own asset of the same name replaces it.
  const lockedAssets = new Set<string>();
  for (const [index, folder] of assetFolders.entries()) {
    const fromLibrary = libraryRoot !== undefined && index === 0;
    for (const file of jsonFiles(folder)) {
      const asset = readJson<{ kind?: unknown; name?: unknown }>(file);
      if (asset.kind !== 'icon-set' && asset.kind !== 'font' && asset.kind !== 'image') continue;
      if (typeof asset.name !== 'string' || asset.name === '') {
        loadProblems.push(`${relative(root, file)}: ${asset.kind === 'font' ? 'a font' : asset.kind === 'image' ? 'an image' : 'an icon set'} needs a "name"`);
        continue;
      }
      if (fromLibrary) lockedAssets.add(asset.name);
      else lockedAssets.delete(asset.name);
      // A font the site loads itself may leave its faces out: it has none here.
      if (asset.kind === 'font') fonts[asset.name] = { ...(asset as unknown as FontAsset), ...((asset as { faces?: unknown }).faces === undefined && (asset as { loaded?: unknown }).loaded === 'site' ? { faces: [] } : {}), file: relative(root, file) };
      else if (asset.kind === 'image') images[asset.name] = { ...(asset as unknown as ImageAsset), file: relative(root, file) };
      else iconSets[asset.name] = { ...(asset as unknown as IconSet), file: relative(root, file) };
    }
    const filesDir = join(folder, 'files');
    if (!existsSync(filesDir)) continue;
    for (const name of readdirSync(filesDir).sort()) {
      const match = ASSET_FILE.exec(name);
      if (match === null) continue;
      const path = join(filesDir, name);
      assetFiles[match[1] as string] = { path, bytes: statSync(path).size };
      if (fromLibrary) lockedAssets.add(match[1] as string);
    }
  }

  const contractDir = join(root, 'contract');
  // Owners of state: one file each, in the definition and in any folder it registers from. The old central files are one owner.
  const owners: Record<string, Owner> = {};
  const legacySlices = expandItems(optionalJson<Record<string, StateSlice>>(join(contractDir, 'state.json'), {}), 'contract/state.json', loadProblems);
  const legacyActions = expandItems(optionalJson<Record<string, Action>>(join(contractDir, 'actions.json'), {}), 'contract/actions.json', loadProblems);
  if (Object.keys(legacySlices).length + Object.keys(legacyActions).length > 0) {
    const file = existsSync(join(contractDir, 'state.json')) ? 'contract/state.json' : 'contract/actions.json';
    owners[LEGACY_OWNER] = { name: LEGACY_OWNER, file, legacy: true, purpose: '', slices: legacySlices, actions: legacyActions, extra: [] };
  }
  const stateFolders = [root, ...(manifest.registerFrom ?? []).map(folder => resolve(root, folder))].map(folder => join(folder, 'state'));
  for (const file of stateFolders.flatMap(jsonFiles)) {
    const name = basename(file, '.json');
    if (name === 'tiers') continue;
    const earlier = ownValue(owners, name);
    if (earlier !== undefined) {
      loadProblems.push(`the owner "${name}" is in two files: ${earlier.file} and ${relative(root, file)}`);
      continue;
    }
    const owner = ownerFromFile(name, relative(root, file), readJson<OwnerFile>(file), loadProblems);
    owners[name] = owner;
    for (const [target, path] of Object.entries(owner.code ?? {})) {
      if (typeof path !== 'string' || !existsSync(resolve(dirname(file), path))) loadProblems.push(`the owner "${name}" names its ${target} code as ${JSON.stringify(path)}, which is missing`);
      // Only a path that stays below the owner's folder is read; the check refuses any other (IR630).
      else if (/\.(?:js|ts|tsx|mjs)$/.test(path) && !path.startsWith('/') && !path.startsWith('\\') && !/^[A-Za-z]:/.test(path) && !path.split(/[\\/]/).includes('..')) {
        const code = codeOf(file, target, path);
        if (code !== undefined) (ownerSources[name] ??= {})[target] = code.text;
      }
    }
  }
  const appWords = appWordsFrom(join(root, 'app-words.json'), loadProblems);
  const tiersFile = join(root, 'state', 'tiers.json');
  const tiers = tiersFrom(optionalJson<unknown>(tiersFile, {}), existsSync(tiersFile));
  const mocks = mocksIn(join(contractDir, 'mock'), root, loadProblems);
  return {
    root,
    manifest,
    sharedTokens,
    brands,
    filled,
    ...(Object.values(sides).every(side => Object.keys(side).length === 0) ? {} : { sides }),
    floors,
    entries,
    behaviours,
    behaviourSources,
    ...(Object.keys(variants).length === 0 ? {} : { variants }),
    ...(Object.keys(providers).length === 0 ? {} : { providers, providerSources }),
    words: layered.words,
    wordBase,
    filledWords: layered.filledWords,
    content,
    contract: {
      calls: expandItems(optionalJson<Record<string, Call>>(join(contractDir, 'calls.json'), {}), 'contract/calls.json', loadProblems),
      ...mergeOwners(owners),
      backend: optionalJson<BackendDescription>(join(contractDir, 'backend.json'), { paths: {} }),
      apis: optionalJson<Record<string, Api>>(join(contractDir, 'apis.json'), {}),
      maps: expandItems(optionalJson<Record<string, AnswerMap>>(join(contractDir, 'maps.json'), {}), 'contract/maps.json', loadProblems),
    },
    owners,
    tiers,
    helpers: expandItems({ ...fromLibrary<Record<string, Helper>>('helpers.json', {}), ...optionalJson<Record<string, Helper>>(join(root, 'helpers.json'), {}) }, 'helpers.json', loadProblems),
    formatters: { ...fromLibrary<Record<string, Formatter>>('formatters.json', {}), ...optionalJson<Record<string, Formatter>>(join(root, 'formatters.json'), {}) },
    leftOut: [...fromLibrary<readonly LeftOut[]>('left-out.json', []), ...optionalJson<readonly LeftOut[]>(join(root, 'left-out.json'), [])],
    // The application owner's locks (0053): from their own root only, never from a library, so the product's compositions ship open.
    ...(existsSync(join(root, 'locks.json')) ? { locks: readJson<Locks>(join(root, 'locks.json')) } : {}),
    ...(appWords === undefined ? {} : { appWords }),
    ...(mocks === undefined ? {} : { mocks }),
    sources,
    ...(Object.keys(codeBeside).length > 0 ? { codeBeside } : {}),
    ownerSources,
    optionalSettings,
    ...(libraryOptional.length > 0 ? { libraryOptional } : {}),
    ...(Object.keys(libraryScales.scales ?? {}).length > 0 ? { libraryScales: Object.keys(libraryScales.scales ?? {}) } : {}),
    scales: scaleFile.scales,
    siteSteps,
    renames: scaleFile.renames ?? [],
    requiredSettings,
    settingKinds,
    locked,
    ...(libraryRoot === undefined ? {} : { lockedAssets: [...lockedAssets].sort() }),
    iconSets,
    baseIconSet: BASE_ICON_SET.name,
    fonts,
    assetFiles,
    images,
    ...(library === undefined ? {} : { library }),
    loadProblems,
    ...(tooDeep.length === 0 ? {} : { tooDeep: tooDeep.map(file => relative(root, file)) }),
    oldNames: { levels: oldLevels, atomsFolder: oldAtomsFolder },
  };
}

/** The name a use picks a variant by: `antd.default` where the set says `"as": "antd"`, and the bare name where it does not (0070). */
export function variantKey(set: Pick<VariantCard, 'as'>, name: string): string {
  return typeof set.as === 'string' && set.as !== '' ? `${set.as}.${name}` : name;
}

/** The names a set's looks are picked by, or none for a card whose `variants` is not a group. */
export function variantKeys(set: VariantCard): string[] {
  return typeof set.variants === 'object' && set.variants !== null ? Object.keys(set.variants).map(name => variantKey(set, name)) : [];
}

/**
 * Gives each block that has a variant set (0063) one more setting, `variant`, whose steps are the variants' names, so a use is held
 * to the names as to any step. Changes `entries` in place. A name already there stays, so doing it twice changes nothing.
 */
export function withVariantSettings(entries: Record<string, BlockCard | PageCard>, variants: Readonly<Record<string, VariantCard>>): void {
  for (const card of Object.values(variants)) {
    const target = ownValue(entries, card.block);
    if (target === undefined || typeof card.variants !== 'object' || card.variants === null) continue;
    const have = target.props?.properties ?? {};
    const named = [...new Set([...((have['variant']?.enum ?? []) as readonly string[]), ...variantKeys(card)])];
    entries[card.block] = {
      ...target,
      props: { type: 'object', ...target.props, properties: { ...have, variant: { enum: named, description: 'A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant\'s.' } } },
    } as BlockCard;
  }
}
