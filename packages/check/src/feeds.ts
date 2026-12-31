import { childLists, isBind, isPage, isShaped, ownValue } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { error } from './problem.ts';
import type { Problem } from './problem.ts';
import type { Card } from './walk.ts';

/**
 * Where a setting of a card goes. A card may take a value only to hand it to a block inside it, so what a use gives the
 * card is what that block gets. A rule about the block's setting is then held at the use, where the value is written.
 */
export interface Feed {
  /** The card's setting, then the fields inside it, with `[]` for every item of a list. */
  readonly path: readonly string[];
  /** The block the value ends at, and the setting of it. */
  readonly block: Card;
  readonly name: string;
}

/** Whether a rule reads what a block is given as this setting. */
export type Consumes = (block: Card, name: string) => boolean;

/** The most hand-ons followed for one card, and the most fields deep one of them goes. More is said (IR359), never dropped in silence. */
export const MOST_FEEDS = 200;
export const MOST_FIELDS = 32;

/**
 * Every setting path of each card that ends at a setting a rule reads, through the cards inside it. A card past the most is
 * said in `out`.
 */
export function feedsFor(definition: Definition, consumes: Consumes, out: Problem[]): (card: Card) => readonly Feed[] {
  const known = new Map<Card, readonly Feed[]>();
  const feedsOf = (card: Card): readonly Feed[] => {
    const done = known.get(card);
    if (done !== undefined) return done;
    // A card inside itself is refused elsewhere (IR178). It feeds nothing while it is being read, so this ends.
    known.set(card, []);
    const found: Feed[] = [];
    // Two cards that hand on the same way are one hand-on, so cards placed many times over add nothing.
    const kept = new Set<string>();
    let full = false;
    const add = (feed: Feed): void => {
      if (full) return;
      const key = JSON.stringify([feed.path, feed.block.name, feed.name]);
      if (kept.has(key)) return;
      if (found.length >= MOST_FEEDS || feed.path.length > MOST_FIELDS) {
        full = true;
        out.push(error('IR359', `"${card.name}" hands settings on to the blocks inside it in more ways than the check follows: more than ${MOST_FEEDS}, or a path more than ${MOST_FIELDS} fields deep.`, card.file, 'Split the block into smaller ones, or hand a whole group on as one setting instead of field by field.'));
        return;
      }
      kept.add(key);
      found.push(feed);
    };
    const visit = (nodes: readonly CompositionNode[], loops: Readonly<Record<string, readonly string[] | undefined>>): void => {
      for (const node of nodes) {
        const from = (path: string): readonly string[] | undefined => {
          const [head = '', ...rest] = path.split('.');
          if (Object.hasOwn(loops, head)) {
            const base = loops[head];
            return base === undefined ? undefined : [...base, ...rest];
          }
          return head === 'props' && rest.length > 0 ? rest : undefined;
        };
        let inner = loops;
        if (typeof node.as === 'string' && isBind(node.each)) {
          const list = isShaped(node.each) ? undefined : from(node.each.$bind);
          inner = { ...loops, [node.as]: list === undefined ? undefined : [...list, '[]'] };
        }
        const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
        if (used !== undefined) {
          for (const [name, value] of Object.entries(node.props ?? {})) {
            if (!isBind(value) || isShaped(value)) continue;
            // The node's own loop variable is read by its settings.
            const [head = '', ...rest] = value.$bind.split('.');
            const base = node.as === head ? inner[head] : undefined;
            const path = node.as === head ? (base === undefined ? undefined : [...base, ...rest]) : from(value.$bind);
            if (path === undefined) continue;
            if (consumes(used, name)) add({ path, block: used, name });
            else if (used.kind === 'composition' && !isPage(used)) {
              for (const feed of feedsOf(used)) if (feed.path[0] === name) add({ path: [...path, ...feed.path.slice(1)], block: feed.block, name: feed.name });
            }
          }
        }
        for (const [, children] of childLists(node)) visit(children, inner);
      }
    };
    visit(card.composition ?? [], {});
    known.set(card, found);
    return found;
  };
  return feedsOf;
}
