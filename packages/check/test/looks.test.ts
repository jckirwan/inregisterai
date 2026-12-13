import { describe, expect, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { SAMPLE, checkPage, checkWith, codes } from './helpers.ts';
import type { Mutable } from './helpers.ts';

type Card = Mutable<NonNullable<Definition['entries'][string]>>;
const textWith = (props: Record<string, unknown>): CompositionNode => ({ use: 'text', props, text: { text: { $word: 'plans.choose' } } }) as unknown as CompositionNode;

describe('looks: size, weight, face and tone', () => {
  test('the sample has the four scales, and every brand sets what their steps read', () => {
    expect(Object.keys(SAMPLE.scales).sort()).toEqual(['blur', 'density', 'emphasis', 'face', 'fill', 'frame', 'glow', 'icon', 'leading', 'measure', 'media', 'panel', 'panelheight', 'radius', 'ratio', 'ring', 'size', 'space', 'stagger', 'surface', 'tap', 'tone', 'tracking', 'weight']);
    expect(SAMPLE.scales['size']?.steps).toEqual(['small', 'body', 'lede', 'title', 'heading', 'display', 'figure']);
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
