import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { SAMPLE, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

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
    expect(withProps('dialog', { width: 'full', height: undefined, round: undefined })).not.toContain('IR136');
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

describe('overlay looks as steps (#142, #143, #144, record 0047)', () => {
  test('the sample uses padding, corners, an edge, a scrolling body and a title tone on its dialog, and passes', () => {
    expect(withProps('dialog', {})).toEqual([]);
  });

  test('a dialog or a drawer at the full width with a corner step is refused (IR136)', () => {
    expect(withProps('dialog', { width: 'full', height: undefined, round: 'card' })).toContain('IR136');
    expect(withProps('drawer', { width: 'full', round: 'card' })).toContain('IR136');
    expect(withProps('drawer', { width: 'half', round: 'card' })).not.toContain('IR136');
  });

  test('padding is a step, or one per screen, never a length', () => {
    expect(withProps('dialog', { padding: '3 lg:6' })).toEqual([]);
    expect(withProps('drawer', { padding: '32px' })).toContain('IR125');
    expect(withProps('dialog', { padding: '3 lg:13' })).toContain('IR105');
  });

  test('an edge is one of the named edges, and what scrolls one of two', () => {
    expect(withProps('dialog', { edge: 'thick' })).not.toEqual([]);
    expect(withProps('dialog', { scrolling: 'page' })).not.toEqual([]);
  });

  test('a number tone or a number gap on tabs that show no numbers is refused (IR136)', () => {
    expect(withProps('tabs', { labels: 'plain' })).toContain('IR136');
    expect(withProps('tabs', { labels: 'numbered', numbertone: 'accent', numbergap: '1 sm:2' })).toEqual([]);
  });

  test('tab room is a step per screen, never a length', () => {
    expect(withProps('tabs', { tabpadding: '12px' })).toContain('IR125');
    expect(withProps('tabs', { gap: '0 md:2' })).toEqual([]);
  });

  test("a fill under a pointer that a toggle button's words or symbol would be lost in, on the page or a dark area, is refused (IR505)", () => {
    const found = checkWith(definition => void Object.assign(definition.brands['b'] ?? {}, { '--toggle-hover-tint': '8%' })).filter(problem => problem.code === 'IR505');
    expect(found.map(problem => problem.message.match(/"(--[\w-]+)".*? on "([^"]+)"/)?.slice(1).join(' on '))).toEqual(['--data-3 on a toggle button under a pointer on --color-surface', '--wash-solid-text on a toggle button under a pointer on --wash-solid']);
  });

  test("a toggle button's symbol may take a data colour: a symbol needs 3 to 1, not the 4.5 of words", () => {
    expect(withProps('toggle-button', { icon: 'star', mark: 'filled', wash: 'clear', pressedtone: 'data-3' })).not.toContain('IR513');
    expect(withProps('toggle-button', { icon: 'star', wash: 'clear', icontone: 'data-3' })).not.toContain('IR513');
  });

  test("a toggle button's symbol in a data colour under 3 to 1 is refused (IR513)", () => {
    const pale = checkWith(definition => {
      for (const brand of Object.values(definition.brands)) Object.assign(brand, { '--data-3': brand['--color-surface'] ?? '#FFFFFF' });
      const node = firstUse(entry(definition, 'atoms-page').composition, 'toggle-button');
      if (node !== undefined) node.props = { ...(node.props ?? {}), icon: 'star', mark: 'filled', wash: 'clear', pressedtone: 'data-3' };
    });
    expect(codes(pale)).toContain('IR513');
  });

  test('the line of a spinner may take a data colour: it is a shape, which needs 3 to 1', () => {
    expect(withProps('busy', { tone: 'data-3' })).not.toContain('IR513');
  });

  test('a data colour that is not readable as words is refused as a number tone or a title tone (IR513)', () => {
    expect(withProps('tabs', { numbertone: 'data-3' })).toContain('IR513');
    expect(withProps('drawer', { titletone: 'data-3' })).toContain('IR513');
  });

  test('a title icon is a name from the brand icon sets (IR803)', () => {
    expect(withProps('drawer', { titleicon: 'not-an-icon-anywhere' })).toContain('IR803');
  });
});

describe('an inverse panel keeps four brand colours of its own (0047)', () => {
  test('a brand that sets none of them gets the defaults, which draw what the panel drew before', () => {
    expect(SAMPLE.brands['b']?.['--inverse-panel']).toBe('var(--color-text)');
    expect(SAMPLE.brands['b']?.['--inverse-accent']).toBe('var(--inverse-text)');
    expect(SAMPLE.brands['a']?.['--inverse-accent']).toBe('#5EEAD4');
  });

  test('an inverse accent that is not readable on the panel is refused (IR505)', () => {
    const found = codes(checkWith(definition => void ((definition.brands['a'] as Record<string, string>)['--inverse-accent'] = '#1F2B4F')));
    expect(found).toContain('IR505');
  });

  test('its words are the brand\'s to choose, and every floor of the panel is measured against them (0146)', () => {
    const set = (settings: Record<string, string>): string[] => codes(checkWith(definition => void Object.assign(definition.brands['b'] as Record<string, string>, settings)));
    expect(SAMPLE.brands['b']?.['--inverse-text']).toBe('var(--color-surface)');
    // A light panel with dark words on a light page, whose surface colour is as light as the panel.
    const light = { '--inverse-panel': '#FFFFFF', '--inverse-accent': '#0047AB' };
    expect(set(light)).toContain('IR505');
    expect(set({ ...light, '--inverse-text': 'var(--color-text)' })).toEqual([]);
    expect(set({ '--inverse-text': '#333333' })).toContain('IR505');
  });

  test('a card on the panel whose words are not readable on it is refused (IR505)', () => {
    const found = codes(checkWith(definition => void ((definition.brands['a'] as Record<string, string>)['--inverse-raised'] = '#FFFFFF')));
    expect(found).toContain('IR505');
  });
});
