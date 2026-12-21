import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const set = (settings: Record<string, unknown>, block = 'badge', variant = 'quiet') => ({
  name: 'test-variants',
  kind: 'variants' as const,
  block,
  purpose: 'A test set.',
  file: 'recipes/test/blocks/test-variants.json',
  variants: { [variant]: { settings } },
});

const withSet = (card: ReturnType<typeof set>) =>
  checkWith(definition => {
    definition.variants = { ...(definition.variants ?? {}), [card.name]: card };
  });

describe('variants (0063): named looks that point only at brand settings and steps', () => {
  test('the sample passes with the shadcn badge variants registered, and a use may pick one', () => {
    expect(checkPage([{ use: 'badge', props: { variant: 'secondary' }, text: { label: { $word: 'plans.choose' } } }])).toEqual([]);
  });

  test('IR105 a use names a variant the block does not have', () => {
    expect(codes(checkPage([{ use: 'badge', props: { variant: 'sparkly' }, text: { label: { $word: 'plans.choose' } } }]))).toEqual(['IR105']);
  });

  test('a variant of steps passes', () => {
    expect(withSet(set({ wash: 'muted', outline: 'faint', size: 'small' }))).toEqual([]);
  });

  test('IR175 a variant that holds a raw colour, size, shadow or length', () => {
    for (const [setting, value] of [['wash', '#f5f5f5'], ['size', '13px'], ['outline', 'var(--x)'], ['paddinginline', '4px'], ['round', '0 2px 4px red']] as const) {
      const problems = withSet(set({ [setting]: value }));
      expect(codes(problems)).toEqual(['IR175']);
      expect(problems[0]?.message).toContain('never a value');
    }
  });

  test('a composition may have a variant set too: its own settings, which the drawer passes to its parts (issue 267)', () => {
    // A composition's own setting that takes a step, as a stack's gap does.
    const card = set({ gap: 6 }, 'alert', 'roomy');
    const withGap = (settings: Record<string, unknown>) =>
      checkWith(definition => {
        const alert = definition.entries['alert'] as { props?: { properties?: Record<string, unknown> } };
        const gap = (definition.entries['stack'] as { props?: { properties?: Record<string, unknown> } }).props?.properties?.['gap'];
        alert.props = { ...alert.props, properties: { ...alert.props?.properties, gap } };
        definition.variants = { ...(definition.variants ?? {}), [card.name]: { ...card, variants: { roomy: { settings } } } };
      });
    expect(withGap({ gap: 6 })).toEqual([]);
    expect(codes(withGap({ gap: 'sparkly' }))).toEqual(['IR175']);
    // A setting with no scale is not a look, on a composition as on an atom.
    expect(codes(withSet(set({ tone: 'danger' }, 'alert', 'severe')))).toEqual(['IR175']);
  });

  test('IR175 a variant that names a step the scale does not have', () => {
    expect(codes(withSet(set({ wash: 'sparkly' })))).toEqual(['IR175']);
  });

  test('IR174 a variant of a block that is not registered, a setting the block lacks, and a bad name', () => {
    expect(codes(withSet(set({ wash: 'muted' }, 'no-such-block')))).toEqual(['IR174']);
    expect(codes(withSet(set({ sparkle: 'muted' })))).toEqual(['IR174']);
    expect(codes(withSet(set({ variant: 'secondary' })))).toEqual(['IR174']);
    expect(codes(withSet(set({ wash: 'muted' }, 'badge', 'Quiet Look')))).toEqual(['IR174']);
  });

  test('IR174 two sets that give one block the same variant', () => {
    const problems = checkWith(definition => {
      const a = set({ wash: 'muted' }, 'badge', 'secondary');
      definition.variants = { ...(definition.variants ?? {}), [a.name]: a };
    });
    expect(codes(problems)).toEqual(['IR174']);
  });
});
