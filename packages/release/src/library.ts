import { stepSetting } from '@inregister/definition';
import type { BlockCard, Definition, Floor, LibraryNote, OptionalSetting, PageCard } from '@inregister/definition';
import { sharedList } from '../../generate/src/web.ts';
import type { OutputFile } from '../../generate/src/index.ts';
import { RELEASE_VERSION } from '../../web/src/release.ts';

/** What a release says about itself. */
export const RELEASE: LibraryNote = { name: 'InRegisterAi', version: RELEASE_VERSION, package: '@inregister/release' };

/** Where, inside a release, the library's cards point for their web code. Read from `library/blocks/`. */
const WEB_CODE = '../../web/index.js';

/**
 * The product's own coded blocks: the cards in the definition's `blocks/` folder.
 * Blocks a company registers from its own folder (such as the sample's `wordmark`) are not part of a release.
 */
export function productBlocks(definition: Definition): (BlockCard | PageCard)[] {
  return Object.values(definition.entries)
    .filter(card => card.kind === 'coded' && card.file.startsWith('blocks/'))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The product's own composed blocks (0053): composition cards in the definition's `blocks/` folder, such as `popover`, made of
 * the product's atoms and behaviours. They carry no code, so a release ships their cards alone, locked, beside the coded ones.
 */
export function productCompositions(definition: Definition): (BlockCard | PageCard)[] {
  return Object.values(definition.entries)
    .filter(card => card.kind === 'composition' && card.level !== 'page' && card.file.startsWith('blocks/'))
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

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * The `library/` folder of a release: what a definition built on the release reads.
 * The blocks' cards (locked), the settings a brand must give and may give, the shared settings, the floors
 * that apply to those settings, the helpers, what was left out on purpose, and the shared list for `find`.
 */
export function libraryFiles(definition: Definition, styles: string): OutputFile[] {
  const blocks = productBlocks(definition);
  const required = requiredSettings(definition, styles);
  const known = new Set([...required, ...Object.keys(definition.sharedTokens), ...Object.keys(definition.optionalSettings)]);
  const floors: Floor[] = definition.floors.filter(floor => known.has(floor.text) && known.has(floor.on));
  const optional: Record<string, OptionalSetting> = { ...definition.optionalSettings };
  const shared = Object.entries(definition.sharedTokens).map(([name, value]) => `${name}: ${value};`);
  const composed = productCompositions(definition);
  const names = new Set([...blocks, ...composed].map(card => card.name));
  const list = sharedList(definition);

  const files: OutputFile[] = [
    { path: 'library/library.json', content: json(RELEASE) },
    { path: 'library/brands/required.json', content: json(required) },
    { path: 'library/brands/optional.json', content: json(optional) },
    { path: 'library/brands/floors.json', content: json(floors) },
    { path: 'library/brands/scales.json', content: json({ scales: definition.scales, renames: definition.renames }) },
    { path: 'library/brands/shared.css', content: `/* Settings every brand shares, from ${RELEASE.name} ${RELEASE.version}. A brand may not change these. */\n${shared.join('\n')}\n` },
    { path: 'library/helpers.json', content: json(definition.helpers) },
    { path: 'library/left-out.json', content: json(definition.leftOut) },
    { path: 'library/shared-list.json', content: json({ ...list, entries: list.entries.filter(entry => names.has(entry.name)) }) },
  ];
  for (const card of blocks) {
    const { file: _file, ...rest } = card;
    files.push({ path: `library/blocks/${card.name}.json`, content: json({ ...rest, targets: Object.fromEntries(Object.keys(card.targets ?? {}).map(target => [target, WEB_CODE])) }) });
  }
  for (const card of composed) {
    const { file: _file, ...rest } = card;
    files.push({ path: `library/blocks/${card.name}.json`, content: json(rest) });
  }
  // The behaviours base (0053): its cards, locked, so a definition built on the release checks a use of one. Their code is in
  // the release's web core, which registers them whenever the runtime is.
  for (const card of Object.values(definition.behaviours ?? {}).filter(one => one.file.startsWith('behaviours/'))) {
    const { file: _file, ...rest } = card;
    files.push({ path: `library/behaviours/${card.name}.json`, content: json({ ...rest, targets: Object.fromEntries(Object.keys(card.targets ?? {}).map(target => [target, WEB_CODE])) }) });
  }
  return files;
}
