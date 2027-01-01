import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { SAMPLE, addPage, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const word = { $word: 'plans.choose' } as const;
const textIn = (tone: unknown): CompositionNode => ({ use: 'text', props: { tone }, text: { text: word } }) as unknown as CompositionNode;
const badgeIn = (fill: unknown): CompositionNode => ({ use: 'badge', props: { fill }, text: { label: word } }) as unknown as CompositionNode;

describe('tones and the data palette', () => {
  test('the tone scale has the nine word tones and the eight data colours', () => {
    expect(SAMPLE.scales['tone']?.steps).toEqual(['text', 'muted', 'secondary', 'action', 'accent', 'danger', 'success', 'warning', 'disabled', ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => `data-${n}`)]);
    expect(SAMPLE.scales['fill']?.steps).toHaveLength(8);
  });

  test('every brand sets success, warning, disabled and each data colour with its text colour', () => {
    for (const id of Object.keys(SAMPLE.brands)) {
      for (const name of ['--color-success', '--color-warning', '--color-disabled']) expect(SAMPLE.brands[id]?.[name]).toBeDefined();
      for (let n = 1; n <= 8; n += 1) {
        expect(SAMPLE.brands[id]?.[`--data-${n}`]).toBeDefined();
        expect(SAMPLE.brands[id]?.[`--data-${n}-text`]).toBeDefined();
      }
    }
  });

  test('a data colour is always allowed as a fill', () => {
    for (let n = 1; n <= 8; n += 1) expect(codes(checkPage([badgeIn(`data-${n}`)]))).toEqual([]);
  });

  test('a data colour that reads as words is allowed as words', () => {
    expect(codes(checkPage([textIn('data-1')]))).toEqual([]);
  });

  test('IR513: a data colour that is only a fill is refused as words, and the message names the brands', () => {
    const problems = checkPage([textIn('data-3')]);
    expect(codes(problems)).toEqual(['IR513']);
    expect(problems[0]?.message).toContain('"a", "b" and "c"');
    expect(problems[0]?.fix).toContain('fill: data-3');
  });

  describe('a divider and a tag take a tone (#132)', () => {
    const dividerIn = (tone: unknown): CompositionNode => ({ use: 'divider', props: { tone } }) as unknown as CompositionNode;
    const tagIn = (tone: unknown): CompositionNode => ({ use: 'tag', props: { tone }, text: { label: word } }) as unknown as CompositionNode;

    test('a tone step is accepted on both', () => {
      for (const tone of ['accent', 'danger', 'action', 'data-1']) expect(codes(checkPage([dividerIn(tone), tagIn(tone)]))).toEqual([]);
    });

    test('IR513: a data colour that is only a fill is refused as words on a tag, and held as a shape on a divider (0207)', () => {
      expect(codes(checkPage([tagIn('data-3')]))).toEqual(['IR513']);
      expect(codes(checkPage([dividerIn('data-3')]))).toEqual([]);
    });

    test('IR125 and IR105: a typed-in colour or a step the scale does not have is refused', () => {
      expect(codes(checkPage([dividerIn('#e11')]))).toContain('IR125');
      expect(codes(checkPage([tagIn('cyan')]))).toContain('IR105');
    });
  });

  test('IR513: a tone chosen by tone-for can give any data colour, so all of them must read as words', () => {
    const bound = { use: 'text', props: { tone: { $bind: 'content.tone', via: 'tone-for' } }, text: { text: word } } as unknown as CompositionNode;
    const problems = checkPage([bound], { content: { key: 'home', shape: { type: 'object', properties: { tone: { type: 'string' } }, required: ['tone'] } } });
    expect(codes(problems)).toContain('IR513');
  });

  test('a tone chosen by tone-for is fine on a fill', () => {
    const bound = { use: 'badge', props: { fill: { $bind: 'content.tone', via: 'tone-for' } }, text: { label: word } } as unknown as CompositionNode;
    const problems = checkPage([bound], { content: { key: 'home', shape: { type: 'object', properties: { tone: { type: 'string' } }, required: ['tone'] } } });
    expect(codes(problems)).not.toContain('IR513');
  });

  test('a bound plain string is not a step', () => {
    const bound = { use: 'text', props: { tone: { $bind: 'content.tone' } }, text: { text: word } } as unknown as CompositionNode;
    const problems = checkPage([bound], { content: { key: 'home', shape: { type: 'object', properties: { tone: { type: 'string' } }, required: ['tone'] } } });
    expect(codes(problems)).toContain('IR105');
  });

  test('IR505: success words that fail their floor in a brand are refused', () => {
    expect(codes(checkWith(d => void ((d.brands['a'] as Record<string, string>)['--color-success'] = '#9AE6B4')))).toContain('IR505');
  });

  test('IR505: a disabled colour under 3:1 is refused, and 3:1 is enough', () => {
    expect(codes(checkWith(d => void ((d.brands['a'] as Record<string, string>)['--color-disabled'] = '#CCCCCC')))).toContain('IR505');
    // Just at 3:1 on the plain page: with brand A's glows off, since the glows take the page a little darker.
    const plain = (d: Parameters<Parameters<typeof checkWith>[0]>[0]): void => {
      // The page of more atoms draws a filled field, which holds the colour on that fill too.
      (d.entries as Record<string, { composition?: unknown[] }>)['atoms-more-page']!.composition = [];
      for (const layer of [1, 2]) (d.brands['a'] as Record<string, string>)[`--page-backdrop-${layer}`] = 'transparent';
    };
    expect(codes(checkWith(d => { plain(d); (d.brands['a'] as Record<string, string>)['--color-disabled'] = '#949494'; }))).toEqual([]);
    // With the glows on, the same colour fails where they meet.
    expect(checkWith(d => void ((d.brands['a'] as Record<string, string>)['--color-disabled'] = '#949494')).map(p => p.where)).toContain('brands/a.css: --color-disabled on --page-backdrop-1 + --page-backdrop-2');
  });

  test('IR505: text on a data colour must reach 4.5', () => {
    expect(codes(checkWith(d => void ((d.brands['a'] as Record<string, string>)['--data-1-text'] = '#999999')))).toContain('IR505');
  });

  test('IR511: a floor the scale asks for but floors.json lacks is refused, for a fill as well', () => {
    const problems = checkWith(d => {
      (d as { floors: unknown }).floors = d.floors.filter(floor => floor.text !== '--data-4-text');
    });
    expect(codes(problems)).toEqual(['IR511']);
    expect(problems[0]?.message).toContain('--data-4-text on --data-4');
  });

  test('every brand sets the new tones and surfaces (#81)', () => {
    for (const id of Object.keys(SAMPLE.brands)) {
      for (const name of ['--color-secondary', '--color-accent', '--color-action-hover', '--color-raised', '--color-overlay', '--color-line-strong']) expect(SAMPLE.brands[id]?.[name]).toBeDefined();
    }
  });

  test('a secondary tone too faint on an overlay is refused, and so is a strong edge that cannot be seen (#81)', () => {
    const faint = checkWith(d => {
      (d.brands['a'] as Record<string, string>)['--color-overlay'] = '#3A4566';
    });
    expect(faint.filter(p => p.code === 'IR505').map(p => p.where)).toContain('brands/a.css: --color-secondary on --color-overlay');
    const edge = checkWith(d => {
      (d.brands['a'] as Record<string, string>)['--color-line-strong'] = '#EEEEEE';
    });
    // Brand A has a page backdrop, so an edge that fails on the page fails where its glows meet too.
    expect(edge.filter(p => p.code === 'IR505' && !p.where.includes('--edge-strong')).map(p => p.where)).toEqual(['brands/a.css: --color-line-strong on --color-surface', 'brands/a.css: --color-line-strong on --field-surface', 'brands/a.css: --color-line-strong on --field-filled-surface', 'brands/a.css: --color-line-strong on --page-backdrop-1 + --page-backdrop-2']);
  });

  test('a data colour as words is held to the raised and overlay surfaces too (#81)', () => {
    const problems = checkWith(d => {
      addPage(d, [textIn('data-1')]);
      (d.brands['a'] as Record<string, string>)['--color-raised'] = '#275DA7';
    });
    expect(codes(problems)).toContain('IR513');
  });
});
