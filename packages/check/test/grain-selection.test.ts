import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { addPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function brand(d: Mutable<Definition>, id: string): Record<string, string> {
  const tokens = d.brands[id];
  if (tokens === undefined) throw new Error(`no brand ${id}`);
  return tokens;
}

const set = (id: string, settings: Readonly<Record<string, string>>) => checkWith(d => Object.assign(brand(d, id), settings));

describe('the grain over the page backdrop (#146)', () => {
  test('off by default, and a faint grain in a readable colour passes', () => {
    expect(codes(set('b', {}))).toEqual([]);
    expect(codes(set('c', { '--page-grain': '0.06', '--page-grain-color': 'var(--color-text)', '--page-grain-size': '160px' }))).toEqual([]);
    expect(codes(set('a', { '--page-grain': '0', '--page-grain-color': '#000000' }))).toEqual([]);
  });

  test('IR518: a strength that is not a number from 0 to 1, a colour that is not one colour, a tile that is not one length', () => {
    for (const [name, value] of [
      ['--page-grain', '6%'],
      ['--page-grain', '1.5'],
      ['--page-grain', 'calc(0.1)'],
      ['--page-grain-color', 'currentColor'],
      ['--page-grain-size', '50%'],
      ['--page-grain-size', '0'],
      ['--page-grain-size', '10px 10px'],
    ] as const) {
      const problems = set('c', { [name]: value });
      expect(codes(problems)).toEqual(['IR518']);
      expect(problems[0]?.where).toBe(`brands/c.css: ${name}`);
    }
  });

  test('IR505: every floor on the page is measured where the grain is strongest, on the bare page and on the glows', () => {
    // A dark grain darkens a light page, so quieter words fail where it lies.
    const problems = set('a', { '--page-grain': '0.2', '--page-grain-color': '#000000' });
    expect(codes(problems)).toContain('IR505');
    expect(problems.find(problem => problem.message.includes('--color-muted'))?.message).toContain('"--page-grain" over "--color-surface"');
    expect(problems[0]?.fix).toContain('--page-grain');
    // Brand A's glows are faint and pass on their own; a grain that passes on the bare page can still fail on them.
    const both = set('a', { '--page-grain': '0.03', '--page-grain-color': '#000000' });
    expect(both.some(problem => problem.where.endsWith('--page-backdrop-1 + --page-backdrop-2 + --page-grain'))).toBe(true);
  });

  test('a light grain on a dark page is held the same way', () => {
    const problems = set('c', { '--page-grain': '0.5' });
    expect(codes(problems)).toContain('IR505');
    expect(problems[0]?.where).toContain('--page-grain');
  });
});

describe('selected words in the brand\'s colours (#146)', () => {
  test('the defaults are the highlight\'s fill and words, which every brand already holds readable', () => {
    expect(codes(set('a', {}))).toEqual([]);
  });

  test('IR505: selected words must be readable on the selection\'s fill', () => {
    const problems = set('b', { '--selection-surface': '#777777', '--selection-text': '#888888' });
    expect(codes(problems)).toEqual(['IR505']);
    expect(problems[0]?.where).toContain('--selection-text');
  });
});

describe('the page padding is a setting of its own (#146)', () => {
  test('a brand may set it, and leaving it out keeps space step 5', () => {
    expect(codes(set('a', { '--page-padding': 'clamp(2rem, 4vw, 3rem)' }))).toEqual([]);
  });
});

describe('size and leading take a step per screen (#145)', () => {
  const on = (nodes: readonly CompositionNode[]): string[] => codes(checkWith(d => addPage(d, nodes)));
  const text = (props: Record<string, unknown>): CompositionNode => ({ use: 'text', props, text: { text: { $word: 'nav.pricing' } } }) as CompositionNode;
  const heading = (props: Record<string, unknown>): CompositionNode => ({ use: 'heading', props: { rank: 2, ...props }, text: { text: { $word: 'nav.pricing' } } }) as CompositionNode;

  test('a step for the smallest screen, then a step at each size where it changes, passes on text and heading', () => {
    expect(on([text({ size: 'small lg:body', leading: 'normal lg:snug' })])).toEqual([]);
    expect(on([heading({ size: 'title md:heading xl:display', leading: 'snug lg:tight' })])).toEqual([]);
  });

  test('a plain step still passes', () => {
    expect(on([text({ size: 'lede', leading: 'loose' })])).toEqual([]);
  });

  test('an unknown step at a screen size is refused, and the fix lists the steps (IR105)', () => {
    const problems = checkWith(d => addPage(d, [text({ size: 'small lg:huge' })]));
    expect(codes(problems)).toEqual(['IR105']);
    expect(problems[0]?.fix).toContain('small, body, lede, title, heading, display, figure');
  });

  test('a typed-in size at a screen size is refused as a typed-in look, with an example in the scale\'s own steps (IR125)', () => {
    const problems = checkWith(d => addPage(d, [heading({ size: '18px lg:20px' })]));
    expect(codes(problems)).toEqual(['IR125']);
    expect(problems[0]?.fix).toContain('"small lg:body"');
  });
});
