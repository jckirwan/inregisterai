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
 */

/** The only drawing elements an icon may use. */
export const ICON_ELEMENTS: readonly string[] = ['path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'g'];

/** The only attributes an icon may use. `fill` is allowed too, but only as `currentColor`. */
export const ICON_ATTRIBUTES: readonly string[] = ['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'points', 'width', 'height', 'transform', 'fill'];

const VALUE = /^[0-9a-zA-Z.,\s\-+()]*$/;

export function checkAssets(definition: Definition): Problem[] {
  const out: Problem[] = [];
  const setNames = Object.keys(definition.iconSets);
  for (const set of Object.values(definition.iconSets)) {
    checkSet(set, out);
    checkAliases(set, out);
  }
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
    if (target in set.icons) continue;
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
