import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition, Schema } from '@inregister/definition';
import { applyOverlay, check } from '../src/index.ts';
import { isTypedInLook } from '../src/scales.ts';
import { SAMPLE, addPage, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Gives the stack card's gap setting a different shape and leaves its other settings alone. */
function reshapeGap(d: Mutable<Definition>, shape: Mutable<Schema>): void {
  const card = d.entries['stack'] as Mutable<NonNullable<Definition['entries'][string]>>;
  card.props = { ...card.props, properties: { ...card.props?.properties, gap: shape } } as Mutable<Schema>;
}

const stackWith = (gap: unknown): CompositionNode => ({ use: 'stack', props: { gap }, slots: { items: [{ use: 'divider' }] } }) as CompositionNode;

describe('scales', () => {
  test('the sample has a space scale of nine numbered steps and three between that every brand sets', () => {
    expect(SAMPLE.scales['space']?.steps).toEqual([0, 1, '1-5', 2, '2-5', 3, '3-5', 4, '4-5', 5, 6, 7, 8]);
    for (const id of Object.keys(SAMPLE.brands)) for (let step = 0; step <= 8; step += 1) expect(SAMPLE.brands[id]?.[`--space-${step}`] ?? SAMPLE.sharedTokens[`--space-${step}`]).toBeDefined();
  });

  test('a card that names scale:space gets its steps as a list', () => {
    expect(SAMPLE.entries['stack']?.props?.properties?.['gap']).toEqual({ scale: 'space', enum: [0, 1, '1-5', 2, '2-5', 3, '3-5', 4, '4-5', 5, 6, 7, 8], responsive: true });
  });

  test('a step is accepted', () => {
    expect(codes(checkPage([stackWith(4)]))).toEqual([]);
  });

  test('a step in quotes inside a match is that step, and a word that is no step is refused', () => {
    const gapOf = (then: string): CompositionNode => stackWith({ $bind: 'route.params.at', via: 'match', args: { to: 'a', then, else: 2 } });
    expect(codes(checkPage([gapOf('4')])).filter(code => code === 'IR105' || code === 'IR125')).toEqual([]);
    expect(codes(checkPage([gapOf('wide')]))).toContain('IR105');
  });

  test('IR125: a typed-in value is refused, with the steps in the fix', () => {
    for (const value of ['20px', '1.5rem', '50%', '#fff', 'var(--space-2)', 'calc(1px + 2px)']) {
      const problems = checkPage([stackWith(value)]);
      expect(codes(problems)).toEqual(['IR125']);
      expect(problems[0]?.fix).toContain('0, 1, 1-5, 2, 2-5, 3, 3-5, 4, 4-5, 5, 6, 7, 8');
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

  describe('IR142: "passes" is retired; handles and locks replaced it (0053)', () => {
    const withPasses = (passes: unknown): ReturnType<typeof checkWith> =>
      checkWith(d => {
        // The file is plain JSON, so a card may still hold a `passes`. The check refuses it, whatever its shape.
        Reflect.set(d.entries['select'] as object, 'passes', passes);
      });

    test('no card in the sample writes it', () => {
      expect(Object.values(SAMPLE.entries).filter(card => card !== undefined && 'passes' in card).map(card => card?.name)).toEqual([]);
    });

    test('a card that writes it is refused once, whatever it holds, and pointed at handles and locks', () => {
      for (const passes of [{ picktap: 'icon-button.tap' }, {}, ['picktap']]) {
        const problems = withPasses(passes);
        expect(codes(problems)).toEqual(['IR142']);
        expect(problems[0]?.fix).toContain('"handle"');
        expect(problems[0]?.fix).toContain('locks.json');
      }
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
      const definition = withStep({ a: '1.0625rem', b: '1.0625rem', c: '1.0625rem' });
      expect(definition.scales['size']?.steps).toEqual(['tiny', 'small', 'body', 'body-plus', 'lede', 'title', 'heading', 'display', 'figure']);
      expect(definition.entries['text']?.props?.properties?.['size']?.enum).toContain('body-plus');
      // Until a page uses it, the new step is a warning (IR530).
      expect(codes(check(definition))).toEqual(['IR530']);
      const used = structuredClone(definition) as Mutable<Definition>;
      addPage(used, [{ use: 'text', props: { size: 'body-plus' }, text: { text: { $word: 'plans.choose' } } } as unknown as CompositionNode]);
      expect(codes(check(used))).toEqual([]);
    });

    test('IR510: it is held to the step before it', () => {
      const problems = check(withStep({ a: '0.875rem', b: '1.0625rem', c: '1.0625rem' }));
      expect(codes(problems)).toEqual(['IR510', 'IR530']);
      expect(problems[0]?.message).toContain('step body-plus of the scale "size" (0.875rem) is smaller than step body');
    });

    test('IR510: and to the step after it', () => {
      const problems = check(withStep({ a: '1.0625rem', b: '1.0625rem', c: '2.5rem' }));
      expect(codes(problems)).toEqual(['IR510', 'IR530']);
      expect(problems[0]?.message).toContain('In brand "c", step lede');
    });

    test('IR100: a place after a step the scale does not have', () => {
      const problems = check(withStep({ a: '6.1875rem', b: '6.1875rem', c: '6.1875rem' }, { 'body-plus': 'bodyy' }));
      expect(codes(problems)).toEqual(['IR100', 'IR530']);
      expect(problems[0]?.message).toContain('"bodyy", which is not a step of the scale');
    });
  });

  describe('a step the product works out is put in order by its size (#356)', () => {
    const between = (value: string): Definition =>
      applyOverlay(SAMPLE, { scales: { space: { purpose: '', reads: '', steps: ['2-plus'], after: { '2-plus': 2 } } }, brands: { a: { '--space-2-plus': value }, b: { '--space-2-plus': value }, c: { '--space-2-plus': value } } }, 'test.json');

    test('IR510: a step placed before a half way step may not be larger than it', () => {
      // Between 8px and 14px, so 2-5 is 11px unless a brand sets it: 13px before it shrinks the scale.
      const problems = check(between('13px'));
      expect(codes(problems).filter(code => code === 'IR510')).toEqual(['IR510', 'IR510', 'IR510']);
      expect(problems.find(p => p.code === 'IR510')?.message).toContain('step 2-5 of the scale "space"');
    });

    test('one that fits under it passes', () => {
      expect(codes(check(between('10px'))).filter(code => code === 'IR510')).toEqual([]);
    });
  });

  describe('IR530: a step a site added that nothing uses (#152)', () => {
    const softCorner = (more: Parameters<typeof applyOverlay>[1] = {}): Definition =>
      applyOverlay(SAMPLE, { scales: { radius: { purpose: '', reads: '', steps: ['soft'] } }, brands: { a: { '--radius-soft': '12px' }, b: { '--radius-soft': '12px' }, c: { '--radius-soft': '12px' } }, ...more }, 'test.json');
    const badge = (props: Record<string, unknown>): CompositionNode => ({ use: 'badge', props }) as unknown as CompositionNode;

    test('warns, naming the step, its setting and the file', () => {
      const problems = check(softCorner());
      expect(codes(problems)).toEqual(['IR530']);
      expect(problems[0]?.message).toContain('"soft" of the scale "radius"');
      expect(problems[0]?.message).toContain('--radius-soft');
      expect(problems[0]?.where).toContain('brands/scales.json');
    });

    test('the product\'s own steps are never warned about, used or not', () => {
      expect(SAMPLE.siteSteps).toEqual({});
      expect(codes(check(SAMPLE))).toEqual([]);
    });

    test('a step a page gives a block is used', () => {
      const used = structuredClone(softCorner()) as Mutable<Definition>;
      addPage(used, [badge({ round: 'soft' })]);
      expect(codes(check(used)).filter(code => code === 'IR530')).toEqual([]);
    });

    test('a step named in a step per screen is used', () => {
      const used = structuredClone(applyOverlay(SAMPLE, { scales: { size: { purpose: '', reads: '', steps: ['body-plus'], after: { 'body-plus': 'body' } } }, brands: { a: { '--text-body-plus': '1.0625rem' }, b: { '--text-body-plus': '1.0625rem' }, c: { '--text-body-plus': '1.0625rem' } } }, 'test.json')) as Mutable<Definition>;
      addPage(used, [{ use: 'text', props: { size: 'small lg:body-plus' }, text: { text: { $word: 'plans.choose' } } } as unknown as CompositionNode]);
      expect(codes(check(used))).toEqual([]);
    });

    test('a step a brand setting reads is used: changing it changes what reads it', () => {
      expect(codes(check(softCorner({ brands: { a: { '--radius-soft': '12px', '--radius-card': 'var(--radius-soft)' }, b: { '--radius-soft': '12px' }, c: { '--radius-soft': '12px' } } })))).toEqual([]);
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
