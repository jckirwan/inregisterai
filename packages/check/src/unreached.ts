import { childLists, isPage, ownValue } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { problemList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * IR361 (warning): `roving-focus` sits over controls it does not reach. The arrow keys move among the blocks placed straight
 * in the atom, and among those in an `option-group` there. A control inside a row or a card among them is not one of those:
 * each stays a Tab stop of its own, and the arrows pass it by.
 */

/** Atoms that only arrange what is in them, so what a person sees as one set can be split across them. */
const WRAPPERS: ReadonlySet<string> = new Set(['bar', 'card', 'columns', 'container', 'row', 'stack']);
/** The elements a person moves to and uses, as an atom's card names them in `control`. */
const CONTROLS: ReadonlySet<string> = new Set(['a', 'button', 'input', 'select', 'summary', 'textarea']);
/** Card looks that open over the page: what is in one is not part of the row that opens it. */
const OVER: ReadonlySet<unknown> = new Set(['menu', 'overlay', 'tip']);

export function checkUnreached(definition: Definition): Problem[] {
  const out = problemList();
  const cardOf = (node: CompositionNode): Card | undefined => (node.use === undefined ? undefined : ownValue(definition.entries, node.use));
  const childrenOf = (node: CompositionNode): readonly CompositionNode[] => childLists(node).flatMap(([, children]) => children);
  /** Whether a part only lays out what is in it, with nothing that moves a person through it or opens it over the page. */
  const arranges = (node: CompositionNode): boolean => WRAPPERS.has(node.use ?? '') && (node.behaviours ?? []).length === 0 && !OVER.has(node.props?.['emphasis']);
  const isControl = (card: Card | undefined): boolean => card?.kind === 'coded' && CONTROLS.has(card.control ?? '');
  const holds = (node: CompositionNode, seen: ReadonlySet<Card>): boolean => {
    const card = cardOf(node);
    if (isControl(card)) return true;
    if (card?.kind === 'composition' && !isPage(card)) return !seen.has(card) && (card.composition ?? []).some(one => missed(one, new Set([...seen, card])));
    return arranges(node) && childrenOf(node).some(one => holds(one, seen));
  };
  /** Whether an item of the set is, or holds, a control the arrow keys do not reach. */
  const missed = (item: CompositionNode, seen: ReadonlySet<Card>): boolean => {
    const card = cardOf(item);
    if (card?.kind === 'composition' && !isPage(card)) return !seen.has(card) && (card.composition ?? []).some(one => missed(one, new Set([...seen, card])));
    return arranges(item) && childrenOf(item).some(one => holds(one, seen));
  };
  for (const card of allCards(definition)) {
    const visit = (nodes: readonly CompositionNode[], where: string): void => {
      nodes.forEach((node, index) => {
        const here = `${where}[${index}]`;
        if ((node.behaviours ?? []).some(one => one.use === 'roving-focus') && childrenOf(node).some(one => missed(one, new Set()))) {
          out.push(warning('IR361', `"${card.name}" puts "roving-focus" on "${node.use ?? ''}", but a control inside a part of it is not reached: the arrow keys pass it by, and it stays a Tab stop of its own.`, here, 'Place the controls straight in the part that has "roving-focus", or group them with "option-group". A part that is a set of its own takes its own "roving-focus".'));
        }
        for (const [slot, children] of childLists(node)) visit(children, children === node.otherwise ? `${here}.otherwise` : `${here}.slots.${slot}`);
      });
    };
    visit(card.composition ?? [], `${card.file}: composition`);
  }
  return out;
}
