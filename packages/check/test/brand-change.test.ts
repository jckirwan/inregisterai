/**
 * A change that only sets values of a brand runs the rules that read brands, and uses again what the others found. The answer
 * must be the one a whole check gives, so what each rule reads is watched here, and both ways are compared.
 */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { RULES, applyOverlay, check, checkByRule } from '../src/index.ts';
import type { Overlay } from '../src/index.ts';
import { SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT * 3);

const brand = (settings: Record<string, string>, id = 'a'): Definition => applyOverlay(SAMPLE, { brands: { [id]: settings } } as Overlay, '(registered)');

/** The parts of a definition that differ after values of a brand are set. */
const CHANGED = Object.keys(SAMPLE).filter(part => JSON.stringify(brand({ '--palette-blue': '#7a1fa2', '--radius-control': '3px' })[part as keyof Definition]) !== JSON.stringify(SAMPLE[part as keyof Definition]));

describe('a change of brand values only', () => {
  test('changes the brands, and nothing a rule reads elsewhere', () => {
    expect(CHANGED).toContain('brands');
    expect(CHANGED.filter(part => !['brands', 'filled'].includes(part))).toEqual([]);
  });

  test('every rule that reads what a brand sets says so', () => {
    const quiet = RULES.filter(rule => rule.readsBrands !== true).filter(rule => {
      let read = false;
      const watched = {} as Record<string, unknown>;
      for (const [part, value] of Object.entries(SAMPLE)) {
        Object.defineProperty(watched, part, { enumerable: true, get: () => ((read ||= ['brands', 'filled', 'sides'].includes(part)), value) });
      }
      rule.run(watched as unknown as Definition);
      return read;
    });
    expect(quiet.map(rule => rule.run.name)).toEqual([]);
    expect(RULES.some(rule => rule.readsBrands !== true)).toBe(true);
  });

  const changes: readonly [string, Definition][] = [
    ['a colour that passes', brand({ '--palette-blue': '#1d4ed8' })],
    ['a colour too pale to read', brand({ '--palette-blue': '#fdf6b2' })],
    ['a value that is no colour', brand({ '--color-surface': 'url(x)' })],
    ['a setting that points nowhere', brand({ '--color-text': 'var(--nowhere)' })],
    ['a font nothing holds', brand({ '--font-body': 'Nothing, serif' })],
    ['a size out of its span', brand({ '--tap-min': '2px' }, 'b')],
    ['another brand', brand({ '--color-action': '#ffffff' }, 'c')],
  ];
  const before = checkByRule(SAMPLE);
  for (const [what, changed] of changes) {
    test(`says what a whole check says: ${what}`, () => {
      expect(checkByRule(changed, { brandsChangedSince: before }).problems).toEqual(check(changed));
    });
  }

  test('keeps the older problems of the rules it does not run', () => {
    const broken = (definition: Definition): Definition => ({ ...definition, words: { ...definition.words, es: {} } });
    const had = checkByRule(broken(SAMPLE));
    expect(had.problems.length).toBeGreaterThan(0);
    const changed = broken(brand({ '--palette-blue': '#fdf6b2' }));
    expect(checkByRule(changed, { brandsChangedSince: had }).problems).toEqual(check(changed));
  });
});
