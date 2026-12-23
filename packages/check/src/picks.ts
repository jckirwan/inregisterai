import { childLists, isBind, ownValue } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, bindShape, walkCard } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * Outlets that pick the page's blocks for one item of a list (0057): `{ "outlet": "panels", "pick": "@tab.key" }` inside an
 * `each`, and the page's `"key": "<item key>"` on each block it places in that slot.
 *
 * IR351 an outlet's `pick` is not a bind, or reads no item of an `each` around it, so it would pick the same blocks every time
 * IR352 a block placed straight in a slot a composition picks from has no `key`, or a key that is not plain words, so it is never drawn
 */
export function checkPicks(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => {
      const { node, where, scope, parent } = visit;
      if (node.outlet !== undefined && node.pick !== undefined) {
        const loops = Object.keys(scope.loops);
        const root = isBind(node.pick) ? (node.pick.$bind.split('.')[0] ?? '') : '';
        if (!isBind(node.pick) || !loops.includes(root)) {
          out.push(error('IR351', `The outlet "${node.outlet}" in "${card.name}" picks by ${isBind(node.pick) ? `"${node.pick.$bind}"` : 'a fixed value'}, which is not an item of a list around it.`, `${where}.pick`, `Put the outlet inside an "each" and pick by the item's key, such as { "outlet": "${node.outlet}", "pick": "@${loops[0] ?? 'item'}.key" }.`));
        } else bindShape(scope, node.pick, `${where}.pick`, out);
      }
      if (parent === undefined || parent.node.use === undefined) return;
      const used = ownValue(definition.entries, parent.node.use);
      if (used === undefined || !picksFrom(used, parent.slot)) return;
      if (typeof node.key === 'string' && node.key !== '' && node.each === undefined) return;
      out.push(
        error(
          'IR352',
          `A block in the "${parent.slot}" slot of "${parent.node.use}" in "${card.name}" has no item key, so "${parent.node.use}" never draws it.`,
          where,
          `"${parent.node.use}" puts each block of "${parent.slot}" with the item of the same key. Add "key" with that item's key as plain words, such as "key": "billing", and no "each".`,
        ),
      );
    });
  }
  return out;
}

/** Whether a card's composition has an outlet for this slot that picks by an item's key. */
export function picksFrom(card: Card, slot: string): boolean {
  const walk = (nodes: readonly CompositionNode[]): boolean => nodes.some(node => (node.outlet === slot && node.pick !== undefined) || childLists(node).some(([, children]) => walk(children)));
  return walk(card.composition ?? []);
}
