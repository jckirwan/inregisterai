import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { SIDE_NAMES, LEGACY_OWNER, OLD_LEVELS, PROVIDER_FIELDS, addedSteps, withVariantSettings, expandCardComposition, expandCardShapes, expandItems, mergeOwners, mergeScales, ownerFromFile, resolveScales, tiersFrom, ownValue, MOST_NESTED, nestsPast, fillOptional, writtenSettings, ownWords, withBaseWords } from '@inregister/definition';
import type { BehaviourCard, Owner, OwnerFile, ProviderCard, ScaleFile, VariantCard, WrittenCard } from '@inregister/definition';
import type { Action, AnswerMap, Api, AssetFile, BlockCard, Call, Definition, Floor, FontAsset, Formatter, Helper, IconSet, ImageAsset, LeftOut, PageCard, PluralForms, Schema, StateSlice, Tokens } from '@inregister/definition';

type Operation = { readonly takes?: Schema; readonly returns: Schema };
type CardInFile = Omit<BlockCard, 'file'> | Omit<PageCard, 'file'>;

/**
 * A small set of changes laid on top of a loaded definition before it is checked.
 * The format is described in examples/mistakes/README.md.
 * In every map, a value of `null` removes that item.
 */
export interface Overlay {
  /** One plain sentence saying what went wrong. */
  readonly story?: string;
  /** Cards to add. A card with the name of an existing entry replaces it. */
  readonly entries?: readonly CardInFile[];
  /** Names of entries to take out of the shared list. */
  readonly removeEntries?: readonly string[];
  /** Keys laid over `inregister.json`. A `null` value takes the key out. */
  readonly manifest?: Readonly<Record<string, unknown>>;
  /** words[language][key] */
  readonly words?: Readonly<Record<string, Readonly<Record<string, string | PluralForms | null>>>>;
  /** brands[brand][setting]. Use the brand id "shared" for the shared file. */
  readonly brands?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /** dark[brand][setting]: what a brand's dark side differs by (0130), laid over the side it has. `null` takes a setting out. */
  readonly dark?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /** The same for the side a reader who asks for more contrast sees, and for that side in the dark. */
  readonly 'more-contrast'?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  readonly 'dark.more-contrast'?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /** Extra floors, added to the existing ones. */
  readonly floors?: readonly Floor[];
  /** A customer's own `brands/scales.json`, laid over the scales the way the loader lays it: new steps, and where they go (`after`). */
  readonly scales?: ScaleFile['scales'];
  /** content[key][language] */
  readonly content?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /** helpers[name] */
  readonly helpers?: Readonly<Record<string, Helper | null>>;
  /** formatters[name] (0067) */
  readonly formatters?: Readonly<Record<string, Formatter | null>>;
  /** sources[entry name][target]: the code that draws a coded entry, as text. */
  readonly sources?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /** variants[name]: a variant set (0063). A set with the name of an existing one replaces it. */
  readonly variants?: Readonly<Record<string, Omit<VariantCard, 'file'>>>;
  /** behaviours[name]: a behaviour's card (0053). A card with the name of an existing one replaces it. */
  readonly behaviours?: Readonly<Record<string, Omit<BehaviourCard, 'file'> | null>>;
  /** behaviourSources[name][target]: a behaviour's code, as text. */
  readonly behaviourSources?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /** providers[name]: a sign-in adapter's card (0060). A card with the name of an existing one replaces it. */
  readonly providers?: Readonly<Record<string, Readonly<Record<string, unknown>> | null>>;
  /** providerSources[name][target]: a sign-in adapter's code, as text. */
  readonly providerSources?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /** ownerSources[owner name][target]: the code of an owner of state, as text. */
  readonly ownerSources?: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
  /** What `app-words.json` holds: word keys the app's own code reads. Replaces the definition's list. `null` takes the file away. */
  readonly appWords?: readonly string[] | null;
  /** Extra things left out on purpose, added to the existing ones. */
  readonly leftOut?: readonly LeftOut[];
  /** locks[composition]: the owner's locks from `locks.json` (0053), laid over the existing ones. `null` takes a composition's locks away. */
  readonly locks?: Readonly<Record<string, Readonly<Record<string, string>> | null>>;
  /** iconSets[name]: icon sets to register. A set with the name of an existing set replaces it. */
  readonly iconSets?: Readonly<Record<string, Omit<IconSet, 'file'> | null>>;
  /** fonts[name]: fonts to register. A font with the name of an existing font replaces it. */
  readonly fonts?: Readonly<Record<string, Omit<FontAsset, 'file'> | null>>;
  /** images[name]: images to register. An image with the name of an existing image replaces it. */
  readonly images?: Readonly<Record<string, Omit<ImageAsset, 'file'> | null>>;
  /** assetFiles[sha256]: stored files, with a path (relative to the repository root, the folder that holds the definition) and a size. */
  readonly assetFiles?: Readonly<Record<string, AssetFile>>;
  /** owners[name]: an owner of state, as its file is written. An owner with the name of an existing one replaces it. */
  readonly owners?: Readonly<Record<string, OwnerFile | null>>;
  /** The hosts content pictures may come from, in place of the list in inregister.json (0031). `null` takes the list away. */
  readonly pictureHosts?: readonly string[] | null;
  /** What `state/tiers.json` holds. `null` takes the file away. */
  readonly tiers?: Readonly<Record<string, unknown>> | null;
  readonly contract?: {
    /** Canned answers, as the files in contract/mock/ hold them. */
    readonly mock?: Readonly<Record<string, unknown>>;
    readonly calls?: Readonly<Record<string, Call | null>>;
    readonly apis?: Readonly<Record<string, Api | null>>;
    readonly maps?: Readonly<Record<string, AnswerMap | null>>;
    readonly actions?: Readonly<Record<string, Action | null>>;
    readonly state?: Readonly<Record<string, StateSlice | null>>;
    /** backend[path][method] */
    readonly backend?: Readonly<Record<string, Readonly<Record<string, Operation | null>>>>;
  };
}

/** Lays `changes` over `base`. A `null` value removes the key. */
function merged<T>(base: Readonly<Record<string, T>> | undefined, changes: Readonly<Record<string, T | null>> | undefined): Record<string, T> {
  const result: Record<string, T> = { ...base };
  for (const [key, value] of Object.entries(changes ?? {})) {
    if (value === null) delete result[key];
    else result[key] = value;
  }
  return result;
}

/** Lays changes over each inner map of a two-level map. */
function mergedDeep<T>(
  base: Readonly<Record<string, Readonly<Record<string, T>>>>,
  changes: Readonly<Record<string, Readonly<Record<string, T | null>>>> | undefined,
): Record<string, Record<string, T>> {
  const result: Record<string, Record<string, T>> = {};
  for (const [key, inner] of Object.entries(base)) result[key] = { ...inner };
  for (const [key, inner] of Object.entries(changes ?? {})) result[key] = merged(ownValue(result, key), inner);
  return result;
}

function overlayEntries(definition: Definition, overlay: Overlay, file: string, oldLevels: { name: string; level: string; file: string }[]): Definition['entries'] {
  const entries: Record<string, BlockCard | PageCard> = { ...definition.entries };
  for (const name of overlay.removeEntries ?? []) delete entries[name];
  // A mistake file may be written in the shorthand too.
  const added: string[] = [];
  for (const card of overlay.entries ?? []) {
    // A level name from before 0066 is read as a block, as the loader reads it, and noted for IR177.
    const old = (OLD_LEVELS as readonly unknown[]).includes(card.level);
    if (old) oldLevels.push({ name: card.name, level: String(card.level), file });
    const written = (old ? { ...card, level: 'block' } : card) as unknown as WrittenCard;
    entries[card.name] = { ...(expandCardShapes(written) as unknown as CardInFile), file };
    added.push(card.name);
  }
  for (const name of added) entries[name] = expandCardComposition(ownValue(entries, name) as unknown as WrittenCard, entries) as unknown as BlockCard | PageCard;
  return entries;
}

function overlayIconSets(definition: Definition, overlay: Overlay, file: string): Definition['iconSets'] {
  const sets: Record<string, IconSet> = { ...definition.iconSets };
  for (const [name, set] of Object.entries(overlay.iconSets ?? {})) {
    if (set === null) delete sets[name];
    else sets[name] = { ...set, file };
  }
  return sets;
}

function overlayFonts(definition: Definition, overlay: Overlay, file: string): Definition['fonts'] {
  const fonts: Record<string, FontAsset> = { ...definition.fonts };
  for (const [name, font] of Object.entries(overlay.fonts ?? {})) {
    if (font === null) delete fonts[name];
    else fonts[name] = { ...font, file };
  }
  return fonts;
}

function overlayImages(definition: Definition, overlay: Overlay, file: string): Definition['images'] {
  const images: Record<string, ImageAsset> = { ...definition.images };
  for (const [name, image] of Object.entries(overlay.images ?? {})) {
    if (image === null) delete images[name];
    else images[name] = { ...image, file };
  }
  return images;
}

/**
 * Lays an overlay's owners, and its changes to slices and actions, over the owners. A slice or action that an owner has
 * is changed there; a new one joins the old central files' owner, `app`.
 */
function overlayOwners(definition: Definition, overlay: Overlay, file: string): Record<string, Owner> {
  const owners: Record<string, Owner> = { ...definition.owners };
  for (const [name, written] of Object.entries(overlay.owners ?? {})) {
    if (written === null) delete owners[name];
    else owners[name] = name === LEGACY_OWNER ? { ...ownerFromFile(name, 'contract/state.json', written), legacy: true } : ownerFromFile(name, `state/${name}.json`, written);
  }
  const lay = (kind: 'slices' | 'actions', changes: Readonly<Record<string, unknown>> | undefined): void => {
    if (changes === undefined) return;
    // Each owner's items as a map while they change, so a change of many items copies none of them again.
    const items = new Map(Object.values(owners).map(owner => [owner.name, new Map<string, unknown>(Object.entries(owner[kind]))]));
    const holderOf = new Map<string, string>();
    for (const [name, held] of items) for (const item of held.keys()) if (!holderOf.has(item)) holderOf.set(item, name);
    const changed = new Set<string>();
    for (const [item, value] of Object.entries(changes)) {
      const holder = holderOf.get(item);
      if (value === null) {
        if (holder === undefined) continue;
        items.get(holder)?.delete(item);
        changed.add(holder);
        continue;
      }
      const target = holder ?? LEGACY_OWNER;
      if (holder === undefined && owners[LEGACY_OWNER] === undefined) {
        owners[LEGACY_OWNER] = { name: LEGACY_OWNER, file: 'contract/state.json', legacy: true, purpose: '', slices: {}, actions: {}, extra: [] };
        items.set(LEGACY_OWNER, new Map());
      }
      items.get(target)?.set(item, value);
      changed.add(target);
    }
    for (const name of changed) owners[name] = { ...owners[name], [kind]: Object.fromEntries(items.get(name) ?? []) } as Owner;
  };
  // Written in the shorthand as a state file is, so "@args.id" is a bind here too (#137). `null` still takes an item out.
  const expanded = (items: Readonly<Record<string, unknown>> | undefined, at: string): Record<string, unknown> | undefined =>
    items === undefined ? undefined : { ...items, ...expandItems(Object.fromEntries(Object.entries(items).filter(([, item]) => item !== null)), at) };
  lay('slices', expanded(overlay.contract?.state, file));
  lay('actions', expanded(overlay.contract?.actions, file));
  return owners;
}

/** Returns a new definition with the overlay applied. `file` is shown as the place the overlay's cards came from. */
/** The overlay without what nests too deep, and what that was, so nothing after this walks it (IR182). */
function withoutDeep(overlay: Overlay, file: string): { overlay: Overlay; tooDeep: string[] } {
  const tooDeep: string[] = [];
  const kept = Object.entries(overlay).flatMap(([part, value]): [string, unknown][] => {
    if (part === 'entries' && Array.isArray(value)) {
      const [deep, sound] = [true, false].map(wanted => (value as CardInFile[]).filter(card => nestsPast(card, MOST_NESTED) === wanted)) as [CardInFile[], CardInFile[]];
      tooDeep.push(...deep.map(card => `${file}: ${card.name}`));
      return [[part, sound]];
    }
    if (!nestsPast(value, MOST_NESTED)) return [[part, value]];
    tooDeep.push(`${file}: ${part}`);
    return [];
  });
  return { overlay: Object.fromEntries(kept) as Overlay, tooDeep };
}

/**
 * The shared settings and the brands after a change. What was filled into a brand is taken out first and filled in again,
 * so a change to a shared optional setting reaches each brand that does not write it, as the loader would read it (#375).
 */
function brandsLaidOver(definition: Definition, sharedTokens: Tokens, changes: Readonly<Record<string, Readonly<Record<string, string | null>>>>): Pick<Definition, 'sharedTokens' | 'brands' | 'filled'> {
  const written = Object.fromEntries(Object.entries(definition.brands).map(([id, tokens]) => [id, writtenSettings(tokens, ownValue(definition.filled, id))]));
  const brands = mergedDeep(written, changes);
  const filled: Record<string, readonly string[]> = {};
  for (const id of Object.keys(definition.filled ?? {})) {
    const full = fillOptional(brands[id] ?? {}, sharedTokens, definition.optionalSettings);
    brands[id] = full.tokens;
    filled[id] = full.filled;
  }
  return { sharedTokens, brands, filled };
}

/** The sides of the brands after a change. A side left with nothing in it is no side. */
function sidesLaidOver(definition: Definition, overlay: Overlay): Pick<Definition, 'sides'> {
  const changed = SIDE_NAMES.filter(side => overlay[side] !== undefined);
  if (changed.length === 0) return {};
  const laid = changed.map(side => {
    const merged = mergedDeep(definition.sides?.[side] ?? {}, overlay[side]) as Record<string, Record<string, string>>;
    return [side, Object.fromEntries(Object.entries(merged).filter(([, settings]) => Object.keys(settings).length > 0))] as const;
  });
  return { sides: { ...definition.sides, ...Object.fromEntries(laid) } };
}

/**
 * The words after a change. The change is laid over the definition's own words, and the base is laid under them again (0139):
 * a site's word taken out shows the product's once more. A null on a word that only the base holds takes it out.
 */
function wordsLaidOver(definition: Definition, overlay: Overlay, manifest: Definition['manifest']): Pick<Definition, 'words' | 'filledWords'> {
  const own = Object.fromEntries(Object.entries(definition.words).map(([language, words]) => [language, ownWords(words, ownValue(definition.filledWords, language))]));
  const nulled = Object.values(overlay.words ?? {}).flatMap(words => Object.entries(words ?? {}).flatMap(([key, value]) => (value === null ? [key] : [])));
  const without = new Set(nulled.filter(key => !Object.values(own).some(words => Object.hasOwn(words, key))));
  return withBaseWords(mergedDeep(own, overlay.words), definition.wordBase ?? {}, manifest.languages, manifest.defaultLanguage, without);
}

export function applyOverlay(definition: Definition, given: Overlay, file: string): Definition {
  const { overlay, tooDeep } = withoutDeep(given, file);
  const { shared, ...brandChanges } = overlay.brands ?? {};
  const contract = overlay.contract ?? {};
  const owners = overlayOwners(definition, overlay, file);
  // `pictureHosts` is a short way to lay a list over `inregister.json` (0031); `null` takes it out, as in `manifest`.
  const manifestChanges = overlay.pictureHosts === undefined ? overlay.manifest : { ...overlay.manifest, pictureHosts: overlay.pictureHosts };
  // Calls and maps may be written in the shorthand, named shapes included. A shape that cannot be read is said, as the loader says it.
  const shapeProblems: string[] = [];
  const calls = contract.calls === undefined ? undefined : expandItems(contract.calls, file, shapeProblems);
  const maps = contract.maps === undefined ? undefined : expandItems(contract.maps, file, shapeProblems);
  const scaleProblems: string[] = [];
  const scales = overlay.scales === undefined ? definition.scales : mergeScales({ scales: definition.scales }, { scales: overlay.scales }, scaleProblems).scales;
  // With new steps, every setting that names a scale gets the new list, as the loader does.
  const oldLevels = [...(definition.oldNames?.levels ?? [])];
  const entries = Object.fromEntries(
    Object.entries(overlayEntries(definition, overlay, file, oldLevels)).map(([name, card]) => [name, overlay.scales === undefined || card.props === undefined ? card : ({ ...card, props: resolveScales(card.props, scales) } as BlockCard | PageCard)]),
  );
  // A block that gets variants in this overlay takes the `variant` setting, as the loader gives it, so a use in the same change can name one.
  const variantSets = Object.fromEntries(Object.entries(overlay.variants ?? {}).map(([name, card]) => [name, { ...card, kind: 'variants' as const, file }]));
  withVariantSettings(entries as Record<string, BlockCard | PageCard>, variantSets);
  return {
    ...definition,
    loadProblems: [...definition.loadProblems, ...shapeProblems, ...scaleProblems],
    ...(tooDeep.length === 0 ? {} : { tooDeep: [...(definition.tooDeep ?? []), ...tooDeep] }),
    oldNames: { levels: oldLevels, atomsFolder: definition.oldNames?.atomsFolder ?? false },
    manifest: merged(definition.manifest as unknown as Readonly<Record<string, unknown>>, manifestChanges) as unknown as Definition['manifest'],
    entries,
    scales,
    // The overlay is a site's own scales file, so every step it adds is the site's.
    siteSteps: overlay.scales === undefined ? (definition.siteSteps ?? {}) : addedSteps({ scales: definition.scales }, { scales: overlay.scales }, definition.siteSteps),
    ...wordsLaidOver(definition, overlay, merged(definition.manifest as unknown as Readonly<Record<string, unknown>>, manifestChanges) as unknown as Definition['manifest']),
    ...brandsLaidOver(definition, merged(definition.sharedTokens, shared), brandChanges),
    ...sidesLaidOver(definition, overlay),
    floors: [...definition.floors, ...(overlay.floors ?? [])],
    content: mergedDeep(definition.content, overlay.content),
    owners,
    tiers: overlay.tiers === undefined ? definition.tiers : tiersFrom(overlay.tiers ?? {}, overlay.tiers !== null),
    helpers: merged(definition.helpers, overlay.helpers),
    formatters: merged(definition.formatters ?? {}, overlay.formatters),
    sources: mergedDeep(definition.sources, overlay.sources),
    ownerSources: mergedDeep(definition.ownerSources ?? {}, overlay.ownerSources),
    ...(overlay.variants === undefined && definition.variants === undefined ? {} : { variants: { ...(definition.variants ?? {}), ...Object.fromEntries(Object.entries(overlay.variants ?? {}).map(([name, card]) => [name, { ...card, kind: 'variants', file }])) } }),
    behaviours: merged(
      definition.behaviours ?? {},
      overlay.behaviours === undefined ? undefined : Object.fromEntries(Object.entries(overlay.behaviours).map(([name, card]) => [name, card === null ? null : ({ ...(expandCardShapes(card as unknown as WrittenCard) as unknown as BehaviourCard), file })])),
    ),
    // A card that names other code loses the code it had, so the check reads the newly named file or says it is missing.
    behaviourSources: mergedDeep(
      Object.fromEntries(Object.entries(definition.behaviourSources ?? {}).filter(([name]) => !targetsChanged(definition, overlay, name))),
      overlay.behaviourSources,
    ),
    ...(overlay.providers === undefined && definition.providers === undefined
      ? {}
      : {
          providers: merged(
            definition.providers ?? {},
            overlay.providers === undefined
              ? undefined
              : Object.fromEntries(Object.entries(overlay.providers).map(([name, card]) => [name, card === null ? null : ({ ...card, name: typeof card['name'] === 'string' ? card['name'] : name, file, extra: Object.keys(card).filter(key => !(PROVIDER_FIELDS as readonly string[]).includes(key)) } as unknown as ProviderCard)])),
          ),
          providerSources: mergedDeep(definition.providerSources ?? {}, overlay.providerSources),
        }),
    leftOut: [...definition.leftOut, ...(overlay.leftOut ?? [])],
    ...(overlay.locks === undefined ? {} : { locks: merged(definition.locks, overlay.locks) }),
    ...(overlay.appWords === undefined ? {} : { appWords: overlay.appWords ?? [] }),
    iconSets: overlayIconSets(definition, overlay, file),
    fonts: overlayFonts(definition, overlay, file),
    images: overlayImages(definition, overlay, file),
    assetFiles: { ...definition.assetFiles, ...Object.fromEntries(Object.entries(overlay.assetFiles ?? {}).map(([hash, stored]) => [hash, { ...stored, path: resolve(dirname(definition.root), stored.path) }])) },
    contract: {
      calls: merged(definition.contract.calls, calls),
      ...mergeOwners(owners),
      backend: { paths: mergedDeep(definition.contract.backend.paths, contract.backend) },
      apis: merged(definition.contract.apis, contract.apis),
      maps: merged(definition.contract.maps, maps),
    },
    ...(contract.mock === undefined ? {} : { mocks: merged(definition.mocks ?? {}, contract.mock) }),
  };
}

/** Whether an overlay's behaviour card names other code than the card it replaces, or is taken away. */
export function targetsChanged(definition: Definition, overlay: Overlay, name: string): boolean {
  if (overlay.behaviours === undefined || !Object.hasOwn(overlay.behaviours, name)) return false;
  const given = ownValue(overlay.behaviours, name);
  return given === null || given === undefined || JSON.stringify(sortedTargets(given.targets)) !== JSON.stringify(sortedTargets(ownValue(definition.behaviours, name)?.targets));
}

function sortedTargets(targets: Readonly<Record<string, string>> | undefined): [string, string][] {
  return Object.entries(targets ?? {}).sort(([a], [b]) => a.localeCompare(b));
}

export function readOverlay(file: string): Overlay {
  const overlay = JSON.parse(readFileSync(file, 'utf8')) as Overlay;
  if (overlay.helpers === undefined) return overlay;
  // Helpers may be in the shorthand, as in helpers.json. Read here, once: words that start with an escaped @ must not be read twice.
  const gone = Object.entries(overlay.helpers).filter(([, helper]) => helper === null);
  return { ...overlay, helpers: { ...Object.fromEntries(gone), ...expandItems(Object.fromEntries(Object.entries(overlay.helpers).filter(([, helper]) => helper !== null)), 'helpers.json') } };
}
