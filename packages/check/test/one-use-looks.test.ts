import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** The floors and rules of the looks one use may take (0275). */
const set = (settings: Readonly<Record<string, string>>, node?: object) =>
  checkWith((d: Mutable<Definition>) => {
    Object.assign(d.brands['a'] ?? {}, settings);
    if (node !== undefined) (d.entries as Record<string, unknown>)['probe'] = { name: 'probe', kind: 'composition', level: 'block', file: 'compositions/probe.json', purpose: 'x', props: {}, slots: [], composition: [node] };
  });

describe('a look for one use', () => {
  test('a pale rest line of an underlined field is refused', () => {
    expect(codes(set({ '--field-underline-line': '#9ca3af' }))).toContain('IR505');
  });

  test('a soft scrim too weak for its words is refused only where a page asks for it', () => {
    const weak = { '--wash-scrim-soft-strength': '30%' };
    expect(codes(set(weak))).not.toContain('IR505');
    expect(codes(set(weak, { use: 'stack', props: { wash: 'scrim', scrimstrength: 'soft' } }))).toContain('IR505');
  });

  test('a link drawn as a quiet button is held in a filled area as a button is', () => {
    const inside = { use: 'stack', props: { wash: 'secondary-solid' }, slots: { items: [{ use: 'outside-link', props: { href: 'https://example.org', look: 'button', emphasis: 'quiet' }, text: { label: 'x' } }] } };
    expect(codes(set({ '--button-quiet-surface': 'transparent', '--button-quiet-text': '#111111' }, inside))).toContain('IR528');
  });
});
