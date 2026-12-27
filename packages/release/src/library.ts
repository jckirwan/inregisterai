import { BASE_CONFIG, BASE_WORDS, NEUTRAL_BRAND, SHIPPED_HELPERS, inAtomsFolder, stepSetting, variantKeys } from '@inregister/definition';
import type { BlockCard, Definition, Floor, LibraryNote, OptionalSetting, PageCard } from '@inregister/definition';
import { sharedList } from '../../generate/src/web.ts';
import type { OutputFile } from '../../generate/src/index.ts';
import { RELEASE_VERSION } from '../../web/src/release.ts';

/** What a release says about itself. */
export const RELEASE: LibraryNote = { name: 'InRegisterAi', version: RELEASE_VERSION, package: '@inregister/release' };

/**
 * The file name of the release's stylesheet for the atoms (0053: only atoms are coded), inside `web/` and as the package's
 * `./<name>` export. It is named once here, so a new name is a one-line change. Sites import it by this name, so a change
 * keeps the old name as well for at least one release.
 */
export const STYLESHEET_FILE = 'ir-atoms.css';

/** The stylesheet's name before 0066. A release still writes it, the same bytes, so a site that imports it keeps working. */
export const OLD_STYLESHEET_FILE = 'blocks.css';

/** Where, inside a release, the library's cards point for their web code. Read from `library/atoms/` (0066; `library/blocks/` before it). */
const WEB_CODE = '../../web/index.js';

/**
 * The product's own atoms: the coded cards in the definition's `atoms/` folder (0066).
 * Coded cards a company registers from its own folder (such as the sample's `wordmark`) are not part of a release.
 */
export function productBlocks(definition: Definition): (BlockCard | PageCard)[] {
  return Object.values(definition.entries)
    .filter(card => card.kind === 'coded' && inAtomsFolder(card.file))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The brand settings the product's blocks read, worked out from their code and the one stylesheet.
 * Raw palette values, shared settings and optional settings are not on the list: a brand must set every other one.
 */
export function requiredSettings(definition: Definition, styles: string): string[] {
  // An optional setting's default may read another setting (a rank's heading case follows `--heading-case`), so a brand must set that one too.
  const defaults = Object.values(definition.optionalSettings).map(setting => setting.default);
  const code = [styles, ...productBlocks(definition).map(card => definition.sources[card.name]?.['web'] ?? ''), ...defaults].join('\n');
  // The stylesheet writes a class for each step of each scale, and each step reads a setting (and the text that goes on it), so a brand must set those too.
  const steps = Object.values(definition.scales).flatMap(scale =>
    scale.steps.flatMap(step => {
      const own = stepSetting(scale, step);
      return [own, ...(scale.floors ?? []).flatMap(floor => [(floor.text ?? '{setting}').replaceAll('{setting}', own), floor.on.replaceAll('{setting}', own)])];
    }),
  );
  const read = new Set([...[...code.matchAll(/--[a-z][a-z0-9-]*/g)].map(match => match[0]), ...steps]);
  const brand = definition.brands[definition.manifest.defaultBrand] ?? {};
  return Object.keys(brand)
    .filter(name => !name.startsWith('--palette-') && read.has(name) && !(name in definition.sharedTokens) && !(name in definition.optionalSettings))
    .sort();
}

/** The colour roles other settings may follow, so a site that gives the role changes what hangs from it. */
const ROLES = ['--color-action', '--color-text', '--color-muted', '--color-line', '--color-danger'] as const;
/** The surfaces drawn in the page's own colour in a sample brand. They follow the page, so a dark page takes them with it. */
const ON_PAGE = new Set(['--color-raised', '--color-overlay', '--field-surface', '--pick-surface']);
const PALETTE = /var\(\s*(--palette-[a-z0-9-]+)\s*\)/g;

/**
 * One sample brand as a starter: every setting a brand must set, with no raw palette and no font file. A value the sample takes
 * from its palette follows the role that palette colour plays, so it moves with the site's own colour.
 */
export function starterBrand(definition: Definition, id: string, required: readonly string[]): string {
  const tokens = definition.brands[id] ?? {};
  const role = new Map<string, string>();
  for (const name of ROLES) {
    const palette = /^var\(\s*(--palette-[a-z0-9-]+)\s*\)$/.exec(tokens[name]?.trim() ?? '')?.[1];
    if (palette !== undefined && !role.has(palette)) role.set(palette, name);
  }
  const page = /^var\(\s*(--palette-[a-z0-9-]+)\s*\)$/.exec(tokens['--color-surface']?.trim() ?? '')?.[1];
  const lines = required.map(name => {
    // The sample's fonts are files of the sample's own, which a release does not carry.
    if (name === '--font-body' || name === '--font-heading') return `${name}: system-ui, sans-serif;`;
    const value = (tokens[name] ?? '').replace(PALETTE, (_all, palette: string) => {
      const follows = ON_PAGE.has(name) && palette === page ? '--color-surface' : role.get(palette);
      return follows !== undefined && follows !== name ? `var(${follows})` : (tokens[palette] ?? '');
    });
    return `${name}: ${value};`;
  });
  // A second button keeps an edge of its own, even where the sample's main button has none: a site's outline button is moved
  // to it, and without the edge it would read as plain words.
  if (!required.includes('--button-secondary-border-width')) lines.push('--button-secondary-border-width: 1px;');
  return `/* A starter brand, from InRegisterAi's sample brand "${id}". Change any of it. */\n${lines.join('\n')}\n`;
}

/**
 * A card without the looks that variant sets registered here gave it (0063). A release ships no variant set, so a look left
 * on the atom would name nothing, and a site could not register the recipe that gives it.
 */
function withoutRegisteredLooks<T extends BlockCard | PageCard>(card: T, definition: Definition): T {
  const variant = card.props?.properties?.['variant'];
  const given = new Set(Object.values(definition.variants ?? {}).filter(set => set.block === card.name).flatMap(variantKeys));
  if (variant === undefined || given.size === 0) return card;
  const { variant: _variant, ...others } = card.props?.properties ?? {};
  const own = (variant.enum ?? []).filter(step => !given.has(String(step)));
  return { ...card, props: { ...card.props, properties: own.length === 0 ? others : { ...others, variant: { ...variant, enum: own } } } };
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * The `library/` folder of a release (0062: atoms and behaviours only; every composition is a recipe, kept in `recipes/`): what a definition built on the release reads.
 * The atoms' cards (locked), the settings a brand must give and may give, the shared settings, the floors
 * that apply to those settings, the helpers, the formatters, what was left out on purpose, and the shared list for `find`.
 * The base config (the shared settings, floors, optional settings and scales) is the product's own base (0132), whatever
 * the definition the release is built from adds to it. The neutral brand goes with it.
 */
export function libraryFiles(built: Definition, styles: string): OutputFile[] {
  const definition: Definition = {
    ...built,
    entries: Object.fromEntries(Object.entries(built.entries).map(([name, card]) => [name, withoutRegisteredLooks(card, built)])),
    sharedTokens: BASE_CONFIG.sharedTokens,
    floors: BASE_CONFIG.floors,
    optionalSettings: BASE_CONFIG.optionalSettings,
    scales: BASE_CONFIG.scales.scales,
    settingKinds: BASE_CONFIG.kinds,
    renames: BASE_CONFIG.scales.renames ?? [],
  };
  const blocks = productBlocks(definition);
  const required = requiredSettings(definition, styles);
  const known = new Set([...required, ...Object.keys(definition.sharedTokens), ...Object.keys(definition.optionalSettings)]);
  const floors: Floor[] = definition.floors.filter(floor => known.has(floor.text) && known.has(floor.on));
  const optional: Record<string, OptionalSetting> = { ...definition.optionalSettings };
  const shared = Object.entries(definition.sharedTokens).map(([name, value]) => `${name}: ${value};`);
  const names = new Set(blocks.map(card => card.name));
  const list = sharedList(definition);

  const files: OutputFile[] = [
    { path: 'library/library.json', content: json(RELEASE) },
    { path: 'library/brands/required.json', content: json(required) },
    { path: 'library/brands/optional.json', content: json(optional) },
    { path: 'library/brands/kinds.json', content: json(definition.settingKinds) },
    { path: 'library/brands/floors.json', content: json(floors) },
    { path: 'library/brands/scales.json', content: json({ scales: definition.scales, renames: definition.renames }) },
    { path: 'library/brands/shared.css', content: `/* Settings every brand shares, from ${RELEASE.name} ${RELEASE.version}. A brand may not change these. */\n${shared.join('\n')}\n` },
    // The one brand the product ships (0132), whole: a new project, or a definition with no brand yet, starts from it.
    { path: `library/brands/${NEUTRAL_BRAND.id}.css`, content: NEUTRAL_BRAND.css },
    { path: 'library/helpers.json', content: json(Object.fromEntries(Object.entries(definition.helpers).filter(([name]) => SHIPPED_HELPERS.includes(name)))) },
    // The formatters (0067): the product's one of each kind. A site's own words say the missing value and the ordinal forms.
    { path: 'library/formatters.json', content: json(definition.formatters ?? {}) },
    // The base of words (0139), one file a language.
    ...Object.entries(BASE_WORDS).map(([language, words]) => ({ path: `library/words/${language}.json`, content: json(words) })),
    // A left-out entry may point at a recipe (0062). The library holds no recipe, so it keeps only the names that are in it.
    { path: 'library/left-out.json', content: json(definition.leftOut.map(item => ({ ...item, use: (item.use ?? []).filter(name => names.has(name)) }))) },
    { path: 'library/shared-list.json', content: json({ ...list, entries: list.entries.filter(entry => names.has(entry.name)) }) },
  ];
  // A starter for a site's first brand: the sample brands, cut to what a brand must set, so a draft from a scan can be whole.
  for (const id of Object.keys(definition.brands).sort()) files.push({ path: `library/starter/${id}.css`, content: starterBrand(definition, id, required) });
  for (const card of blocks) {
    const { file: _file, ...rest } = card;
    files.push({ path: `library/atoms/${card.name}.json`, content: json({ ...rest, targets: Object.fromEntries(Object.keys(card.targets ?? {}).map(target => [target, WEB_CODE])) }) });
  }
  // The behaviours base (0053): its cards, locked, so a definition built on the release checks a use of one. Their code is in
  // the release's web core, which registers them whenever the runtime is.
  for (const card of Object.values(definition.behaviours ?? {}).filter(one => one.file.startsWith('behaviours/'))) {
    const { file: _file, ...rest } = card;
    files.push({ path: `library/behaviours/${card.name}.json`, content: json({ ...rest, targets: Object.fromEntries(Object.keys(card.targets ?? {}).map(target => [target, WEB_CODE])) }) });
  }
  return files;
}
