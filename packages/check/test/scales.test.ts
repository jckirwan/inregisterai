import { describe, expect, test } from 'bun:test';
import type { CompositionNode, Definition, Schema } from '@inregister/definition';
import { applyOverlay, check } from '../src/index.ts';
import { isTypedInLook } from '../src/scales.ts';
import { SAMPLE, checkPage, checkWith, codes } from './helpers.ts';
import type { Mutable } from './helpers.ts';

/** Gives the stack card's gap setting a different shape and leaves its other settings alone. */
function reshapeGap(d: Mutable<Definition>, shape: Mutable<Schema>): void {
  const card = d.entries['stack'] as Mutable<NonNullable<Definition['entries'][string]>>;
  card.props = { ...card.props, properties: { ...card.props?.properties, gap: shape } } as Mutable<Schema>;
}

const stackWith = (gap: unknown): CompositionNode => ({ use: 'stack', props: { gap }, slots: { items: [{ use: 'divider' }] } }) as CompositionNode;

describe('scales', () => {
  test('the sample has a space scale of nine steps that every brand sets', () => {
    expect(SAMPLE.scales['space']?.steps).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    for (const id of Object.keys(SAMPLE.brands)) for (let step = 0; step <= 8; step += 1) expect(SAMPLE.brands[id]?.[`--space-${step}`] ?? SAMPLE.sharedTokens[`--space-${step}`]).toBeDefined();
  });

  test('a card that names scale:space gets its steps as a list', () => {
    expect(SAMPLE.entries['stack']?.props?.properties?.['gap']).toEqual({ scale: 'space', enum: [0, 1, 2, 3, 4, 5, 6, 7, 8] });
  });

  test('a step is accepted', () => {
    expect(codes(checkPage([stackWith(4)]))).toEqual([]);
  });

  test('IR125: a typed-in value is refused, with the steps in the fix', () => {
    for (const value of ['20px', '1.5rem', '50%', '#fff', 'var(--space-2)', 'calc(1px + 2px)']) {
      const problems = checkPage([stackWith(value)]);
      expect(codes(problems)).toEqual(['IR125']);
      expect(problems[0]?.fix).toContain('0, 1, 2, 3, 4, 5, 6, 7, 8');
    }
  });

  test('a word that is not a step still fails as a plain wrong value', () => {
    expect(codes(checkPage([stackWith('loose')]))).toEqual(['IR105']);
  });

  test('IR131: an old name warns and still means its step', () => {
    const problems = checkPage([stackWith('large')]);
    expect(codes(problems)).toEqual(['IR131']);
    expect(problems[0]?.severity).toBe('warning');
    expect(problems[0]?.message).toContain('step 5');
  });

  test('isTypedInLook tells steps from typed-in values', () => {
    expect(isTypedInLook('4')).toBe(false);
    expect(isTypedInLook('lede')).toBe(false);
    expect(isTypedInLook('data-3')).toBe(false);
    expect(isTypedInLook('12px')).toBe(true);
    expect(isTypedInLook('#7a7a7a')).toBe(true);
    expect(isTypedInLook('red; color: blue')).toBe(true);
  });

  test('IR126: a card that names a scale that is not there', () => {
    const problems = checkWith(d => {
      reshapeGap(d, { scale: 'nope' });
    });
    expect(codes(problems)).toEqual(['IR126']);
  });

  test('IR126: a look setting with a list of its own', () => {
    const problems = checkWith(d => {
      reshapeGap(d, { enum: ['tight', 'loose'] });
    });
    // The pages that give this stack a step no longer fit the list, which is also said.
    expect(codes(problems)).toContain('IR126');
  });

  test('IR126: a tap setting for a control a block draws itself takes the tap scale, not a list of sizes (#163)', () => {
    for (const name of ['closetap', 'toggletap', 'movetap', 'buttontap']) {
      const problems = checkWith(d => {
        const card = d.entries['stack'] as Mutable<NonNullable<Definition['entries'][string]>>;
        card.props = { type: 'object', properties: { ...card.props?.properties, [name]: { enum: ['small', 'big'] } }, required: [] };
      });
      expect(codes(problems)).toEqual(['IR126']);
      expect(problems[0]?.fix).toContain('scale:tap');
    }
  });

  describe('IR142: a setting a block hands to a control it draws itself (#163)', () => {
    type Entry = Mutable<NonNullable<Definition['entries'][string]>>;
    const withPasses = (passes: unknown, props?: Record<string, Schema>): ReturnType<typeof checkWith> =>
      checkWith(d => {
        // No product card hands a setting on any more: every block that drew a control of its own is a composition (0053).
        // The rule still guards a company's own coded block, so the test gives a coded card a control and a setting for it.
        const card = d.entries['combobox'] as Entry;
        card.madeFrom = [...(card.madeFrom ?? []), 'icon-button'];
        const movetap = (d.entries['sortable-list']?.props?.properties as Record<string, Schema>)['movetap'] as Schema;
        card.props = { ...card.props, properties: { ...card.props?.properties, movetap } } as unknown as Mutable<Schema>;
        if (props !== undefined) card.props = { ...card.props, properties: { ...card.props?.properties, ...props } } as Mutable<Schema>;
        // The file is plain JSON, so a card may hold a `passes` of any shape. The check says when it is wrong.
        Reflect.set(card, 'passes', passes);
        // The combobox's code draws no icon-button, so IR711 says so; that is not the rule under test.
      }).filter(problem => problem.code !== 'IR711');

    // The dialog, the drawer and the sortable list that used it are compositions now (0056, #174): they bind the setting in their own composition.
    test('no product card passes a setting; a coded card that passes a tap step to a control it draws holds', () => {
      expect(Object.values(SAMPLE.entries).filter(card => card?.passes !== undefined).map(card => card?.name)).toEqual([]);
      expect(codes(withPasses({ movetap: 'icon-button.tap' }))).toEqual([]);
    });

    test('a setting the card does not have', () => {
      expect(codes(withPasses({ opentap: 'icon-button.tap' }))).toEqual(['IR142']);
    });

    test('a block the card is not made from', () => {
      expect(codes(withPasses({ movetap: 'close-button.tap' }))).toEqual(['IR142']);
    });

    test('a setting the block does not take, or not written as block.setting', () => {
      expect(codes(withPasses({ movetap: 'icon-button.label' }))).toEqual(['IR142']);
      expect(codes(withPasses({ movetap: 'icon-button' }))).toEqual(['IR142']);
      expect(codes(withPasses(['movetap']))).toEqual(['IR142']);
    });

    test('a setting of another scale, so a step would not be a step of the control', () => {
      const problems = withPasses({ round: 'icon-button.tap' }, { round: (SAMPLE.entries['dialog']?.props?.properties as Record<string, Schema>)['round'] as Schema });
      expect(codes(problems)).toEqual(['IR142']);
      expect(problems[0]?.fix).toContain('scale:tap');
    });
  });

  test('IR127: style, class, css and margin are refused as settings', () => {
    for (const name of ['style', 'class', 'css', 'margin']) {
      const problems = checkWith(d => {
        const card = d.entries['stack'] as Mutable<NonNullable<Definition['entries'][string]>>;
        card.props = { type: 'object', properties: { ...card.props?.properties, [name]: { type: 'string' } }, required: [] };
      });
      expect(codes(problems)).toEqual(['IR127']);
    }
  });

  test('IR501: a step a customer adds needs a value in every brand', () => {
    const problems = checkWith(d => {
      (d.scales['space'] as Mutable<NonNullable<Definition['scales'][string]>>).steps = [...(d.scales['space']?.steps ?? []), 9];
    });
    expect(codes(problems)).toEqual(['IR501', 'IR501', 'IR501']);
    expect(problems[0]?.message).toContain('--space-9');
  });

  test('a step a customer adds, set in every brand, is accepted and may be used', () => {
    const problems = checkWith(d => {
      (d.scales['space'] as Mutable<NonNullable<Definition['scales'][string]>>).steps = [...(d.scales['space']?.steps ?? []), 9];
      for (const id of Object.keys(d.brands)) (d.brands[id] as Record<string, string>)['--space-9'] = '120px';
      reshapeGap(d, { scale: 'space', enum: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] });
    });
    expect(codes(problems)).toEqual([]);
  });

  describe('a site step in the middle of a growing scale', () => {
    const withStep = (values: Readonly<Record<string, string>>, after: Readonly<Record<string, string>> = { 'body-plus': 'body' }): Definition =>
      applyOverlay(SAMPLE, { scales: { size: { purpose: '', reads: '', steps: ['body-plus'], after } }, brands: Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { '--text-body-plus': value }])) }, 'test.json');

    test('a 17px step between body and lede is accepted, placed after body, and a page may use it', () => {
      const definition = withStep({ a: '17px', b: '17px', c: '17px' });
      expect(definition.scales['size']?.steps).toEqual(['small', 'body', 'body-plus', 'lede', 'title', 'heading', 'display', 'figure']);
      expect(definition.entries['text']?.props?.properties?.['size']?.enum).toContain('body-plus');
      expect(codes(check(definition))).toEqual([]);
    });

    test('IR510: it is held to the step before it', () => {
      const problems = check(withStep({ a: '14px', b: '17px', c: '17px' }));
      expect(codes(problems)).toEqual(['IR510']);
      expect(problems[0]?.message).toContain('step body-plus of the scale "size" (14px) is smaller than step body');
    });

    test('IR510: and to the step after it', () => {
      const problems = check(withStep({ a: '17px', b: '17px', c: '40px' }));
      expect(codes(problems)).toEqual(['IR510']);
      expect(problems[0]?.message).toContain('In brand "c", step lede');
    });

    test('IR100: a place after a step the scale does not have', () => {
      const problems = check(withStep({ a: '99px', b: '99px', c: '99px' }, { 'body-plus': 'bodyy' }));
      expect(codes(problems)).toEqual(['IR100']);
      expect(problems[0]?.message).toContain('"bodyy", which is not a step of the scale');
    });
  });

  test('IR510: a step smaller than the one before it in a brand', () => {
    const problems = checkWith(d => {
      (d.brands['c'] as Record<string, string>)['--space-4'] = '6px';
    });
    expect(codes(problems)).toEqual(['IR510']);
    expect(problems[0]?.where).toContain('--space-4');
  });

  test('a step the check cannot measure is skipped', () => {
    const problems = checkWith(d => {
      (d.brands['c'] as Record<string, string>)['--space-4'] = 'clamp(1rem, 2vw, 2rem)';
    });
    expect(codes(problems)).toEqual([]);
  });
});

describe('text scales', () => {
  test('the sample has a leading and a tracking scale that every brand sets', () => {
    expect(SAMPLE.scales['leading']?.steps).toEqual(['tight', 'snug', 'normal', 'loose']);
    expect(SAMPLE.scales['tracking']?.steps).toEqual(['tight', 'normal', 'wide', 'wider']);
    for (const id of Object.keys(SAMPLE.brands)) {
      for (const step of ['tight', 'snug', 'normal', 'loose']) expect(SAMPLE.brands[id]?.[`--leading-${step}`]).toBeDefined();
      for (const step of ['tight', 'normal', 'wide', 'wider']) expect(SAMPLE.brands[id]?.[`--tracking-${step}`]).toBeDefined();
    }
  });

  test('IR516: a line height in pixels does not follow the size of the words', () => {
    const problems = checkWith(d => {
      (d.brands['a'] as Record<string, string>)['--leading-normal'] = '24px';
    });
    expect(codes(problems)).toEqual(['IR516']);
    expect(problems[0]?.where).toContain('--leading-normal');
  });

  test('IR516: a letter spacing in pixels does not follow the size of the words', () => {
    const problems = checkWith(d => {
      (d.brands['b'] as Record<string, string>)['--tracking-wide'] = '1px';
    });
    expect(codes(problems)).toEqual(['IR516']);
    expect(problems[0]?.fix).toContain('em');
  });

  test('a letter spacing of 0 is allowed', () => {
    const problems = checkWith(d => {
      (d.brands['b'] as Record<string, string>)['--tracking-normal'] = '0';
    });
    expect(codes(problems)).toEqual([]);
  });

  test('IR510: a looser step that is tighter than the one before', () => {
    const problems = checkWith(d => {
      (d.brands['c'] as Record<string, string>)['--leading-loose'] = '1';
    });
    expect(codes(problems)).toEqual(['IR510']);
  });
});
