import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const set = (settings: Record<string, unknown>, block = 'badge', variant = 'quiet'): { name: string; kind: 'variants'; block: string; as?: string; purpose: string; file: string; variants: Record<string, { settings: Record<string, unknown> }> } => ({
  name: 'test-variants',
  kind: 'variants',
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
    expect(checkPage([{ use: 'badge', props: { variant: 'shadcn.secondary' }, text: { label: { $word: 'plans.choose' } } }])).toEqual([]);
  });

  test('IR105 a use names a variant the block does not have', () => {
    expect(codes(checkPage([{ use: 'badge', props: { variant: 'sparkly' }, text: { label: { $word: 'plans.choose' } } }]))).toEqual(['IR105']);
  });

  test('a variant of steps passes', () => {
    expect(withSet(set({ wash: 'muted', outline: 'faint', size: 'small' }))).toEqual([]);
  });

  test('a variant may make a button the square of its symbol, and take the tick off a toggle button (0212)', () => {
    expect(withSet(set({ iconframe: 'square' }, 'button', 'symbol'))).toEqual([]);
    expect(withSet(set({ mark: 'none' }, 'toggle-button', 'plain'))).toEqual([]);
    expect(codes(withSet(set({ mark: 'filled' }, 'toggle-button', 'full')))).toEqual(['IR175']);
  });

  test('a variant may say how a switch draws its knob', () => {
    expect(withSet(set({ knob: 'tone' }, 'switch', 'accented'))).toEqual([]);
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

  test('a variant may give a field its look, a fixed choice, and no other block one', () => {
    for (const block of ['text-field', 'text-area', 'number-field', 'date-field', 'time-field', 'select']) {
      for (const look of ['outlined', 'filled', 'underlined']) expect({ block, look, found: codes(withSet(set({ look }, block))) }).toEqual({ block, look, found: [] });
    }
    // Bare needs a placeholder on the use, which a variant cannot hold.
    const bare = withSet(set({ look: 'bare' }, 'text-field'));
    expect(codes(bare)).toEqual(['IR175']);
    expect(bare[0]?.fix).toContain('on the use');
    expect(codes(withSet(set({ look: 'steps' }, 'list')))).toEqual(['IR175']);
    expect(codes(withSet(set({ look: 'button' }, 'outside-link')))).toEqual(['IR175']);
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

  test('IR174 two sets that give one block the same name, within the same "as" or with none', () => {
    const problems = checkWith(definition => {
      const a = { ...set({ wash: 'muted' }, 'badge', 'secondary'), as: 'shadcn' };
      definition.variants = { ...(definition.variants ?? {}), [a.name]: a };
    });
    expect(codes(problems)).toEqual(['IR174']);
    expect(problems[0]?.message).toContain('"shadcn.secondary"');
    const bare = checkWith(definition => {
      const a = set({ wash: 'muted' });
      const b = { ...set({ wash: 'clear' }), name: 'other-variants' };
      definition.variants = { ...(definition.variants ?? {}), [a.name]: a, [b.name]: b };
    });
    expect(codes(bare)).toEqual(['IR174']);
    expect(bare[0]?.fix).toContain('"as"');
  });

  test('two sets may give one name within two "as" names, and beside a bare one (0070)', () => {
    const problems = checkWith(definition => {
      const a = { ...set({ wash: 'muted' }, 'badge', 'secondary'), as: 'antd' };
      const b = { ...set({ wash: 'clear' }, 'badge', 'secondary'), name: 'bare-variants' };
      definition.variants = { ...(definition.variants ?? {}), [a.name]: a, [b.name]: b };
    });
    expect(problems).toEqual([]);
  });

  test('a set with "as" is picked only within it: the bare name is IR105, and the fix lists the names there are (0070)', () => {
    const problems = checkPage([{ use: 'badge', props: { variant: 'secondary' }, text: { label: { $word: 'plans.choose' } } }]);
    expect(codes(problems)).toEqual(['IR105']);
    expect(`${problems[0]?.message} ${problems[0]?.fix}`).toContain('shadcn.secondary');
  });

  test('IR174 an "as" that is not a plain name', () => {
    for (const as of ['Ant Design', 'a.b', '', 3]) expect(codes(withSet({ ...set({ wash: 'muted' }), as: as as string }))).toEqual(['IR174']);
  });
});
