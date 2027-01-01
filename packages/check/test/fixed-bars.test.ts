import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, CompositionNode, PageCard } from '@inregister/definition';
import { checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** The codes with these nodes put first on the page that has the sample's fixed bar, and a block to place them through. */
const placed = (nodes: readonly CompositionNode[], own?: readonly CompositionNode[]): string[] =>
  codes(
    checkWith(definition => {
      const page = entry(definition, 'atoms-screen-page') as Mutable<PageCard>;
      if (own !== undefined) {
        const card = { name: 'top-navigation', level: 'block', kind: 'composition', purpose: 'The bar across the top.', composition: own } as Mutable<BlockCard>;
        definition.entries[card.name] = card;
      }
      // The sample's own bar at the top gives way to the one under test.
      page.composition = [...(structuredClone(nodes) as Mutable<CompositionNode>[]), ...page.composition!.slice(1)];
    }),
  );

const bar = (props: Record<string, unknown> = { fixed: true }): CompositionNode => ({ use: 'bar', props }) as CompositionNode;
const stacked = (node: CompositionNode): CompositionNode => ({ use: 'stack', slots: { body: [node] } }) as CompositionNode;

describe('a bar fixed across a whole edge stands directly on the page (0199)', () => {
  test('on the page, also behind a condition, and at the top of a composition placed there', () => {
    expect(placed([bar()])).not.toContain('IR196');
    expect(placed([{ use: 'stack', when: false, otherwise: [bar()] } as unknown as CompositionNode])).not.toContain('IR196');
    expect(placed([{ use: 'top-navigation' } as CompositionNode], [bar()])).not.toContain('IR196');
  });

  test('not inside another block, also through a composition', () => {
    expect(placed([stacked(bar())])).toContain('IR196');
    expect(placed([{ use: 'top-navigation' } as CompositionNode], [stacked(bar())])).toContain('IR196');
    expect(placed([stacked({ use: 'top-navigation' } as CompositionNode)], [bar()])).toContain('IR196');
  });

  test('a corner bar, and one that is not fixed, may be anywhere', () => {
    expect(placed([stacked(bar({ fixed: true, hug: true }))])).not.toContain('IR196');
    expect(placed([stacked(bar({}))])).not.toContain('IR196');
  });
});
