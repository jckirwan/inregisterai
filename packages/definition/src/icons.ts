import { ownValue } from './own.ts';
import { handledParts } from './registry.ts';
import { childLists, isBind } from './types.ts';
import type { BlockCard, CompositionNode, Definition, IconNode, IconSet, PageCard, Schema } from './types.ts';

/** The icons coded blocks draw for themselves, such as a close cross or an open arrow. Every brand's set must have them. */
export const BLOCK_ICONS = ['close', 'down', 'check', 'warning', 'person', 'next', 'back', 'info', 'add', 'menu', 'zoom-in', 'external-link'] as const;

/** An icon found in a set: the set, the set's own name for it, and how to draw it. */
export interface FoundIcon {
  readonly set: IconSet;
  readonly own: string;
  readonly nodes: readonly IconNode[];
}

/** Splits `"set:name"` into its set and name. A name with no set gives no set. */
export function splitIconName(name: string): { readonly set?: string; readonly name: string } {
  const at = name.indexOf(':');
  return at === -1 ? { name } : { set: name.slice(0, at), name: name.slice(at + 1) };
}

/** The shared name an icon goes by: an older name is turned into the base set's name for it. */
export function canonicalIcon(definition: Definition, name: string): string {
  return ownValue(ownValue(definition.iconSets, definition.baseIconSet)?.aliases, name) ?? name;
}

/**
 * Finds an icon in a set. A pinned name (`"material:close"`) looks only in the set it names.
 */
export function findIcon(definition: Definition, setName: string, name: string): FoundIcon | undefined {
  const split = splitIconName(name);
  const set = ownValue(definition.iconSets, split.set ?? setName);
  if (set === undefined) return undefined;
  // A pinned name is the set's own name first. A plain name is a shared name first, so an older name keeps its meaning
  // even where the base set has since added an icon of that name (Lucide's own "person" is reached as "lucide:person").
  const shared = canonicalIcon(definition, split.name);
  const alias = (name: string): string | undefined => ownValue(set.aliases, name);
  const order = split.set === undefined ? [alias(shared), shared, alias(split.name), split.name] : [split.name, alias(split.name), alias(shared), shared];
  for (const own of order) {
    if (own === undefined) continue;
    const nodes = ownValue(set.icons, own);
    if (nodes !== undefined) return { set, own, nodes };
  }
  return undefined;
}

/** The icon set a brand draws with: its `--icon-set` setting, or the base set. */
export function brandIconSet(definition: Definition, brand: string): string {
  const value = ownValue(ownValue(definition.brands, brand), '--icon-set');
  const name = typeof value === 'string' ? value.trim().replace(/^["']|["']$/g, '') : '';
  return name === '' ? definition.baseIconSet : name;
}

/**
 * The names a value given to an icon setting can be, read in the card that writes it. A name typed in is itself. A setting
 * of the card with a fixed list can be any of the list. A setting of the card that takes an icon is checked where the card
 * is used, with what is given there, so it adds nothing here. The `or` and `match` helpers can give what they name,
 * and a site's own helper (0084) any name of the fixed list it says it gives.
 * Undefined when the name cannot be known.
 */
function iconNames(card: BlockCard | PageCard, value: unknown, helpers: Definition['helpers']): readonly string[] | undefined {
  if (typeof value === 'string') return value === '' ? [] : [value];
  if (!isBind(value) || value.as !== undefined) return undefined;
  const either = (...values: readonly unknown[]): readonly string[] | undefined => {
    const names = values.map(one => iconNames(card, one, helpers));
    return names.every(one => one !== undefined) ? names.flat() : undefined;
  };
  if (value.via === 'match') return either(value.args?.['then'], value.args?.['else']);
  const gives = value.via === undefined ? undefined : ownValue(helpers, value.via);
  if (gives?.steps !== undefined) return gives.returns.enum?.every(one => typeof one === 'string') === true ? (gives.returns.enum as readonly string[]).filter(one => one !== '') : undefined;
  if (value.via !== undefined && value.via !== 'or') return undefined;
  const own = value.$bind.startsWith('props.') ? ownValue(card.props?.properties, value.$bind.slice('props.'.length)) : undefined;
  const given = own?.format === 'icon' ? [] : own?.enum?.every(one => typeof one === 'string') === true ? (own.enum as readonly string[]).filter(one => one !== '') : undefined;
  if (value.via === undefined) return given;
  const otherwise = either(value.args?.['else']);
  return given === undefined || otherwise === undefined ? undefined : [...given, ...otherwise];
}

/** The settings of a card that `are`, such as those with one format, read once for each card however often it is placed. */
export function settingsWith(are: (setting: Schema) => boolean): (card: Definition['entries'][string] | undefined) => readonly string[] {
  const known = new Map<object, readonly string[]>();
  return card => {
    if (card === undefined) return [];
    let names = known.get(card);
    if (names === undefined) known.set(card, (names = Object.entries(card.props?.properties ?? {}).flatMap(([name, setting]) => (are(setting) ? [name] : []))));
    return names;
  };
}

/**
 * Every icon given to a setting with the format `icon`, in every page and composite, with where it was found: on a block, or
 * on a part of a composition, such as `"trigger.icon"`. A value whose name cannot be known has no name.
 */
export function iconUses(definition: Definition): { readonly card: string; readonly file: string; readonly name: string | undefined; readonly value: unknown }[] {
  const found: { card: string; file: string; name: string | undefined; value: unknown }[] = [];
  const iconSettings = settingsWith(setting => setting.format === 'icon');
  for (const card of Object.values(definition.entries)) {
    const take = (use: string | undefined, settings: Readonly<Record<string, unknown>> | undefined): void => {
      // A toggle button marked by its filled symbol draws that symbol too (0083), so every brand's set must have it, and a
      // release must carry it. A name that cannot be known here has no filled form to look for.
      if (use === 'toggle-button' && settings?.['mark'] === 'filled' && settings['icon'] !== undefined) {
        const names = iconNames(card, settings['icon'], definition.helpers);
        for (const name of names === undefined || names.length === 0 ? [undefined] : names.map(one => `${one}-filled`)) found.push({ card: card.name, file: card.file, name, value: settings['icon'] });
      }
      const used = use === undefined ? undefined : ownValue(definition.entries, use);
      for (const prop of iconSettings(used)) {
        const value = ownValue(settings, prop);
        if (value === undefined) continue;
        const names = iconNames(card, value, definition.helpers);
        for (const name of names ?? [undefined]) found.push({ card: card.name, file: card.file, name, value });
      }
    };
    const visit = (nodes: readonly CompositionNode[]): void => {
      for (const node of nodes) {
        take(node.use, node.props);
        const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
        if (node.reach !== undefined && used?.composition !== undefined) {
          const parts = handledParts(used.composition);
          for (const [handle, settings] of Object.entries(node.reach)) take(parts.get(handle)?.use, settings);
        }
        for (const [, children] of childLists(node)) visit(children);
      }
    };
    visit(card.composition ?? []);
  }
  return found;
}

/** The icons the definition draws: the blocks' own, and every name typed into a page or composite. Shared names; pins kept as `set:name`. */
export function iconsUsed(definition: Definition): string[] {
  const names = new Set<string>(BLOCK_ICONS.map(name => canonicalIcon(definition, name)));
  for (const use of iconUses(definition)) {
    if (use.name === undefined) continue;
    const split = splitIconName(use.name);
    names.add(split.set === undefined ? canonicalIcon(definition, use.name) : use.name);
  }
  return [...names].sort();
}
