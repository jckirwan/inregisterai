import { describe, expect, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { looksNotAsked } from '../src/asked-floors.ts';
import { addPage, checkWith, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

/** The sample with no page of its own, so a look is asked for only where a test says so. */
function bare(definition: Mutable<Definition>): void {
  for (const [name, entry] of Object.entries(definition.entries)) if (entry.kind !== 'coded') delete definition.entries[name];
  definition.variants = {};
}

const asked = (nodes: readonly CompositionNode[], change: (definition: Mutable<Definition>) => void = () => undefined): ReadonlySet<string> => {
  const definition = structuredClone(SAMPLE) as Mutable<Definition>;
  bare(definition);
  addPage(definition, nodes);
  change(definition);
  return looksNotAsked(definition as Definition);
};
const use = (atom: string, props: Record<string, unknown> = {}): CompositionNode => ({ use: atom, props }) as CompositionNode;

describe('a look nothing can draw', () => {
  test('is not asked for by a page without it', () => {
    const left = asked([use('disclosure', { look: 'plain' }), use('code-sample')]);
    for (const setting of ['--watermark-ink', '--disclosure-filled-surface', '--disclosure-nested-surface', '--code-comment', '--code-keyword']) expect(left.has(setting)).toBe(true);
  });

  test.each([
    ['a watermark', use('watermark'), '--watermark-ink'],
    ['a filled disclosure', use('disclosure', { look: 'filled' }), '--disclosure-filled-surface'],
    ['a nested disclosure', use('disclosure', { look: 'nested' }), '--disclosure-nested-surface'],
    ['a look from a value', use('disclosure', { look: { $bind: 'state.look' } }), '--disclosure-filled-surface'],
    ['a coloured code sample', use('code-sample', { language: 'css' }), '--code-keyword'],
    ['numbered lines', use('code-sample', { linenumbers: true }), '--code-comment'],
    ['rich text, which may hold code', use('rich-text'), '--code-comment'],
    ['one deep in a slot', { use: 'stack', slots: { default: [use('watermark')] } } as unknown as CompositionNode, '--watermark-ink'],
  ] as const)('is asked for by %s', (_what, node, setting) => {
    expect(asked([node]).has(setting)).toBe(false);
  });

  test('is asked for by a variant', () => {
    const left = asked([], definition => {
      definition.variants = { folds: { block: 'disclosure', variants: { soft: { settings: { look: 'filled' } } } } } as unknown as NonNullable<Mutable<Definition>['variants']>;
    });
    expect(left.has('--disclosure-filled-surface')).toBe(false);
  });
});

describe('a brand whose quiet grey only just reads on the page', () => {
  const quiet = (nodes: readonly CompositionNode[], own: Record<string, string> = {}): readonly string[] =>
    checkWith(definition => {
      bare(definition);
      addPage(definition, nodes);
      const brand = definition.brands['a']!;
      Object.assign(brand, { '--color-surface': '#FFFFFF', '--highlight-surface': '#F5F5F5', '--color-muted': '#737373' }, own);
    })
      .filter(problem => problem.code === 'IR505' && problem.message.startsWith('In brand "a"') && /--(?:watermark-ink|code-comment)"/.test(problem.message))
      .map(problem => problem.message);

  test('is not refused for a look it does not draw', () => expect(quiet([])).toEqual([]), WHOLE_CHECK_LIMIT);
  test('is refused once a page draws it', () => expect(quiet([use('watermark'), use('code-sample', { linenumbers: true })]).length).toBeGreaterThan(1), WHOLE_CHECK_LIMIT);
  test('is refused for an ink it sets itself', () => expect(quiet([], { '--watermark-ink': '#777777' }).length).toBeGreaterThan(0), WHOLE_CHECK_LIMIT);
});
