import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { SAMPLE, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const button = (props: Record<string, unknown>): CompositionNode => ({ use: 'button', props, text: { label: { $word: 'plans.choose' } } }) as CompositionNode;
const set = (d: { brands: object }, brand: string, name: string, value: string): void => {
  (d.brands as Record<string, Record<string, string>>)[brand]![name] = value;
};

describe('button and slider looks (#340)', () => {
  test('a second button may be dashed, its edge may take its tone, and a text button may keep the padding', () => {
    expect(codes(checkPage([button({ emphasis: 'secondary', dashed: true })]))).toEqual([]);
    expect(codes(checkPage([button({ emphasis: 'secondary', tone: 'danger', outline: 'tone' })]))).toEqual([]);
    expect(codes(checkPage([button({ emphasis: 'text', padded: true })]))).toEqual([]);
    expect(codes(checkPage([button({ emphasis: 'success' }), button({ emphasis: 'warning' })]))).toEqual([]);
  });

  test.each([
    { emphasis: 'primary', dashed: true },
    { dashed: true },
    { emphasis: 'secondary', dashed: true, iconframe: 'square', icon: 'next' },
    { emphasis: 'secondary', padded: true },
    { emphasis: 'text', padded: true, paddinginline: 2 },
    { emphasis: 'text', padded: true, paddingblock: 2 },
    { emphasis: 'text', padded: true, reach: 'words' },
    { emphasis: 'success', tone: 'danger' },
  ])('IR136 refuses %p', props => {
    expect(codes(checkPage([button(props)]))).toContain('IR136');
  });

  test.each(Object.keys(SAMPLE.brands))('brand %s: each new filled tone is held on its words and its edge', brand => {
    for (const tone of ['success', 'warning']) {
      expect(codes(checkWith(d => set(d, brand, `--button-${tone}-text`, `var(--button-${tone}-surface)`)))).toContain('IR505');
      expect(codes(checkWith(d => set(d, brand, `--button-${tone}-border-color`, 'var(--color-surface)')))).toContain('IR505');
      expect(codes(checkWith(d => set(d, brand, `--button-${tone}-hover-text`, `var(--button-${tone}-hover-surface)`)))).toContain('IR505');
    }
  }, 120_000);

  test.each(Object.keys(SAMPLE.brands))('brand %s: a slider thumb ring that cannot be seen on the page is refused', brand => {
    expect(codes(checkWith(d => set(d, brand, '--slider-thumb-ring', 'var(--color-surface)')))).toContain('IR505');
  });

  test('a brand that sets nothing new draws the ring it drew before', () => {
    expect(SAMPLE.optionalSettings['--slider-thumb-ring']?.default).toBe('var(--color-action)');
    expect(SAMPLE.optionalSettings['--slider-thumb-ring-width']?.default).toBe('var(--tier-border-width)');
    expect(SAMPLE.optionalSettings['--edge-tone']?.default).toBe('currentColor');
  });
});
