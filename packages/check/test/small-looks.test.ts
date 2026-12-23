import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const set = (settings: Readonly<Record<string, string>>) =>
  checkWith(d => {
    Object.assign((d as Mutable<Definition>).brands['a'] ?? {}, settings);
  });

/** Puts nodes on a page of the sample. */
const onPage = (...nodes: readonly CompositionNode[]) =>
  checkWith(d => {
    const page = (d as Mutable<Definition>).entries['atoms-page'];
    (page?.composition as CompositionNode[]).push(...nodes);
  });

const label = (field: string): CompositionNode => ({ use: 'field-label', props: { for: field }, text: { text: { $word: 'plans.choose' } } });
const node = (use: string, props: Record<string, string>): CompositionNode => ({ use, props, text: { label: { $word: 'plans.choose' } } });

describe('a button named by a label above it (#369)', () => {
  test('a button or a menu with a field and its label passes', () => {
    expect(codes(onPage(label('sort-a'), node('button', { field: 'sort-a' })))).toEqual([]);
    expect(codes(onPage(label('sort-b'), node('menu', { field: 'sort-b' })))).toEqual([]);
  });

  test('IR118 a field on a button or a menu with no label', () => {
    for (const use of ['button', 'menu']) {
      const found = onPage(node(use, { field: 'sort' }));
      expect(codes(found)).toEqual(['IR118']);
      expect(found[0]?.message).toContain('points at nothing');
    }
  });

  test('IR117 a label that points at no field', () => {
    expect(codes(onPage(label('nothing'), node('button', {})))).toEqual(['IR117']);
  });
});

describe('the resting fill of a toggle button, the chosen weight and the reason place (#369)', () => {
  test('a readable fill passes, and each setting has its default in every sample brand', () => {
    expect(codes(set({ '--toggle-surface': '#fdfdfd', '--reason-place': 'beside', '--chosen-weight': '500' }))).toEqual([]);
    checkWith(d => {
      for (const brand of Object.values(d.brands)) expect([brand['--toggle-surface'], brand['--chosen-weight'], brand['--reason-place']]).toEqual(['initial', 'initial', 'below']);
    });
  });

  test('IR505 words lost on the resting fill, and under a pointer on it', () => {
    expect(set({ '--toggle-surface': '#101418' }).map(problem => problem.where)).toContain('brands/a.css: --color-text on --toggle-surface');
    const hover = set({ '--toggle-surface': '#767676', '--toggle-hover-tint': '8%' }).map(problem => problem.where);
    expect(hover).toContain('brands/a.css: --color-text on a toggle button under a pointer on --toggle-surface');
  });

  test('IR529 a place that is not below or beside', () => {
    expect(codes(set({ '--reason-place': 'inline' }))).toEqual(['IR529']);
  });
});
