import { childLists, isBind, isPage, isShaped, ownValue } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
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

/** Every setting path of each card that ends at a setting a rule reads, through the cards inside it. */
export function feedsFor(definition: Definition, consumes: Consumes): (card: Card) => readonly Feed[] {
  const known = new Map<Card, readonly Feed[]>();
  const feedsOf = (card: Card): readonly Feed[] => {
    const done = known.get(card);
    if (done !== undefined) return done;
    // A card inside itself is refused elsewhere (IR178). It feeds nothing while it is being read, so this ends.
    known.set(card, []);
    const found: Feed[] = [];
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
            if (consumes(used, name)) found.push({ path, block: used, name });
            else if (used.kind === 'composition' && !isPage(used)) {
              for (const feed of feedsOf(used)) if (feed.path[0] === name) found.push({ path: [...path, ...feed.path.slice(1)], block: feed.block, name: feed.name });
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
