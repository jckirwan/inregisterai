/**
 * Taking a brand or a scale step out through the door (record 0135). Only the maintainer may, never the default brand, and
 * not while anything uses it: the refusal names what does. Uses are looked for in the definition as it would be after the
 * whole change, so a change may move each use away and take out in one go. The check then runs on the same candidate, and
 * refuses what it can see that is not looked for here.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SIDE_NAMES, childLists, darkPictureKey, isBind, ownValue, print, resolveScales, sideFile, stepSetting } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition, Floor, PageCard, Scale, ScaleFile, Schema } from '@inregister/definition';
import type { Problem } from '../../check/src/index.ts';

export interface Taken {
  readonly brands: readonly string[];
  /** steps[scale] = the steps to take out. */
  readonly steps: Readonly<Record<string, readonly string[]>>;
}

/** The most places a refusal names. The rest are counted. */
const MOST_NAMED = 8;

const problem = (code: string, message: string, where: string, fix: string): Problem => ({ code, severity: 'error', message, where, fix });
const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);
const quoted = (names: readonly string[]): string => `${names.slice(0, MOST_NAMED).map(name => `"${name}"`).join(', ')}${names.length > MOST_NAMED ? ` and ${names.length - MOST_NAMED} more` : ''}`;

const ownScales = (root: string): Partial<ScaleFile> => {
  const path = join(root, 'brands', 'scales.json');
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Partial<ScaleFile>) : {};
};

/**
 * What is asked for, and why it cannot be done at all, before anything is laid over the definition. `taken` holds only what
 * may be taken out.
 */
export function askedToTakeOut(
  remove: { readonly brands?: unknown; readonly steps?: unknown } | undefined,
  alsoSent: { readonly brands?: object; readonly dark?: object; readonly 'more-contrast'?: object; readonly 'dark.more-contrast'?: object; readonly scales?: object },
  before: Definition,
  root: string,
  maintainer: boolean,
): { readonly taken: Taken; readonly problems: Problem[] } {
  const brands: string[] = [];
  const steps: Record<string, string[]> = {};
  const taken: Taken = { brands, steps };
  const out: Problem[] = [];
  const no = (message: string, where: string, fix: string, code = 'IR900'): void => void out.push(problem(code, message, where, fix));
  const sentBrands = remove?.brands ?? [];
  const sentSteps = remove?.steps ?? {};
  if (!Array.isArray(sentBrands) || !sentBrands.every(name => typeof name === 'string')) no('"remove.brands" must be a list of brand names.', '(the change): remove.brands', 'Send "remove": { "brands": ["draft"] }.');
  if (!isObject(sentSteps) || !Object.values(sentSteps).every(list => Array.isArray(list) && list.every(step => typeof step === 'string' || typeof step === 'number'))) no('"remove.steps" must give a list of steps for each scale.', '(the change): remove.steps', 'Send "remove": { "steps": { "space": ["9"] } }.');
  if (out.length > 0) return { taken, problems: out };
  const wantedBrands = [...new Set(sentBrands as string[])];
  const wantedSteps = Object.entries(sentSteps as Record<string, (string | number)[]>).filter(([, list]) => list.length > 0);
  if (wantedBrands.length + wantedSteps.length === 0) return { taken, problems: out };
  if (!maintainer) {
    no('Only the maintainer may take out a brand or a scale step. A site that shows it would look wrong, and it is hard to undo.', '(the change): remove', 'Leave "remove.brands" and "remove.steps" out, and ask the maintainer to take it out while signed in (on a project, one of its owners).', 'IR907');
    return { taken, problems: out };
  }
  for (const name of wantedBrands) {
    const where = `brands/${name}.css`;
    if (name === before.manifest.defaultBrand) no(`"${name}" is the default brand, which a page with no brand is drawn in, so it cannot be taken out.`, where, 'Make another brand the default in inregister.json first.', 'IR908');
    else if (!before.manifest.brands.includes(name)) no(`There is no brand called "${name}" to take out.`, where, `The brands are ${before.manifest.brands.join(', ')}.`);
    else if (Object.hasOwn(alsoSent.brands ?? {}, name) || SIDE_NAMES.some(side => Object.hasOwn(alsoSent[side] ?? {}, name))) no(`This change both sets and takes out the brand "${name}".`, where, 'Send one or the other.');
    else brands.push(name);
  }
  const own = ownScales(root);
  for (const [name, list] of wantedSteps) {
    const where = `brands/scales.json: ${name}`;
    const scale = ownValue(before.scales, name);
    const mine = (ownValue(own.scales, name)?.steps ?? []).map(String);
    if (scale === undefined) {
      no(`There is no scale called "${name}".`, where, `The scales are ${Object.keys(before.scales).join(', ')}.`);
      continue;
    }
    if (Object.hasOwn(alsoSent.scales ?? {}, name)) {
      no(`This change both adds steps to "${name}" and takes steps out of it.`, where, 'Send one, then the other.');
      continue;
    }
    const wanted = [...new Set(list.map(String))];
    const not = wanted.filter(step => !mine.includes(step) || !scale.steps.map(String).includes(step));
    if (not.length > 0) {
      no(`The scale "${name}" has no step ${quoted(not)} of this definition's own to take out. A step of a released library stays.`, where, mine.length === 0 ? 'This definition added no step to it.' : `This definition's own steps of it are ${mine.join(', ')}.`);
      continue;
    }
    if (scale.steps.length - wanted.length < 1) {
      no(`This would take every step out of "${name}".`, where, 'Keep at least one.');
      continue;
    }
    // A step placed beside one that goes would lose its place.
    const places = { ...ownValue(own.scales, name)?.after, ...ownValue(own.scales, name)?.before } as Record<string, string | number>;
    const leaning = Object.entries(places).filter(([step, anchor]) => wanted.includes(String(anchor)) && !wanted.includes(step));
    if (leaning.length > 0) {
      no(`The scale "${name}" places the step ${quoted(leaning.map(([step]) => step))} beside one this change takes out.`, where, 'Take both out, or change its place in brands/scales.json by hand first.');
      continue;
    }
    steps[name] = wanted;
  }
  return { taken, problems: out };
}

/** The definition with the brands and steps gone, as the loader would read it from the files. */
export function withoutTaken(candidate: Definition, taken: Taken): Definition {
  const gone = new Set(taken.brands);
  const rest = <T>(map: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries(Object.entries(map).filter(([name]) => !gone.has(name)));
  const scales = Object.fromEntries(Object.entries(candidate.scales).map(([name, scale]) => {
    const out = ownValue(taken.steps, name);
    return [name, out === undefined ? scale : ({ ...scale, steps: scale.steps.filter(step => !out.includes(String(step))) } as Scale)];
  }));
  const changedScales = Object.keys(taken.steps).length > 0;
  const siteSteps = Object.fromEntries(Object.entries(candidate.siteSteps ?? {}).map(([name, list]) => [name, list.filter(step => ownValue(taken.steps, name)?.includes(String(step)) !== true)]));
  const brands = rest(candidate.brands);
  // A floor on a step that goes, whose setting nothing sets any longer, has nothing left to measure.
  const unset = Object.entries(taken.steps)
    .flatMap(([name, list]) => list.map(step => stepSetting(ownValue(candidate.scales, name) as Scale, step)))
    .filter(setting => !Object.hasOwn(candidate.sharedTokens, setting) && !Object.values(brands).some(tokens => Object.hasOwn(tokens, setting)));
  return {
    ...candidate,
    manifest: gone.size === 0 ? candidate.manifest : { ...candidate.manifest, brands: candidate.manifest.brands.filter(id => !gone.has(id)), brandNames: rest(candidate.manifest.brandNames) },
    brands,
    ...(candidate.filled === undefined ? {} : { filled: rest(candidate.filled) }),
    ...(candidate.sides === undefined ? {} : { sides: Object.fromEntries(Object.entries(candidate.sides).map(([side, brandsOf]) => [side, rest(brandsOf ?? {})])) }),
    scales,
    ...(changedScales
      ? {
          siteSteps,
          entries: Object.fromEntries(Object.entries(candidate.entries).map(([name, card]) => [name, card.props === undefined ? card : ({ ...card, props: resolveScales(card.props, scales) } as BlockCard | PageCard)])),
          floors: candidate.floors.filter(floor => !unset.some(setting => namesSetting(floor, setting))),
        }
      : {}),
  };
}

const namesSetting = (floor: Floor, setting: string): boolean => floor.text === setting || floor.on === setting || floor.clear === setting || Object.values(floor.unset ?? {}).includes(setting);

/** Calls `found` for each place in `value` that the schema says is of the kind `wanted` asks about. */
function eachOf(schema: Schema | undefined, value: unknown, wanted: (schema: Schema) => boolean, found: (value: unknown) => void): void {
  if (schema === undefined || value === undefined || value === null || isBind(value)) return;
  if (wanted(schema)) found(value);
  if (Array.isArray(value)) for (const one of value) eachOf(schema.items, one, wanted, found);
  else if (isObject(value)) for (const [name, inner] of Object.entries(value)) eachOf(ownValue(schema.properties, name) ?? schema.values, inner, wanted, found);
}

/** Every place in the definition that reads a value of one kind, by what a person would look for. */
function users(definition: Definition, wanted: (schema: Schema) => boolean, is: (value: unknown) => boolean): string[] {
  const out = new Set<string>();
  const look = (schema: Schema | undefined, value: unknown, where: string): void => eachOf(schema, value, wanted, one => void (is(one) && out.add(where)));
  const settings = (block: string, given: Readonly<Record<string, unknown>>, where: string): void => {
    const props = ownValue(definition.entries, block)?.props?.properties;
    for (const [name, value] of Object.entries(given)) look(ownValue(props, name), value, where);
  };
  const walk = (nodes: readonly CompositionNode[], where: string): void => {
    for (const node of nodes) {
      if (node.use !== undefined) settings(node.use, node.props ?? {}, where);
      for (const [, children] of childLists(node)) walk(children, where);
    }
  };
  for (const card of Object.values(definition.entries)) {
    walk(card.composition ?? [], card.file);
    const content = (card as PageCard).content;
    if (content !== undefined) for (const [language, given] of Object.entries(ownValue(definition.content, content.key) ?? {})) look(content.shape, given, `content/${content.key}.${language}.json`);
  }
  for (const set of Object.values(definition.variants ?? {})) for (const [name, variant] of Object.entries(set.variants)) settings(set.block, variant.settings, `${set.file}: ${name}`);
  for (const [name, slice] of Object.entries(definition.contract.state)) look(slice.shape, slice.initial, `state: ${name}`);
  return [...out];
}

/** What still uses each brand and step that is to go, one refusal for each, or nothing. */
export function stillUsed(after: Definition, taken: Taken): Problem[] {
  const out: Problem[] = [];
  const used = (what: string, where: string, names: readonly string[]): void => {
    if (names.length > 0) out.push(problem('IR909', `${what} cannot be taken out while something uses it: ${quoted(names)}.`, where, 'Change each of them to use something else, in the same change or an earlier one.'));
  };
  for (const brand of taken.brands) {
    used(`The brand "${brand}"`, `brands/${brand}.css`, [
      ...users(after, schema => schema.format === 'brand', value => value === brand),
      ...Object.entries(after.images).flatMap(([name, image]) => ([brand, darkPictureKey(brand)].some(key => Object.hasOwn(image.variants ?? {}, key)) ? [`the picture of the image "${name}" for this brand`] : [])),
    ]);
  }
  for (const [scale, list] of Object.entries(taken.steps)) {
    for (const step of list) {
      // The scale as it was: the candidate no longer says which setting the step reads any differently.
      const setting = stepSetting(ownValue(after.scales, scale) as Scale, step);
      const reads = new RegExp(`var\\(\\s*${setting.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[,)]`);
      const layers: [string, Readonly<Record<string, string>>][] = [
        ['brands/shared.css', after.sharedTokens],
        ...Object.entries(after.brands).map(([id, tokens]): [string, Readonly<Record<string, string>>] => [`brands/${id}.css`, tokens]),
        ...SIDE_NAMES.flatMap(side => Object.entries(after.sides?.[side] ?? {}).map(([id, tokens]): [string, Readonly<Record<string, string>>] => [sideFile(id, side), tokens])),
      ];
      used(`The step "${step}" of the scale "${scale}"`, `brands/scales.json: ${scale}`, [
        // A step per screen, such as "4 lg:6", names each of its steps.
        ...users(after, schema => schema.scale === scale, value => String(value).trim().split(/\s+/).some(part => part.replace(/^@?[a-z0-9]+(\/[a-z0-9-]+)?:/, '') === step)),
        ...layers.flatMap(([file, tokens]) => Object.entries(tokens).flatMap(([name, value]) => (reads.test(value) ? [`${file}: ${name}`] : []))),
      ]);
    }
  }
  return out;
}

/**
 * The files the taking out writes and removes, added to what the rest of the change writes and removes. A file the rest of
 * the change already writes, such as scales.json with a step added to another scale, is worked on as it is about to be
 * written, so what is saved is what the check passed.
 */
export function takenFiles(root: string, candidate: Definition, taken: Taken, writes: Map<string, string>, removals: string[]): void {
  for (const brand of taken.brands) {
    for (const path of [join('brands', `${brand}.css`), ...SIDE_NAMES.map(side => sideFile(brand, side))]) if (existsSync(join(root, path))) removals.push(path);
  }
  if (Object.keys(taken.steps).length === 0) return;
  const pending = (path: string): string | undefined => writes.get(path) ?? (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : undefined);
  const scalesPath = join('brands', 'scales.json');
  const file = JSON.parse(pending(scalesPath) ?? '{}') as Partial<ScaleFile>;
  const scales: Record<string, unknown> = { ...file.scales };
  for (const [name, list] of Object.entries(taken.steps)) {
    const held = ownValue(file.scales, name) as Scale & { after?: Record<string, unknown>; before?: Record<string, unknown> };
    const without = (places: Record<string, unknown> | undefined): Record<string, unknown> => Object.fromEntries(Object.entries(places ?? {}).filter(([step]) => !list.includes(step)));
    const steps = held.steps.filter(step => !list.includes(String(step)));
    // Over a library, a scale with no step of the site's own left says nothing.
    if (steps.length === 0 && held.reads === undefined) delete scales[name];
    else scales[name] = { ...held, steps, ...(held.after === undefined ? {} : { after: without(held.after) }), ...(held.before === undefined ? {} : { before: without(held.before) }) };
  }
  writes.set(scalesPath, print({ ...file, scales } as never));
  const floorsPath = join('brands', 'floors.json');
  const text = pending(floorsPath);
  if (text === undefined) return;
  const held = JSON.parse(text) as Floor[];
  const checked = new Set(candidate.floors.map(floor => JSON.stringify([floor.text, floor.on, floor.min])));
  const kept = held.filter(floor => checked.has(JSON.stringify([floor.text, floor.on, floor.min])));
  if (kept.some((floor, at) => floor !== held[at]) || kept.length !== held.length) writes.set(floorsPath, print(kept as never));
}
