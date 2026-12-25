import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { checkPage, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A field's own `look`, held to the floors every field is held to. */
const set = (look: string | undefined, settings: Readonly<Record<string, string>>) =>
  checkWith((d: Mutable<Definition>) => {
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
