import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { SAMPLE, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const word = { $word: 'plans.choose' } as const;
const lined = (colour: string) =>
  checkWith(definition => {
    (definition.brands['a'] as Record<string, string>)['--link-line-colour'] = colour;
  }).filter(problem => problem.where.includes('--link-line-colour'));
const outside = (props: Readonly<Record<string, unknown>>): CompositionNode => ({ use: 'outside-link', props: { href: 'https://example.com', ...props }, text: { label: word } }) as unknown as CompositionNode;

describe('the colour of the line under a link (#369)', () => {
  test('every sample brand keeps currentColor, so there is nothing to measure', () => {
    for (const brand of Object.values(SAMPLE.brands)) expect(brand['--link-line-colour']).toBe('currentColor');
  });

  test('currentColor and a colour that is seen pass', () => {
    expect(lined('currentColor')).toEqual([]);
    expect(lined('var(--color-text)')).toEqual([]);
  });

  test('a faint line or none at all is refused on every surface words are read on', () => {
    for (const colour of ['#E5E5E5', 'transparent']) {
      const problems = lined(colour);
      expect(problems.map(problem => problem.code).filter(code => code !== 'IR505')).toEqual([]);
      expect(problems.map(problem => problem.where)).toContain('brands/a.css: --link-line-colour on --color-surface');
      expect(problems.map(problem => problem.where)).toContain('brands/a.css: --link-line-colour on --color-raised');
    }
  });
});

describe('the settings of an outside link (#369)', () => {
  test.each([
    [{ look: 'button', density: 'compact' }],
    [{ icon: 'check', gap: 1 }],
    [{ tone: 'muted', align: 'start' }],
    [{ tone: 'muted', underline: 'none' }],
    [{ look: 'button', emphasis: 'secondary', tone: 'muted', outline: 'tone' }],
    [{ look: 'button', emphasis: 'primary', ownlook: true }],
    [{ current: true, currentmark: 'underline', underline: 'none' }],
  ])('takes %o', props => {
    expect(codes(checkPage([outside(props)]))).toEqual([]);
  });

  test.each([
    [{ density: 'compact' }],
    [{ look: 'button', density: 'compact', tap: 'compact' }],
    [{ gap: 1 }],
    [{ look: 'button', tone: 'muted' }],
    [{ outline: 'strong' }],
    [{ ownlook: true }],
  ])('refuses %o', props => {
    expect(codes(checkPage([outside(props)]))).toEqual(['IR136']);
  });
});
