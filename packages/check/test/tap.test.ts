import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { SAMPLE, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A button on a page, with the tap step it is given. */
const buttonWith = (tap: unknown): CompositionNode => ({ use: 'button', props: { tap }, text: { label: { $word: 'plans.choose' } } }) as unknown as CompositionNode;

/** Sets one brand's settings and returns the check's problems. */
function brandWith(id: string, settings: Readonly<Record<string, string | null>>): { codes: string[]; wheres: string[]; messages: string[] } {
  const problems = checkWith(d => {
    const tokens = d.brands[id] as Record<string, string>;
    for (const [name, value] of Object.entries(settings)) {
      if (value === null) delete tokens[name];
      else tokens[name] = value;
    }
  });
  return { codes: codes(problems), wheres: problems.map(problem => problem.where), messages: problems.map(problem => problem.message) };
}

describe('per-use tap steps (0029, 0024)', () => {
  test('the tap scale has compact and roomy, each a brand setting every sample brand sets', () => {
    expect(SAMPLE.scales['tap']?.steps).toEqual(['compact', 'roomy']);
    expect(SAMPLE.scales['tap']?.minPixels).toBe(24);
    for (const id of ['a', 'b', 'c']) {
      expect(SAMPLE.brands[id]?.['--tap-compact']).toBe('32px');
      expect(SAMPLE.brands[id]?.['--tap-roomy']).toBe('56px');
    }
  });

  test('every block that is pressed takes a tap step from the scale', () => {
    for (const name of ['button', 'icon-button', 'close-button', 'toggle-button', 'link', 'outside-link', 'skip-link', 'disclosure', 'text-field', 'select', 'text-area', 'number-field', 'date-field', 'time-field', 'file-field', 'colour-field', 'slider', 'checkbox', 'radio', 'combobox', 'segmented', 'tabs', 'menu', 'pagination']) {
      expect({ name, tap: SAMPLE.entries[name]?.props?.properties?.['tap'] }).toEqual({ name, tap: { scale: 'tap', enum: ['compact', 'roomy'] } });
    }
  });

  test('a button use may name a step, or none', () => {
    expect(codes(checkPage([buttonWith('roomy')]))).toEqual([]);
    expect(codes(checkPage([buttonWith('compact')]))).toEqual([]);
  });

  test('IR105: a step that is not on the scale is refused', () => {
    const problems = checkPage([buttonWith('huge')]);
    expect(codes(problems)).toEqual(['IR105']);
    expect(problems[0]?.where).toContain('props.tap');
    expect(problems[0]?.fix).toContain('Use one of the steps of the scale "tap": compact, roomy.');
  });

  test('IR136: one use that sets both density and tap is refused by a together rule on the card, and told to keep one', () => {
    const both = { use: 'button', props: { density: 'compact', tap: 'roomy' }, text: { label: { $word: 'plans.choose' } } } as unknown as CompositionNode;
    const problems = checkPage([both]);
    expect(codes(problems)).toEqual(['IR136']);
    expect(problems[0]?.where).toEndWith('.props.density');
    expect(problems[0]?.message).toContain('both "density" and "tap", which fight');
    expect(problems[0]?.message).toContain('the order of the CSS would decide');
    expect(problems[0]?.fix).toStartWith('Keep one of "density" and "tap"');
  });

  test('IR136: density alone, or tap alone, is fine', () => {
    const densityOnly = { use: 'button', props: { density: 'compact' }, text: { label: { $word: 'plans.choose' } } } as unknown as CompositionNode;
    expect(codes(checkPage([densityOnly]))).toEqual([]);
    expect(codes(checkPage([buttonWith('compact')]))).toEqual([]);
  });

  test('IR125: a typed-in size is refused, with the steps in the fix', () => {
    const problems = checkPage([buttonWith('48px')]);
    expect(codes(problems)).toEqual(['IR125']);
    expect(problems[0]?.fix).toContain('compact, roomy');
  });

  test('a brand may set any step at or above 24px', () => {
    expect(brandWith('b', { '--tap-compact': '24px', '--tap-roomy': '3.5rem' }).codes).toEqual([]);
    expect(brandWith('c', { '--tap-roomy': 'clamp(48px, 6vw, 64px)' }).codes).toEqual([]);
  });

  test('IR512: a step under 24px is refused, in the floor rule\'s words', () => {
    const found = brandWith('b', { '--tap-compact': '20px' });
    expect(found.codes).toEqual(['IR512']);
    expect(found.wheres).toEqual(['brands/b.css: --tap-compact']);
    expect(found.messages[0]).toContain('under 24px, the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)');
  });

  test('IR512: a step the check cannot read is refused', () => {
    const found = brandWith('a', { '--tap-roomy': 'calc(2vw + 40px)' });
    expect(found.codes).toEqual(['IR512']);
    expect(found.wheres).toEqual(['brands/a.css: --tap-roomy']);
  });

  test('IR501: a step a brand does not set is refused', () => {
    const found = brandWith('c', { '--tap-roomy': null });
    expect(new Set(found.codes)).toEqual(new Set(['IR501']));
    expect(found.messages).toContain('Brand "c" does not set "--tap-roomy", which the steps of the scale "tap" read.');
  });

  test('IR510: a roomy step smaller than the compact step is refused', () => {
    expect(brandWith('a', { '--tap-compact': '48px', '--tap-roomy': '40px' }).codes).toEqual(['IR510']);
  });
});
