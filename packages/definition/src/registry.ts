import { ownValue } from './own.ts';
import { childLists } from './types.ts';
import type { CompositionNode, Definition, LeftOut } from './types.ts';

/** The name a coded entry's element class is exported under: `close-button` is `IrCloseButton`. */
export function elementExport(name: string): string {
  return `Ir${name
    .split('-')
    .map(part => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join('')}`;
}

const slotsIn = new WeakMap<readonly string[], ReadonlySet<string>>();

/** Whether a card's list of slots holds a name. Asked for every placed block, so a list is read once. */
export function hasSlot(slots: readonly string[], name: string): boolean {
  // A card is plain JSON until the check has read it, so its slots may be no list at all.
  if (!Array.isArray(slots)) return (slots as unknown as string).includes(name);
  let known = slotsIn.get(slots);
  if (known === undefined) slotsIn.set(slots, (known = new Set(slots)));
  return known.has(name);
}

const partsIn = new WeakMap<readonly CompositionNode[], ReadonlyMap<string, CompositionNode>>();

/**
 * The parts a composition names with `handle`, by handle: the first placed block that carries each one (0053; IR143 refuses a
 * repeat). A use of the composition may set any setting of these parts as `<handle>.<setting>`. Every use asks, so a
 * composition is read once.
 */
export function handledParts(nodes: readonly CompositionNode[] | undefined): ReadonlyMap<string, CompositionNode> {
  const known = Array.isArray(nodes) ? partsIn.get(nodes) : undefined;
  if (known !== undefined) return known;
  const found = new Map<string, CompositionNode>();
  const visit = (list: readonly CompositionNode[]): void => {
    for (const node of list) {
      if (typeof node.handle === 'string' && typeof node.use === 'string' && !found.has(node.handle)) found.set(node.handle, node);
      for (const [, children] of childLists(node)) visit(children);
    }
  };
  visit(nodes ?? []);
  if (Array.isArray(nodes)) partsIn.set(nodes, found);
  return found;
}

/** Whether a composition ties a setting of one of its parts to a part's id (`"field": "@handle.choice"`), so a use may not set it (IR305). */
export function tiedToAnId(part: CompositionNode, setting: string): string | undefined {
  const given: unknown = ownValue(part.props, setting);
  if (typeof given !== 'object' || given === null || !('$bind' in given)) return undefined;
  const path = (given as { $bind: unknown }).$bind;
  return typeof path === 'string' && path.startsWith('handle.') ? path : undefined;
}

/** Every name a node in this list uses, at any depth. */
export function usedNames(nodes: readonly CompositionNode[] | undefined): string[] {
  const found = new Set<string>();
  const visit = (list: readonly CompositionNode[]): void => {
    for (const node of list) {
      if (typeof node.use === 'string') found.add(node.use);
      for (const [, children] of childLists(node)) visit(children);
    }
  };
  visit(nodes ?? []);
  return [...found];
}

/** Every target any coded entry has code for, in a steady order. */
export function knownTargets(definition: Definition): string[] {
  const targets = new Set<string>(definition.manifest.targets ?? []);
  for (const card of Object.values(definition.entries)) for (const target of Object.keys(card.targets ?? {})) targets.add(target);
  return [...targets].sort();
}

/**
 * Which targets can draw each entry.
 *
 * A coded entry can be drawn where its code exists. An entry described as data can be drawn
 * where everything it uses, and everything it is made from, can be drawn.
 */
export function drawableTargets(definition: Definition): Record<string, string[]> {
  const targets = knownTargets(definition);
  const done = new Map<string, readonly string[]>();
  const visit = (name: string, trail: readonly string[]): readonly string[] => {
    const known = done.get(name);
    if (known !== undefined) return known;
    const card = ownValue(definition.entries, name);
    if (card === undefined || trail.includes(name)) return [];
    const own = card.kind === 'coded' ? targets.filter(target => ownValue(ownValue(definition.sources, name), target) !== undefined) : targets;
    const parts = card.kind === 'coded' ? (card.madeFrom ?? []) : usedNames(card.composition);
    const result = parts.reduce<readonly string[]>((able, part) => {
      const partAble = visit(part, [...trail, name]);
      return able.filter(target => partAble.includes(target));
    }, own);
    done.set(name, result);
    return result;
  };
  return Object.fromEntries(Object.keys(definition.entries).map(name => [name, [...visit(name, [])]]));
}

/** Every other name people use, and the block it stands for. For a reader that asks about many: `aliasOwner` looks at every card. */
export function aliasOwners(definition: Definition): ReadonlyMap<string, string> {
  const locked = new Set(definition.locked);
  const owners = new Map<string, string>();
  const byLocked = new Map<string, string>();
  for (const card of Object.values(definition.entries)) {
    // A block the definition registers wins over a released block's other name, and then the first.
    const into = locked.has(card.name) ? byLocked : owners;
    for (const alias of Array.isArray(card.aliases) ? card.aliases : []) if (!into.has(alias)) into.set(alias, card.name);
  }
  return new Map([...byLocked, ...owners]);
}

/** Finds the real name for another name people use, such as `modal` for `dialog`. */
export function aliasOwner(definition: Definition, wanted: string): string | undefined {
  const owners = Object.values(definition.entries).filter(card => (card.aliases ?? []).includes(wanted));
  // A block the definition registers wins over a released block's other name.
  return (owners.find(card => !definition.locked.includes(card.name)) ?? owners[0])?.name;
}

/** Finds the left-out item a name or one of its other names points at. */
export function leftOutFor(definition: Definition, wanted: string): LeftOut | undefined {
  return definition.leftOut.find(item => item.name === wanted || (item.aliases ?? []).includes(wanted));
}
