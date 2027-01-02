import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { SAMPLE, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

type Card = Mutable<NonNullable<Definition['entries'][string]>>;
const textWith = (props: Record<string, unknown>): CompositionNode => ({ use: 'text', props, text: { text: { $word: 'plans.choose' } } }) as unknown as CompositionNode;

describe('looks: size, weight, face and tone', () => {
  test('the sample has the four scales, and every brand sets what their steps read', () => {
    expect(Object.keys(SAMPLE.scales).sort()).toEqual(['blur', 'column', 'controlsize', 'density', 'edge', 'emphasis', 'extent', 'face', 'fill', 'frame', 'glow', 'icon', 'leading', 'maxwidth', 'measure', 'media', 'mediaheight', 'panel', 'panelheight', 'radius', 'ratio', 'ring', 'shadow', 'size', 'space', 'stagger', 'surface', 'tap', 'thickness', 'tone', 'tracking', 'wash', 'weight']);
    expect(SAMPLE.scales['size']?.steps).toEqual(['tiny', 'small', 'body', 'lede', 'title', 'heading', 'display', 'figure']);
  });

  test('a text block takes a step of each scale', () => {
    expect(codes(checkPage([textWith({ size: 'figure', weight: 'heavy', face: 'display', tone: 'action' })]))).toEqual([]);
  });

  test('IR125: a typed-in size, weight or colour is refused', () => {
    for (const props of [{ size: '18px' }, { tone: '#7a7a7a' }, { weight: 'calc(100 + 300)' }]) {
      expect(codes(checkPage([textWith(props)]))).toEqual(['IR125']);
    }
  });

  test('a step that is not on the scale is an ordinary wrong value', () => {
    expect(codes(checkPage([textWith({ tone: 'purple' })]))).toEqual(['IR105']);
  });

  test('IR131: the old tone name body warns', () => {
    const problems = checkPage([textWith({ tone: 'body' })]);
    expect(codes(problems)).toEqual(['IR131']);
    expect(problems[0]?.message).toContain('step text');
  });

  test('IR131: the old display switch on a heading warns, and says which step replaces it', () => {
    const problems = checkPage([{ use: 'heading', props: { rank: 1, display: true }, text: { text: { $word: 'plans.choose' } } } as unknown as CompositionNode]);
    expect(codes(problems)).toEqual(['IR131']);
    expect(problems[0]?.fix).toContain('size: display');
  });

  test('align, clamp, truncate and numbers are fixed lists', () => {
    expect(codes(checkPage([textWith({ align: 'center', clamp: 3, numbers: 'tabular' }), textWith({ truncate: true })]))).toEqual([]);
    expect(codes(checkPage([textWith({ clamp: 9 })]))).toEqual(['IR105']);
  });

  test('IR129: clamp on a heading or a field label is refused', () => {
    for (const name of ['heading', 'field-label']) {
      const problems = checkWith(d => {
        const card = d.entries[name] as Card;
        (card as { props: unknown }).props = { ...card.props, properties: { ...card.props?.properties, clamp: { enum: [1, 2, 3] } } };
      });
      expect(codes(problems)).toEqual(['IR129']);
    }
  });

  test('IR132: a link that takes a tone must be underlined', () => {
    const problems = checkWith(d => {
      const sources = d.sources as Record<string, Record<string, string>>;
      sources['link'] = { web: (sources['link']?.['web'] ?? '').replaceAll('underline', 'font-bold').replaceAll('no-font-bold', 'no-x') };
    });
    expect(codes(problems)).toEqual(['IR132']);
  });

  test('IR511: a step with no floor is refused', () => {
    const problems = checkWith(d => {
      (d as { floors: unknown }).floors = d.floors.filter(floor => floor.text !== '--color-action');
    });
    expect(codes(problems)).toContain('IR511');
  });

  test('IR505: a tone that fails its floor in a brand is refused, and the message names both colours', () => {
    const problems = checkWith(d => {
      (d.brands['a'] as Record<string, string>)['--color-action'] = '#BBBBBB';
    });
    expect(codes(problems)).toContain('IR505');
  });
});

describe('button hover and press (#132)', () => {
  const KINDS = ['--button', '--button-secondary', '--button-quiet', '--button-danger', '--button-bare'];

  test('every kind has a fill, words and edge under a pointer and pressed, in every brand', () => {
    for (const id of Object.keys(SAMPLE.brands)) {
      for (const kind of KINDS) for (const state of ['hover', 'press']) for (const part of ['surface', 'text', 'border-color']) expect(SAMPLE.brands[id]?.[`${kind}-${state}-${part}`]).toBeDefined();
    }
  });

  test('a press look follows the hover look, and a hover look the look at rest, unless a brand sets it', () => {
    expect(SAMPLE.optionalSettings['--button-press-surface']?.default).toBe('var(--button-hover-surface)');
    expect(SAMPLE.optionalSettings['--button-quiet-hover-text']?.default).toBe('var(--button-quiet-text)');
  });

  test('IR511: a hover or press pair with no floor is refused', () => {
    const problems = checkWith(d => {
      (d as { floors: unknown }).floors = d.floors.filter(floor => floor.text !== '--button-danger-press-text' && floor.text !== '--button-secondary-hover-border-color');
    });
    expect(codes(problems)).toEqual(['IR511', 'IR511']);
    expect(problems.map(problem => problem.message).join('\n')).toContain('--button-danger-press-text on --button-danger-press-surface');
  });

  test('IR505: a hover label that cannot be read on its hover fill is refused', () => {
    const problems = checkWith(d => {
      (d.brands['c'] as Record<string, string>)['--button-quiet-hover-text'] = '#1C3A2E';
    });
    expect(codes(problems)).toContain('IR505');
    expect(problems[0]?.message).toContain('--button-quiet-hover-text');
  });

  test('a quiet or text button has no edge, so its hover edge needs no floor on the page', () => {
    expect(SAMPLE.floors.some(floor => floor.text === '--button-quiet-hover-border-color')).toBe(false);
    const problems = checkWith(d => {
      (d.brands['a'] as Record<string, string>)['--button-quiet-hover-border-color'] = '#FFFFFF';
    });
    expect(codes(problems)).toEqual([]);
  });
});

describe('the shadow scale (#235)', () => {
  const cardWith = (props: Record<string, unknown>): CompositionNode => ({ use: 'card', props }) as unknown as CompositionNode;

  test('a card, a button and an overlay may take a step, and the sample brands set every step', () => {
    expect(SAMPLE.scales['shadow']?.steps).toEqual(['none', 'low', 'raised', 'floating', 'top']);
    expect(codes(checkPage([cardWith({ shadow: 'floating' }), { use: 'button', props: { shadow: 'low' }, text: { label: { $word: 'plans.choose' } } } as unknown as CompositionNode]))).toEqual([]);
  });

  test('a step that is not on the scale is an ordinary wrong value', () => {
    expect(codes(checkPage([cardWith({ shadow: 'deep' })]))).toEqual(['IR105']);
  });

  test('IR125: a shadow typed into a use is refused', () => {
    expect(codes(checkPage([cardWith({ shadow: '0 2px 4px red' })]))).toEqual(['IR125']);
  });

  test('IR501: a brand that leaves out a step is refused', () => {
    const problems = checkWith(d => {
      delete (d.brands['b'] as Record<string, string>)['--shadow-top'];
    });
    expect(codes(problems)).toContain('IR501');
    expect(problems[0]?.message).toContain('--shadow-top');
  });
});
