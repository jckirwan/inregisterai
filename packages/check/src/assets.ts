import { BLOCK_ICONS, brandIconSet, findIcon, iconUses, ownValue, splitIconName } from '@inregister/definition';
import type { Definition, IconSet } from '@inregister/definition';
import { error, quoteList } from './problem.ts';
import type { Problem } from './problem.ts';
import { closestNames } from './suggest.ts';

/**
 * Assets: icon sets, and the icon names that pages ask for.
 *
 * IR801 an icon set uses a drawing element, attribute or value that is not allowed
 * IR802 a brand names an icon set that is not registered
 * IR803 a page or composite asks for an icon that a brand's icon set does not have
 * IR804 a pinned icon names a set that is not registered, or that does not have the icon
 * IR805 a brand's icon set lacks an icon the blocks draw for themselves
 * IR806 an icon setting is given a bound value, not a name typed in
 * IR807 an alias in an icon set points at an icon the set does not have
 * IR808 an icon set's name is not lowercase letters, digits and hyphens, or the set is over 2 MB
 * IR809 an icon set is not the shape an icon set has
 * IR810 an icon set takes the name of the base set, which would change the shared names under every page
 */

/** The name of an icon set. It goes into CSS class and variable names and a file name. */
export const SET_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The most an icon set may weigh as JSON, in bytes. It matches the 2 MB the HTTP door reads. */
export const MAX_SET_BYTES = 2 * 1024 * 1024;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The only drawing elements an icon may use. */
export const ICON_ELEMENTS: readonly string[] = ['path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'g'];

/** The only attributes an icon may use. `fill` is allowed too, but only as `currentColor`. */
export const ICON_ATTRIBUTES: readonly string[] = ['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'points', 'width', 'height', 'transform', 'fill'];

const VALUE = /^[0-9a-zA-Z.,\s\-+()]*$/;

export function checkAssets(definition: Definition): Problem[] {
  const out: Problem[] = [];
  // A set that is not the right shape cannot be read by the rules below, so it is left out of them, and only it: every
  // other set is still held to them, or one broken set would let a later set with a script in through the door.
  const readable: Record<string, IconSet> = {};
  for (const [key, set] of Object.entries(definition.iconSets)) if (checkSetHeader(definition, key, set, out)) readable[key] = set;
  const setNames = Object.keys(definition.iconSets);
  for (const set of Object.values(readable)) {
    checkSet(set, out);
    checkAliases(set, out);
  }
  definition = { ...definition, iconSets: readable };
  const brandSets = new Map<string, string>();
  for (const id of Object.keys(definition.brands)) {
    const name = brandIconSet(definition, id);
    brandSets.set(id, name);
    checkBrand(definition, id, name, setNames, out);
  }
  checkUses(definition, brandSets, out);
  return out;
}

function fileOf(set: IconSet): string {
  return set.file ?? `icons/${set.name}.json`;
}

/** The first thing wrong with one drawing element, or undefined when it is fine. */
function elementProblem(node: unknown): string | undefined {
  if (!Array.isArray(node) || typeof node[0] !== 'string' || typeof node[1] !== 'object' || node[1] === null) {
    return 'has a drawing element that is not a tag and its attributes';
  }
  const [tag, attrs] = node as [string, Record<string, unknown>];
  if (!ICON_ELEMENTS.includes(tag)) return `uses the element "${tag}"`;
  for (const [name, value] of Object.entries(attrs)) {
    if (!ICON_ATTRIBUTES.includes(name)) return `uses the attribute "${name}"`;
    if (typeof value !== 'string') return `gives "${name}" a value that is not text`;
    if (name === 'fill' ? value !== 'currentColor' : !VALUE.test(value) || /url/i.test(value)) return `gives "${name}" the value "${value}"`;
  }
  return undefined;
}

/** What is wrong with the shape of a set, one short phrase each. */
function shapeProblems(set: unknown): string[] {
  if (!isRecord(set)) return ['is not an object'];
  const found: string[] = [];
  if (set['kind'] !== 'icon-set') found.push('has a "kind" that is not "icon-set"');
  if (set['style'] !== 'line' && set['style'] !== 'fill') found.push('has a "style" that is not "line" or "fill"');
  const box = typeof set['viewBox'] === 'string' ? set['viewBox'].trim().split(/\s+/) : [];
  if (box.length !== 4 || box.some(part => part === '' || !Number.isFinite(Number(part)))) found.push('has a "viewBox" that is not four numbers');
  if (typeof set['licence'] !== 'string' || set['licence'].trim() === '') found.push('has no "licence"');
  const icons = set['icons'];
  if (!isRecord(icons)) found.push('has "icons" that is not an object of icons');
  else {
    for (const [name, nodes] of Object.entries(icons)) {
      const ok = Array.isArray(nodes) && nodes.every(node => Array.isArray(node) && node.length === 2 && typeof node[0] === 'string' && isRecord(node[1]) && Object.values(node[1]).every(value => typeof value === 'string'));
      if (!ok) found.push(`has an icon "${name}" that is not a list of [tag, attributes] with text values`);
    }
  }
  const aliases = set['aliases'];
  if (aliases !== undefined && !(isRecord(aliases) && Object.values(aliases).every(value => typeof value === 'string'))) found.push('has "aliases" that is not an object of names');
  const flip = set['flip'];
  if (flip !== undefined && !(Array.isArray(flip) && flip.every(item => typeof item === 'string'))) found.push('has "flip" that is not a list of names');
  return found;
}

/** The rules about a set as a whole: its name, its weight and its shape. Says whether the set is the shape the other rules can read. */
function checkSetHeader(definition: Definition, key: string, set: IconSet, out: Problem[]): boolean {
  const name = isRecord(set) && typeof set['name'] === 'string' ? set['name'] : key;
  const file = isRecord(set) && typeof set['file'] === 'string' ? set['file'] : `icons/${key}.json`;
  if (!SET_NAME.test(name)) {
    out.push(error('IR808', `The icon set name "${name}" is not lowercase letters, digits and hyphens.`, file, 'Name the set with lowercase letters, digits and hyphens, such as "brandmarks". The name goes into style names and file names.'));
  }
  // The base set is the only one with no file of its own. Any other set with its name would replace it.
  if ((key === definition.baseIconSet || name === definition.baseIconSet) && isRecord(set) && set['file'] !== undefined) {
    out.push(error('IR810', `The icon set "${name}" takes the name of the base set, which would change the shared names under every page.`, file, `Pick another name for this set. To use its icons, set "--icon-set" in a brand, or pin an icon as "set:name". To change what a shared name draws, add an alias in this set.`));
  }
  if ((JSON.stringify(set) ?? '').length > MAX_SET_BYTES) {
    out.push(error('IR808', `The icon set "${name}" is too large. The most is 2 MB.`, file, 'Put fewer icons in the set, or split them into more than one set.'));
  }
  const shape = shapeProblems(set);
  if (shape.length > 0) {
    const more = shape.length > 1 ? ` It has ${shape.length - 1} more shape problem${shape.length > 2 ? 's' : ''}.` : '';
    out.push(error('IR809', `The icon set "${name}" ${shape[0]}.${more}`, file, 'An icon set has "kind": "icon-set", a "style" of "line" or "fill", a "viewBox" of four numbers, a "licence", "icons" as lists of [tag, attributes], and optional "aliases" and "flip".'));
  }
  return shape.length === 0;
}

function checkSet(set: IconSet, out: Problem[]): void {
  for (const [name, nodes] of Object.entries(set.icons)) {
    const list: readonly unknown[] = Array.isArray(nodes) ? nodes : [];
    const found = list.map(elementProblem).find(text => text !== undefined) ?? (Array.isArray(nodes) ? undefined : 'is not a list of drawing elements');
    if (found === undefined) continue;
    out.push(
      error(
        'IR801',
        `The icon "${name}" in the set "${set.name}" ${found}, which an icon may not do.`,
        `${fileOf(set)}: icons.${name}`,
        `Draw it with only ${quoteList(ICON_ELEMENTS)}, the attributes ${quoteList(ICON_ATTRIBUTES)}, and values of plain numbers and letters. "fill" may only be "currentColor". Remove scripts, event attributes and outside references.`,
      ),
    );
  }
}

function checkAliases(set: IconSet, out: Problem[]): void {
  for (const [alias, target] of Object.entries(set.aliases ?? {})) {
    if (ownValue(set.icons, target) !== undefined) continue;
    out.push(
      error(
        'IR807',
        `The alias "${alias}" in the set "${set.name}" points at "${target}", which the set does not have.`,
        `${fileOf(set)}: aliases.${alias}`,
        `Point "${alias}" at an icon in "${set.name}", or add "${target}" to the set.`,
      ),
    );
  }
}

function checkBrand(definition: Definition, id: string, name: string, setNames: readonly string[], out: Problem[]): void {
  const file = `brands/${id}.css`;
  const set = ownValue(definition.iconSets, name);
  if (set === undefined) {
    out.push(error('IR802', `Brand "${id}" uses the icon set "${name}", which is not registered.`, file, `Set "--icon-set" in ${file} to a registered set: ${quoteList(setNames)}. Or register "${name}" first.`));
    return;
  }
  const lacking = BLOCK_ICONS.filter(icon => findIcon(definition, name, icon) === undefined);
  if (lacking.length > 0) {
    out.push(
      error(
        'IR805',
        `Brand "${id}" uses the icon set "${name}", which lacks ${quoteList(lacking)}. The blocks draw ${lacking.length === 1 ? 'it' : 'them'} themselves.`,
        file,
        `Add ${quoteList(lacking)} to "${name}", under its own name or as an alias, or pick another set for "${id}".`,
      ),
    );
  }
}

function checkUses(definition: Definition, brandSets: ReadonlyMap<string, string>, out: Problem[]): void {
  for (const use of iconUses(definition)) {
    if (use.name === undefined) {
      out.push(
        error(
          'IR806',
          `"${use.card}" gives an icon a value that is bound, not a name typed in.`,
          use.file,
          'Type the icon name in. To choose between two icons, put each on its own node and show one with "when".',
        ),
      );
      continue;
    }
    const split = splitIconName(use.name);
    if (split.set !== undefined) {
      checkPin(definition, use.card, use.file, use.name, split.set, split.name, out);
      continue;
    }
    for (const [brand, setName] of brandSets) {
      const set = ownValue(definition.iconSets, setName);
      if (set === undefined || findIcon(definition, setName, use.name) !== undefined) continue;
      const near = closestNames(use.name, [...Object.keys(set.icons), ...Object.keys(set.aliases ?? {})]);
      out.push(
        error(
          'IR803',
          `"${use.card}" asks for the icon "${use.name}", but brand "${brand}" uses the set "${setName}", which does not have it.`,
          use.file,
          near.length > 0 ? `Use an icon every brand's set has. The closest in "${setName}" ${near.length === 1 ? 'is' : 'are'} ${quoteList(near)}. Or pin the icon to a set that has it, written "set:name".` : `Use an icon every brand's set has, or add "${use.name}" to "${setName}".`,
        ),
      );
    }
  }
}

function checkPin(definition: Definition, card: string, file: string, pinned: string, setName: string, name: string, out: Problem[]): void {
  const set = ownValue(definition.iconSets, setName);
  if (set === undefined) {
    out.push(error('IR804', `"${card}" pins the icon "${name}" to the set "${setName}", which is not registered.`, file, `Pin to a registered set: ${quoteList(Object.keys(definition.iconSets))}. Or register "${setName}" first.`));
  } else if (findIcon(definition, setName, pinned) === undefined) {
    const near = closestNames(name, Object.keys(set.icons));
    out.push(
      error(
        'IR804',
        `"${card}" pins the icon "${name}" to the set "${setName}", which does not have it.`,
        file,
        near.length > 0 ? `Pin an icon the set has. The closest ${near.length === 1 ? 'is' : 'are'} ${quoteList(near)}.` : `Pin an icon the set has, or add "${name}" to "${setName}".`,
      ),
    );
  }
}
