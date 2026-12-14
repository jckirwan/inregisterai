import { childLists, isBind } from './types.ts';
import type { CompositionNode, Definition, IconNode, IconSet } from './types.ts';

/** The icons coded blocks draw for themselves, such as a close cross or an open arrow. Every brand's set must have them. */
export const BLOCK_ICONS = ['close', 'down', 'check', 'warning', 'person', 'next', 'back', 'info', 'add', 'menu', 'zoom-in', 'external-link'] as const;

/**
 * A value a record holds as its own, never one every object inherits. Icon and set names come from pages, so a name such
 * as "constructor" or "__proto__" must find nothing, not a built-in function.
 */
export function ownValue<T>(record: Readonly<Record<string, T>> | undefined, key: string): T | undefined {
  return record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined;
}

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

/** Every icon typed into a setting with the format `icon`, in every page and composite, with where it was found. */
export function iconUses(definition: Definition): { readonly card: string; readonly file: string; readonly name: string | undefined; readonly value: unknown }[] {
  const found: { card: string; file: string; name: string | undefined; value: unknown }[] = [];
  for (const card of Object.values(definition.entries)) {
    const visit = (nodes: readonly CompositionNode[]): void => {
      for (const node of nodes) {
        const used = node.use === undefined ? undefined : definition.entries[node.use];
        for (const [prop, schema] of Object.entries(used?.props?.properties ?? {})) {
          if (schema.format !== 'icon' || node.props?.[prop] === undefined) continue;
          const value = node.props[prop];
          // A composition that hands one of its own icon settings on, such as a drawer's titleicon to its heading, is checked
          // where it is placed, with the name typed in there.
          const own = isBind(value) && value.$bind.startsWith('props.') ? card.props?.properties?.[value.$bind.slice('props.'.length)] : undefined;
          if (own?.format === 'icon') continue;
          found.push({ card: card.name, file: card.file, name: typeof value === 'string' && !isBind(value) ? value : undefined, value });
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
