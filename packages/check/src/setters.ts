/**
 * What a card can change by itself. Shared by the rules that refuse a value nothing changes: a page's call (IR669) and a
 * setting a person changes by using the block (IR181).
 */
import { isBind, isPage, stepsOf, ownValue } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { addressFields } from '@inregister/definition/address';
import { namesOnPage } from './owners.ts';
import type { Card } from './walk.ts';
import { writtenPaths } from '../../web/src/contract/store.ts';

/** Every placed block written in a card, at any depth. */
function placed(value: unknown, found: CompositionNode[] = []): CompositionNode[] {
  if (Array.isArray(value)) for (const item of value) placed(item, found);
  else if (typeof value === 'object' && value !== null) {
    if (typeof (value as { use?: unknown }).use === 'string') found.push(value as CompositionNode);
    for (const item of Object.values(value)) placed(item, found);
  }
  return found;
}

/**
 * The paths a card can change, as a bind writes them. A page changes `state.<path>` with an action it runs, here or in a block
 * it holds, or with a link to `address.<name>`. A composition changes `local.<name>` with a `set` of its own.
 */
export function changedBy(definition: Definition, card: Card): ReadonlySet<string> {
  if (!isPage(card)) return new Set(placed(card.composition).flatMap(node => Object.values(node.on ?? {}).flatMap(stepsOf).flatMap(step => ('set' in step ? Object.keys(step.set) : []))));
  const written = JSON.stringify(card.composition ?? []);
  const actions = definition.contract.actions;
  const out = new Set(namesOnPage(definition, card).flatMap(name => (Object.hasOwn(actions, name) ? writtenPaths(actions[name] ?? {}).map(path => `state.${path}`) : [])));
  for (const slice of card.address ?? []) {
    for (const { field, name } of addressFields(ownValue(definition.contract.state, slice)?.address)) if (written.includes(`"$bind":"address.${name}"`)) out.add(`state.${slice}.${field}`);
  }
  return out;
}

/** The settings of each block that a person changes by using it, worked out once for a definition. */
const known = new WeakMap<Definition, Map<string, ReadonlySet<string>>>();

/**
 * The settings of a block that a person changes by using it: those its card marks `changing`, and those a composition hands
 * on to one. So a rule on the block that draws it also holds the page that gives the value, through any number of blocks.
 */
export function changingSettings(definition: Definition, card: Card): ReadonlySet<string> {
  const all = known.get(definition) ?? new Map<string, ReadonlySet<string>>();
  known.set(definition, all);
  const before = all.get(card.name);
  if (before !== undefined) return before;
  const out = new Set(Object.entries(card.props?.properties ?? {}).flatMap(([name, setting]) => (setting.format === 'changing' ? [name] : [])));
  // Kept before it is full, so a block that holds itself (IR178) ends here.
  all.set(card.name, out);
  for (const node of placed(card.composition)) {
    const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
    if (used === undefined) continue;
    for (const name of changingSettings(definition, used)) {
      const value = node.props?.[name];
      if (isBind(value) && value.$bind.startsWith('props.')) out.add(value.$bind.split('.')[1] ?? '');
    }
  }
  return out;
}
