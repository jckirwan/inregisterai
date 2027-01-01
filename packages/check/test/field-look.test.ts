import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { withVariantSettings } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { checkPage, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A field's own `look`, held to the floors every field is held to. */
const set = (look: string | undefined, settings: Readonly<Record<string, string>>) =>
  checkWith((d: Mutable<Definition>) => {
    // The page of more atoms draws every look, so it is left out: these tests say what is drawn.
    (d.entries as Record<string, { composition?: unknown[] }>)['atoms-more-page']!.composition = [];
    Object.assign(d.brands['a'] ?? {}, settings);
    if (look === undefined) return;
    const form = entry(d, 'signup-form').composition ?? [];
    const found = (nodes: typeof form): void => {
      for (const node of nodes) {
        if (node.use === 'text-field') Object.assign((node.props ??= {}), { look });
        for (const children of Object.values(node.slots ?? {})) found(children);
      }
    };
    found(form);
  });

describe('a field with a look of its own', () => {
  test('every look passes in the sample brands', () => {
    for (const look of ['outlined', 'filled', 'underlined']) expect(set(look, {}).map(one => one.message)).toEqual([]);
  });

  test('IR505: a filled field its words are lost on, only where a page draws one', () => {
    const dark = { '--field-filled-surface': '#333333' };
    expect(codes(set(undefined, dark))).toEqual([]);
    const found = set('filled', dark);
    expect(found.map(one => one.code)).toContain('IR505');
    expect(found.map(one => one.where)).toContain('brands/a.css: --color-text on --field-filled-surface');
  });
});

/** A page's field that picks a look by a variant, in a brand whose filled fields are too dark to read. */
const byVariant = (variant: unknown, props: Record<string, unknown> = {}) =>
  checkWith((d: Mutable<Definition>) => {
    (d.entries as Record<string, { composition?: unknown[] }>)['atoms-more-page']!.composition = [];
    Object.assign(d.brands['a'] ?? {}, { '--field-filled-surface': '#333333' });
    const card = { name: 'test-variants', kind: 'variants' as const, block: 'text-field', as: 'test', purpose: 'A test set.', file: 'variants/test-variants.json', variants: { filled: { settings: { look: 'filled' } }, tiny: { settings: { size: 'small' } }, plain: { settings: { tracking: 'normal' } } } };
    d.variants = { ...(d.variants ?? {}), [card.name]: card };
    withVariantSettings(d.entries as never, d.variants as never);
    const form = entry(d, 'signup-form').composition ?? [];
    const find = (nodes: typeof form): (typeof form)[number] | undefined => {
      for (const node of nodes) {
        if (node.use === 'text-field') return node;
        for (const children of Object.values(node.slots ?? {})) {
          const found = find(children);
          if (found !== undefined) return found;
        }
      }
      return undefined;
    };
    const first = find(form);
    if (first === undefined) throw new Error('the signup form has no text field');
    first.props = { ...first.props, variant, ...props } as NonNullable<typeof first.props>;
  });

describe('a look that a variant gives (0063)', () => {
  test('is held to the floors where a use picks it, and only there', () => {
    expect(byVariant('test.filled').map(one => one.where)).toContain('brands/a.css: --color-text on --field-filled-surface');
    expect(codes(byVariant('test.plain'))).toEqual([]);
  });

  test("the use's own look wins, as it does when drawn", () => {
    expect(codes(byVariant('test.filled', { look: 'outlined' }))).toEqual([]);
  });

  test('IR535 sees a small size a variant gives', () => {
    expect(codes(byVariant('test.tiny'))).toEqual(['IR535']);
  });
});

const field = (use: string, props: Record<string, unknown>, words: Record<string, unknown> = {}): CompositionNode =>
  ({ use, props: { name: 'n', field: 'n', ...props }, text: { ...(use === 'text-field' ? { label: { $word: 'nav.pricing' } } : {}), ...words } }) as CompositionNode;
const named = (use: string, props: Record<string, unknown>, words?: Record<string, unknown>): CompositionNode[] => [
  ...(use === 'text-field' ? [] : [{ use: 'field-label', props: { for: 'n' }, text: { text: { $word: 'nav.pricing' } } } as CompositionNode]),
  field(use, props, words),
];
const WORD = { $word: 'nav.pricing' };

describe('a field with less drawn (0117)', () => {
  test('IR136: a bare field to type in needs a placeholder, and a select does not', () => {
    for (const use of ['text-field', 'text-area']) {
      expect(codes(checkPage(named(use, { look: 'bare' })))).toEqual(['IR136']);
      expect(codes(checkPage(named(use, { look: 'bare' }, { placeholder: WORD })))).toEqual([]);
    }
    expect(codes(checkPage(named('select', { look: 'bare' })))).toEqual([]);
  });

  test('IR136: fullwidth needs a step, and boxes need digits and how many', () => {
    expect(codes(checkPage(named('text-field', { fullwidth: true })))).toEqual(['IR136']);
    expect(codes(checkPage(named('text-field', { fullwidth: true, maxwidth: 'regular' })))).toEqual([]);
    expect(codes(checkPage(named('text-field', { boxes: true })))).toEqual(['IR136', 'IR136']);
    const code = { boxes: true, digits: true, maxlength: 6, autocomplete: 'one-time-code' };
    expect(codes(checkPage(named('text-field', code, { invalid: WORD })))).toEqual([]);
    const many = checkPage(named('text-field', { ...code, maxlength: 13 }, { invalid: WORD }));
    expect(codes(many)).toEqual(['IR136']);
    expect(many[0]?.fix).toBe('Give "text-field" "maxlength: 1 to 12" as well, or take "boxes" off.');
    expect(codes(checkPage(named('text-field', { look: 'bare', labelunseen: true }, { placeholder: WORD })))).toEqual(['IR136']);
    expect(codes(checkPage(named('text-field', { ...code, labelplace: 'inside' }, { invalid: WORD })))).toEqual(['IR136']);
  });

  test('IR535: a size under 16px on a phone is warned of, and one from a size up is not', () => {
    const found = checkPage(named('select', { size: 'small' }));
    expect(found.map(one => [one.code, one.severity])).toEqual([['IR535', 'warning']]);
    expect(found[0]?.message).toContain('13px in brand "a"');
    expect(codes(checkPage(named('text-field', { size: 'lede md:small' })))).toEqual([]);
  });

  test('IR516: the line height of small words is a plain number of 1 or more', () => {
    for (const [value, said] of [['20px', ['IR516']], ['0.8', ['IR516']], ['1.43', []], ['initial', []]] as const) expect([value, codes(set(undefined, { '--small-leading': value }))]).toEqual([value, [...said]]);
  });
});
