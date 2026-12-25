import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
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
