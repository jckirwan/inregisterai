import { describe, expect, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { addPage, checkWith, codes } from './helpers.ts';
import type { Mutable } from './helpers.ts';

const badge: CompositionNode = { use: 'badge', text: { label: { $word: 'nav.pricing' } } };
const section = (brand: unknown): CompositionNode => ({ use: 'brand-section', props: { brand } as Record<string, unknown>, slots: { body: [badge] } });

/** Adds brand `id` to the sample: a copy of `from` with `changes` laid over it, listed last. */
function addBrand(definition: Mutable<Definition>, id: string, from: string, changes: Readonly<Record<string, string>>): void {
  definition.brands[id] = { ...definition.brands[from], ...changes };
  definition.manifest.brands = [...definition.manifest.brands, id];
  definition.manifest.brandNames = { ...definition.manifest.brandNames, [id]: id };
}

describe('a brand is a whole look, never one per part (0058)', () => {
  test('the sample passes: its brand sections show whole brands, far from each other', () => {
    expect(checkWith(() => {}).filter(problem => problem.code === 'IR240')).toEqual([]);
  });

  test('IR240 a brand-section names a near copy of another brand', () => {
    const found = checkWith(definition => {
      addBrand(definition, 'chip', 'a', { '--radius-control': '999px' });
      addPage(definition, [section('chip')]);
    });
    expect(codes(found)).toEqual(['IR240']);
    expect(found[0]?.severity).toBe('warning');
    expect(found[0]?.message).toMatch(/^"brand-section" puts a part in brand "chip", which differs from brand "a" in only 1 of its \d+ settings\. A brand is a whole look a site chooses, not a way to restyle one part\.$/);
    expect(found[0]?.where).toBe('pages/test.json: composition[0].slots.main[0]');
    expect(found[0]?.fix).toContain('record it as a gap');
  });

  test('it is said once for a brand used in many places', () => {
    const found = checkWith(definition => {
      addBrand(definition, 'chip', 'a', { '--radius-control': '999px' });
      addPage(definition, [section('chip'), section('chip'), section('chip')]);
    });
    expect(codes(found)).toEqual(['IR240']);
  });

  test('a near copy chosen for a whole site, never put round a part, is left alone', () => {
    expect(codes(checkWith(definition => addBrand(definition, 'chip', 'a', { '--radius-control': '999px' })))).toEqual([]);
  });

  test('the default brand, and a brand listed before its copy, are never the copy', () => {
    const found = checkWith(definition => {
      addBrand(definition, 'chip', 'b', { '--radius-control': '999px' });
      addPage(definition, [section('a'), section('b')]);
    });
    expect(codes(found)).toEqual([]);
  });

  test('a brand that differs in one in ten of its settings or more is a whole look', () => {
    const found = checkWith(definition => {
      const names = Object.keys(definition.brands['a'] ?? {});
      const changes = Object.fromEntries(names.slice(0, Math.ceil(names.length / 10)).map(name => [name, `var(--${name.slice(2)}-x)`]));
      addBrand(definition, 'chip', 'a', changes);
      addPage(definition, [section('chip')]);
    });
    expect(codes(found).filter(code => code === 'IR240')).toEqual([]);
  });

  test('a bound brand is passed over', () => {
    const found = checkWith(definition => {
      addBrand(definition, 'chip', 'a', { '--radius-control': '999px' });
      addPage(definition, [section({ $bind: 'state.session.brand' })]);
    });
    expect(codes(found).filter(code => code === 'IR240')).toEqual([]);
  });
});
