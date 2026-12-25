import { childLists, isBind } from '@inregister/definition';
import type { CompositionNode, Definition, Floor } from '@inregister/definition';
import { allCards } from './walk.ts';

/**
 * A field drawn in a look of its own (its `look` setting) is held to the floors a field is held to. Filled takes the brand's
 * `--field-filled-surface`; outlined and underlined stand on the page. A brand is held only to the looks a page asks for.
 */
const FIELDS: readonly string[] = ['text-field', 'text-area', 'number-field', 'date-field', 'time-field', 'select'];

const SURFACES: Readonly<Record<string, string>> = { filled: '--field-filled-surface', outlined: '--color-surface', underlined: '--color-surface' };

export function fieldLookFloors(definition: Definition): readonly Floor[] {
  const asked = new Set<string>();
  const visit = (nodes: readonly CompositionNode[]): void => {
    for (const node of nodes) {
      const look: unknown = node.use !== undefined && FIELDS.includes(node.use) ? node.props?.['look'] : undefined;
      // A look taken from a value may be any of them.
      for (const one of isBind(look) ? Object.keys(SURFACES) : [look]) {
        const surface = typeof one === 'string' ? SURFACES[one] : undefined;
        if (surface !== undefined) asked.add(surface);
      }
      for (const [, children] of childLists(node)) visit(children);
    }
  };
  for (const card of allCards(definition)) visit(card.composition ?? []);
  const fields = definition.floors.filter(floor => floor.on === '--field-surface');
  return [...asked].flatMap(surface => fields.map(floor => ({ ...floor, on: surface })));
}
