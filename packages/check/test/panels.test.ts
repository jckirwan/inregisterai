import { describe, expect, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { SAMPLE, checkWith, codes, entry } from './helpers.ts';
import type { Mutable } from './helpers.ts';

/** The first node, anywhere in the atoms page, that uses `block`. */
function firstUse(nodes: readonly Mutable<CompositionNode>[] | undefined, block: string): Mutable<CompositionNode> | undefined {
  for (const node of nodes ?? []) {
    if (node.use === block) return node;
    for (const children of Object.values(node.slots ?? {})) {
      const found = firstUse(children as Mutable<CompositionNode>[], block);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/** Checks the sample with the atoms page's first use of `block` given `props` as well as its own. */
function withProps(block: string, props: Readonly<Record<string, unknown>>): string[] {
  return codes(
    checkWith(definition => {
      const node = firstUse(entry(definition, 'atoms-page').composition, block);
      if (node === undefined) throw new Error(`the atoms page has no ${block}`);
      node.props = { ...(node.props ?? {}), ...props };
    }),
  );
}

describe('two settings that fight on one use, a together rule on the dialog (IR136)', () => {
  test('the sample uses no two settings that fight', () => {
    expect(codes(checkWith(() => {})).filter(code => code === 'IR136')).toEqual([]);
  });

  test('a dialog at the full width with a height step is refused', () => {
    expect(withProps('dialog', { width: 'full', height: 'tall' })).toContain('IR136');
  });

  test('each of the two alone is fine, and so is a height with another width', () => {
    expect(withProps('dialog', { width: 'full', height: undefined })).not.toContain('IR136');
    expect(withProps('dialog', { height: 'tall' })).not.toContain('IR136');
    expect(withProps('dialog', { width: 'large', height: 'half' })).not.toContain('IR136');
  });

  test('a width bound to data could be anything, so it is not judged', () => {
    expect(withProps('dialog', { width: { $bind: 'content.title' }, height: 'tall' })).not.toContain('IR136');
  });

  test('a card whose together rule names a setting it does not have is refused', () => {
    const found = codes(
      checkWith(definition => {
        Object.assign(entry(definition, 'dialog'), { together: [{ if: { width: 'full' }, refuses: 'depth', why: 'Made up.' }] });
      }),
    );
    expect(found).toContain('IR136');
  });
});

describe('a surface, a blur and a height for one use are steps (0024)', () => {
  test('the new scales are in the sample, each with the steps it names', () => {
    expect(SAMPLE.scales['surface']?.steps).toEqual(['page', 'raised', 'overlay', 'inverse']);
    expect(SAMPLE.scales['blur']?.steps).toEqual(['none', 'soft', 'strong']);
    expect(SAMPLE.scales['panelheight']?.steps).toEqual(['fit', 'half', 'tall', 'full']);
  });

  test('a step of the surface scale is taken, and a typed-in colour or an unknown step is refused', () => {
    expect(withProps('drawer', { surface: 'inverse' })).toEqual([]);
    expect(withProps('drawer', { surface: '#ffffff' })).toContain('IR125');
    expect(withProps('drawer', { surface: 'light' })).toContain('IR105');
  });

  test('a backing on a picture names a surface, never a colour', () => {
    expect(withProps('image', { backing: 'inverse', padding: 3 })).toEqual([]);
    expect(withProps('image', { backing: 'rgb(255 255 255)' })).toContain('IR125');
  });

  test('a blur is a step of the blur scale, never a length', () => {
    expect(withProps('dialog', { backdropblur: 'soft' })).toEqual([]);
    expect(withProps('dialog', { backdropblur: '8px' })).toContain('IR125');
  });

  test('a brand that leaves out a blur step is refused, as for every scale', () => {
    const found = codes(
      checkWith(definition => {
        const shared = definition.sharedTokens as Record<string, string>;
        delete shared['--blur-soft'];
      }),
    );
    expect(found).toContain('IR501');
  });

  test('a surface step whose words are not held readable by a floor is refused', () => {
    const found = codes(
      checkWith(definition => {
        const scale = definition.scales['surface'];
        if (scale === undefined) throw new Error('no surface scale');
        scale.steps = [...scale.steps, 'tip'];
        scale.floors = [{ text: '--color-text', on: '{setting}', min: 4.5 }];
      }),
    );
    expect(found).toContain('IR511');
  });
});
