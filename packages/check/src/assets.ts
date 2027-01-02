import { readFileSync } from 'node:fs';
import { BLOCK_ICONS, FONT_FAMILY, FONT_SUBSET, brandFont, brandIconSet, deviceFont, firstFamily, isFontStretch, isUnicodeRange, readFontMetrics, childLists, findIcon, iconUses, iconsMeant, ownValue, resolveToken, splitIconName } from '@inregister/definition';
import type { IconNode, BlockCard, CompositionNode, Definition, FontAsset, IconSet, PageCard } from '@inregister/definition';
import { error, quoteList, warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { canCompare, closestIn } from './lookup.ts';

/** The icons a refusal names: by what was meant first ("edit" is a pencil), then by spelling. */
const nearIcons = (definition: Definition, name: string, names: readonly string[]): string[] => {
  const spelled = closestIn(definition, name, names);
  // Past the check's limit on comparing names, no icon is looked for by meaning either.
  return canCompare(definition) ? [...new Set([...iconsMeant(name, names, 3), ...spelled])].slice(0, 4) : [];
};

/**
 * Assets: icon sets, and the icon names that pages ask for.
 *
 * IR801 an icon set uses a drawing element, attribute or value that is not allowed
 * IR802 a brand names an icon set that is not registered
 * IR803 a page or composite asks for an icon that a brand's icon set does not have
 * IR804 a pinned icon names a set that is not registered, or that does not have the icon
 * IR805 a brand's icon set lacks an icon the blocks draw for themselves
 * IR806 an icon setting is given a value whose name cannot be known: not typed in, nor from a fixed list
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
export const ICON_ATTRIBUTES: readonly string[] = ['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'points', 'width', 'height', 'transform', 'fill', 'opacity'];

/**
 * The faintest a part of a two-tone icon may be (0109). At least one part is drawn at full strength, in the colour of the words,
 * so the symbol keeps their contrast.
 */
const FAINTEST_PART = 0.2;
const STRENGTH = /^(0?\.\d+|1(\.0+)?)$/;

const VALUE = /^[0-9a-zA-Z.,\s\-+()]*$/;

export function checkAssets(definition: Definition): Problem[] {
  const out = problemList();
  // A set that is not the right shape cannot be read by the rules below, so it is left out of them, and only it: every
  // other set is still held to them, or one broken set would let a later set with a script in through the door.
  const readable: Record<string, IconSet> = {};
  for (const [key, set] of Object.entries(definition.iconSets)) if (checkSetHeader(definition, key, set, out)) readable[key] = set;
  const setNames = Object.keys(definition.iconSets);
  // Registered, and already refused by name: nothing below says it is missing or lacks an icon.
  const unreadable = new Set(setNames.filter(name => !Object.hasOwn(readable, name)));
  for (const set of Object.values(readable)) {
    checkSet(set, out);
    checkAliases(set, out);
  }
  definition = { ...definition, iconSets: readable };
  const brandSets = new Map<string, string>();
  for (const id of Object.keys(definition.brands)) {
    const name = brandIconSet(definition, id);
    if (unreadable.has(name)) continue;
    brandSets.set(id, name);
    checkBrand(definition, id, name, setNames.filter(one => !unreadable.has(one)), out);
  }
  checkUses(definition, brandSets, unreadable, out);
  checkPressed(definition, brandSets, out);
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
    if (name === 'opacity') {
      if (!STRENGTH.test(value) || Number(value) < FAINTEST_PART) return `gives "opacity" the value "${value}", which is not a number from ${FAINTEST_PART} to 1,`;
      continue;
    }
    if (name === 'fill' ? value !== 'currentColor' : !VALUE.test(value) || /url/i.test(value)) return `gives "${name}" the value "${value}"`;
  }
  return undefined;
}

/** Whether an icon has faint parts and none at full strength. Each part was read by `elementProblem` first. */
function allFaint(nodes: readonly unknown[]): boolean {
  const parts = (nodes as readonly IconNode[]).filter(([tag]) => tag !== 'g');
  return parts.some(([, attrs]) => 'opacity' in attrs) && !parts.some(([, attrs]) => Number(attrs['opacity'] ?? 1) === 1);
}

/** What keeps one icon from being read as drawing elements, or undefined when it can be. */
function iconShapeFault(nodes: unknown): string | undefined {
  if (!Array.isArray(nodes)) return 'is not a list of drawing elements';
  for (const node of nodes as readonly unknown[]) {
    if (!Array.isArray(node) || node.length !== 2 || typeof node[0] !== 'string' || !isRecord(node[1])) return 'has a drawing element that is not a tag and its attributes';
    const other = Object.entries(node[1]).find(([, value]) => typeof value !== 'string');
    if (other !== undefined) return `gives "${other[0]}" a value that is not text`;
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
      const fault = iconShapeFault(nodes);
      if (fault !== undefined) found.push(`has an icon "${name}" that ${fault}`);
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
    const icon = /^has an icon "(.*?)" that /.exec(shape[0]!)?.[1];
    out.push(error('IR809', `The icon set "${name}" ${shape[0]}.${more}`, icon === undefined ? file : `${file}: icons.${icon}`, 'An icon set has "kind": "icon-set", a "style" of "line" or "fill", a "viewBox" of four numbers, a "licence", "icons" as lists of [tag, attributes], and optional "aliases" and "flip".'));
  }
  return shape.length === 0;
}

function checkSet(set: IconSet, out: Problem[]): void {
  for (const [name, nodes] of Object.entries(set.icons)) {
    const list: readonly unknown[] = Array.isArray(nodes) ? nodes : [];
    const found = list.map(elementProblem).find(text => text !== undefined) ?? (Array.isArray(nodes) ? (allFaint(list) ? 'draws no part at full strength,' : undefined) : 'is not a list of drawing elements');
    if (found === undefined) continue;
    out.push(
      error(
        'IR801',
        `The icon "${name}" in the set "${set.name}" ${found}, which an icon may not do.`,
        `${fileOf(set)}: icons.${name}`,
        `Draw it with only ${quoteList(ICON_ELEMENTS)}, the attributes ${quoteList(ICON_ATTRIBUTES)}, and values of plain numbers and letters. "fill" may only be "currentColor", "opacity" a number from ${FAINTEST_PART} to 1 with at least one part at full strength. Remove scripts, event attributes and outside references.`,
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

function checkUses(definition: Definition, brandSets: ReadonlyMap<string, string>, unreadable: ReadonlySet<string>, out: Problem[]): void {
  for (const use of iconUses(definition)) {
    if (use.name === undefined) {
      out.push(
        error(
          'IR806',
          `"${use.card}" gives an icon a value whose name cannot be known before the page is drawn.`,
          use.file,
          'A free name from data cannot be promised in every brand, even when its type is "string:icon". Give the shape it is read from a fixed list of names, such as "home | search | user" on a field of the list\'s items, so every brand is held to each. Or pick the name by the data: the helper "match", a helper of your own whose "returns" lists the icons, or one node for each icon shown with "when". A setting of this card of type "string:icon" can be bound too.',
        ),
      );
      continue;
    }
    // The filled form of a mark or a knob symbol. A knob still says on by its place, so only a mark is told: nothing else
    // says it is on. A warning, since a card without it passed before.
    if (use.filledFor !== undefined) {
      const plain = use.name.slice(0, -'-filled'.length);
      if (use.filledFor !== 'markicon') continue;
      for (const [brand, setName] of brandSets) {
        if (findIcon(definition, setName, plain) === undefined || findIcon(definition, setName, use.name) !== undefined) continue;
        const from = splitIconName(use.name).set ?? setName;
        out.push(warning('IR834', `"${use.card}" draws "${plain}" for "markicon", but brand "${brand}" finds no "${use.name}" in the set "${from}", so nothing is drawn while it is chosen.`, use.file, `Add the filled form to "${from}", or pick a symbol that has one.`));
      }
      continue;
    }
    const split = splitIconName(use.name);
    if (split.set !== undefined) {
      if (!unreadable.has(split.set)) checkPin(definition, use.card, use.file, use.name, split.set, split.name, out);
      continue;
    }
    for (const [brand, setName] of brandSets) {
      const set = ownValue(definition.iconSets, setName);
      if (set === undefined || findIcon(definition, setName, use.name) !== undefined) continue;
      const near = nearIcons(definition, use.name, [...Object.keys(set.icons), ...Object.keys(set.aliases ?? {})]);
      // A filled form is asked for by `mark: filled` (0083): the same symbol filled, so another symbol is no answer.
      const plain = use.name.endsWith('-filled') ? use.name.slice(0, -'-filled'.length) : undefined;
      out.push(
        error(
          'IR803',
          `"${use.card}" asks for the icon "${use.name}", but brand "${brand}" uses the set "${setName}", which does not have it.`,
          use.file,
          plain !== undefined && findIcon(definition, setName, plain) !== undefined
            ? `Add "${use.name}" to "${setName}", the filled form of "${plain}", or take "mark" off and keep the tick.`
            : near.length > 0 ? `Use an icon every brand's set has. The closest in "${setName}" ${near.length === 1 ? 'is' : 'are'} ${quoteList(near)}. Or pin the icon to a set that has it, written "set:name".` : `Use an icon every brand's set has, or add "${use.name}" to "${setName}".`,
        ),
      );
    }
  }
}

/**
 * IR833: a toggle button marked `filled` shows pressed by the filled form of its symbol (0083), so the two must be drawn
 * differently in every brand's set. Where they are the same, only the colour would change.
 */
function checkPressed(definition: Definition, brandSets: ReadonlyMap<string, string>, out: Problem[]): void {
  const visit = (card: BlockCard | PageCard, nodes: readonly CompositionNode[], at: string): void => {
    nodes.forEach((node, index) => {
      const where = `${at}[${index}]`;
      const icon = node.props?.['icon'];
      if (node.use === 'toggle-button' && node.props?.['mark'] === 'filled' && typeof icon === 'string') {
        const same = [...brandSets].find(([, set]) => {
          const [one, two] = [findIcon(definition, set, icon), findIcon(definition, set, `${icon}-filled`)];
          return one !== undefined && two !== undefined && JSON.stringify(one.nodes) === JSON.stringify(two.nodes);
        });
        if (same !== undefined) {
          out.push(
            error(
              'IR833',
              `"${card.name}" marks a "toggle-button" with the filled "${icon}", but brand "${same[0]}" draws "${icon}-filled" the same as "${icon}", so pressed and not pressed would differ only by colour.`,
              `${where}.props.mark`,
              `Draw "${icon}-filled" as a filled shape in that set, or take "mark" off and keep the tick.`,
            ),
          );
        }
      }
      for (const [name, children] of childLists(node)) visit(card, children, `${where}.${name}`);
    });
  };
  for (const card of Object.values(definition.entries)) visit(card, card.composition ?? [], `${card.file}: composition`);
}

function checkPin(definition: Definition, card: string, file: string, pinned: string, setName: string, name: string, out: Problem[]): void {
  const set = ownValue(definition.iconSets, setName);
  if (set === undefined) {
    out.push(error('IR804', `"${card}" pins the icon "${name}" to the set "${setName}", which is not registered.`, file, `Pin to a registered set: ${quoteList(Object.keys(definition.iconSets))}. Or register "${setName}" first.`));
  } else if (findIcon(definition, setName, pinned) === undefined) {
    const near = nearIcons(definition, name, Object.keys(set.icons));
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

/**
 * Fonts.
 *
 * IR833 a toggle button's filled symbol is drawn the same as its outlined one, so only the colour would change (0083)
 * IR811 a font is not the shape a font has
 * IR812 a face of a font names a file that is not stored
 * IR813 a face of a font is a file that cannot be read as a font
 * IR814 two registered fonts have the same family
 * IR815 (warning) a brand draws text at a weight its font does not have
 * IR816 (warning) a brand's heading or body font is a system font, which looks different on each device. A font the site
 *       loads itself, registered with `"loaded": "site"`, is not a system font. A brand that asks for the device's own font
 *       by one of CSS's names for it (`system-ui`) has chosen that, so there is no warning (0071).
 */

const FONT_NAME = SET_NAME;

/** The CSS variable a site's own font loader sets, such as `--font-inter`. Never one of the product's own `--ir-` names. */
export const SITE_VARIABLE = /^--(?!ir-)[A-Za-z0-9_-]+$/;
const WEIGHT = /^\d+(\.\d+)?( \d+(\.\d+)?)?$/;

/** The bold weight the blocks use for strong text: `font-bold` in rich text. */
export const BOLD_WEIGHT = 700;

/** The weights the blocks use for medium text (`font-medium`) and semibold text (`font-semibold`), such as a label and a selected tab. */
export const MEDIUM_WEIGHT = 500;
export const SEMIBOLD_WEIGHT = 600;

/** The weight a brand setting means: a number, or `bold` (700) or `normal` (400) as the stylesheet reads them. NaN for anything else. */
export function settingWeight(value: string | undefined): number {
  const text = value?.trim();
  if (text === 'bold') return BOLD_WEIGHT;
  if (text === 'normal') return 400;
  return text !== undefined && /^\d+(\.\d+)?$/.test(text) ? Number(text) : Number.NaN;
}

/** The bounds a weight (one number, or "low high") covers, or undefined when it is not a weight. */
export function weightRange(weight: unknown): [number, number] | undefined {
  if (typeof weight !== 'string' || !WEIGHT.test(weight)) return undefined;
  const parts = weight.split(' ').map(Number);
  const low = parts[0] as number;
  const high = parts[1] ?? low;
  return low >= 1 && high <= 1000 && low <= high ? [low, high] : undefined;
}

function fontShapeProblems(font: unknown): string[] {
  if (!isRecord(font)) return ['is not an object'];
  const found: string[] = [];
  if (font['kind'] !== 'font') found.push('has a "kind" that is not "font"');
  if (typeof font['name'] !== 'string' || !FONT_NAME.test(font['name'])) found.push('has a "name" that is not lowercase letters, digits and hyphens');
  if (typeof font['family'] !== 'string' || font['family'].trim() === '') found.push('has no "family"');
  else if (!FONT_FAMILY.test(font['family'])) found.push('has a "family" with a character other than letters, digits, spaces and hyphens');
  else if (deviceFont(font['family']) !== undefined) found.push('has a "family" that is CSS\'s name for the device\'s own font, which a brand writes to ask for that font');
  if (font['fallback'] !== 'sans' && font['fallback'] !== 'serif' && font['fallback'] !== 'mono') found.push('has a "fallback" that is not "sans", "serif" or "mono"');
  if (font['display'] !== undefined && font['display'] !== 'swap' && font['display'] !== 'optional') found.push('has a "display" that is not "swap" or "optional"');
  if (typeof font['licence'] !== 'string' || font['licence'].trim() === '') found.push('has no "licence"');
  const site = font['loaded'] === 'site';
  if (font['loaded'] !== undefined && !site) found.push('has a "loaded" that is not "site"');
  if (font['variable'] !== undefined && (!site || typeof font['variable'] !== 'string' || !SITE_VARIABLE.test(font['variable']))) {
    found.push(site ? 'has a "variable" that is not a CSS variable name such as "--font-inter", or that starts with "--ir-"' : 'has a "variable", which only a font the site loads itself ("loaded": "site") may have');
  }
  const faces = font['faces'];
  if (site) {
    if (faces !== undefined && !(Array.isArray(faces) && faces.length === 0)) found.push('has "faces", but the site loads it itself, so the registry keeps no files for it');
  } else if (!Array.isArray(faces) || faces.length === 0) found.push('has no "faces"');
  else {
    faces.forEach((face: unknown, index) => {
      if (!isRecord(face)) return found.push(`has a face ${index + 1} that is not an object`);
      if (typeof face['file'] !== 'string' || !/^[0-9a-f]{64}$/.test(face['file'])) found.push(`has a face ${index + 1} whose "file" is not a sha256 hash`);
      if (weightRange(face['weight']) === undefined) found.push(`has a face ${index + 1} whose "weight" is not a number or a range such as "100 900", from 1 to 1000`);
      if (face['style'] !== 'normal' && face['style'] !== 'italic') found.push(`has a face ${index + 1} whose "style" is not "normal" or "italic"`);
      if (face['stretch'] !== undefined && !isFontStretch(face['stretch'])) found.push(`has a face ${index + 1} whose "stretch" is not a percentage such as "62%", a range such as "62% 125%", or a width keyword`);
      if (face['unicodeRange'] !== undefined && !isUnicodeRange(face['unicodeRange'])) found.push(`has a face ${index + 1} whose "unicodeRange" is not a list of "U+0000-00FF" ranges, each hex, a hex range, or hex with a trailing "?"`);
      if (face['subset'] !== undefined && (typeof face['subset'] !== 'string' || !FONT_SUBSET.test(face['subset']))) found.push(`has a face ${index + 1} whose "subset" is not lowercase letters, digits and hyphens`);
      return undefined;
    });
  }
  return found;
}

const readable = new Map<string, boolean>();

/**
 * True when the stored file is a WOFF2 font. A face that is meant to hold plain Latin letters must also give its
 * measurements: a Latin-extended file holds only accented letters, so it has none to give. Remembered by hash and path.
 */
function readsAsFont(hash: string, path: string, measured: boolean): boolean {
  const key = `${hash}\0${path}\0${measured}`;
  const known = readable.get(key);
  if (known !== undefined) return known;
  let ok: boolean;
  try {
    const bytes = new Uint8Array(readFileSync(path));
    ok = bytes.length > 4 && String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0) === 'wOF2' && (!measured || readFontMetrics(bytes) !== undefined);
  } catch {
    ok = false;
  }
  readable.set(key, ok);
  return ok;
}

/** The registered fonts that are the shape of a font, with the problems found on the way. */
export function checkFonts(definition: Definition): Problem[] {
  const out = problemList();
  const good: Record<string, FontAsset> = {};
  const families = new Map<string, string>();
  for (const [key, font] of Object.entries(definition.fonts)) {
    const file = isRecord(font) && typeof font['file'] === 'string' ? font['file'] : `fonts/${key}.json`;
    const shape = fontShapeProblems(font);
    if (shape.length > 0) {
      const more = shape.length > 1 ? ` It has ${shape.length - 1} more shape problem${shape.length > 2 ? 's' : ''}.` : '';
      out.push(error('IR811', `The font "${key}" ${shape[0]}.${more}`, file, 'A font has "kind": "font", a "name", a "family", a "fallback" of "sans", "serif" or "mono", a "licence", and "faces" that each give a "file" (its sha256), a "weight" and a "style". "display" may be "swap" or "optional". A face may also give a "stretch" such as "62% 125%", a "unicodeRange" such as "U+0000-00FF", and a "subset" such as "latin". The family may hold only letters, digits, spaces and hyphens. A font the site loads itself says "loaded": "site", has no faces, and may name the "variable" its loader sets, such as "--font-inter".'));
      continue;
    }
    good[key] = { ...font, faces: font.faces ?? [] };
    for (const [index, face] of (font.faces ?? []).entries()) {
      const stored = Object.hasOwn(definition.assetFiles, face.file) ? definition.assetFiles[face.file] : undefined;
      if (stored === undefined) {
        out.push(error('IR812', `The font "${key}" has a face (${face.weight} ${face.style}) whose file ${face.file.slice(0, 12)} is not stored.`, `${file}: faces.${index}.file`, 'Store the WOFF2 file first, then give its sha256 as the face "file". A definition keeps its font files in assets/files, each named by its sha256.'));
      } else if (!readsAsFont(face.file, stored.path, face.subset === undefined || face.subset === 'latin')) {
        out.push(error('IR813', `The font "${key}" has a face (${face.weight} ${face.style}) whose file ${face.file.slice(0, 12)} cannot be read as a font.`, `${file}: faces.${index}.file`, 'Use a WOFF2 font file with a standard name, metrics and character tables. A file that is not a font, or is damaged, cannot be matched to a fallback.'));
      }
    }
    const taken = families.get(font.family);
    if (taken !== undefined) {
      out.push(error('IR814', `The fonts "${taken}" and "${key}" both have the family "${font.family}". A brand picks a font by its family, so it could not tell them apart.`, file, `Give "${key}" its own family, or take one of the two fonts out. To add weights or styles, add faces to "${taken}".`));
    } else families.set(font.family, key);
  }
  checkBrandFonts({ ...definition, fonts: good }, out);
  return out;
}

/** Whether a font has a normal face that covers `weight`. */
function coversWeight(font: FontAsset, weight: number): boolean {
  return font.faces.some(face => {
    const range = weightRange(face.weight);
    return face.style === 'normal' && range !== undefined && weight >= range[0] && weight <= range[1];
  });
}

function checkBrandFonts(definition: Definition, out: Problem[]): void {
  for (const id of Object.keys(definition.brands)) {
    const file = `brands/${id}.css`;
    for (const role of ['heading', 'body'] as const) {
      const setting = `--font-${role}`;
      const stack = ownValue(ownValue(definition.brands, id) ?? {}, setting) ?? ownValue(definition.sharedTokens, setting);
      // The device's own font is a choice the brand made: no file, nothing to measure, no weight to miss (0071).
      if (stack === undefined || deviceFont(resolveToken(setting, ownValue(definition.brands, id) ?? {}, definition.sharedTokens) ?? stack) !== undefined) continue;
      const name = brandFont(definition, id, role);
      const family = firstFamily(stack);
      if (name === undefined) {
        out.push(warning('IR816', `Brand "${id}" draws its ${role} in "${family ?? stack}", which is not a registered font, so it looks different on each device.`, file, `Register "${family ?? 'the font'}" as a font with its WOFF2 files. If the site loads it itself, register it with "loaded": "site" and no faces. If the device\'s own interface font is what you want, put system-ui first. Or keep the system font and accept that it will differ between devices.`));
        continue;
      }
      const font = ownValue(definition.fonts, name);
      // A font the site loads itself has no faces here, so its weights cannot be known.
      if (font === undefined || font.loaded === 'site') continue;
      const own = (setting: string): string | undefined => ownValue(ownValue(definition.brands, id) ?? {}, setting) ?? ownValue(definition.sharedTokens, setting);
      // The body font is drawn at the weights the blocks name through utilities (`font-normal`, `font-medium`, `font-semibold`,
      // `font-bold`), and at `--button-weight`, since buttons are set in it.
      const wanted: [string, number][] =
        role === 'heading'
          ? [['--heading-weight', settingWeight(own('--heading-weight'))]]
          : [['normal text', 400], ['medium text', MEDIUM_WEIGHT], ['semibold text', SEMIBOLD_WEIGHT], ['bold text', BOLD_WEIGHT], ['--button-weight', settingWeight(own('--button-weight'))], ['--chosen-weight', settingWeight(own('--chosen-weight'))]];
      for (const [what, weight] of wanted) {
        if (!Number.isFinite(weight) || coversWeight(font, weight)) continue;
        const has = font.faces.filter(face => face.style === 'normal').map(face => face.weight);
        out.push(warning('IR815', `Brand "${id}" sets ${role} text at ${weight} (${what}), but the font "${name}" has no normal face at that weight. Its weights are ${quoteList([...new Set(has)])}.`, file, `Pick a weight "${name}" has${what.startsWith('--') ? ` for "${what}"` : ''}, add a face at ${weight} to "${name}", or pick another font. The browser must not invent a weight.`));
      }
    }
  }
}
