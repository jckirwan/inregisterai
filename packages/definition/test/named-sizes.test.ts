import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { heldKinds, loadDefinition, mergeScales } from '../src/index.ts';
import { scaleRules } from '../../generate/src/web.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const own = mergeScales({ scales: SAMPLE.scales }, { scales: { controlsize: { steps: ['xl'], after: { xl: 'large' } } as never } });

describe('named steps on every size (0206)', () => {
  test('a step whose name starts with a digit has its class', () => {
    for (const step of ['2xl', '3xl', '4xl']) expect(scaleRules(SAMPLE)).toContain(`.ir-boxwidth-${step}{--ir-box-width:var(--extent-${step})}`);
  });

  test('the new box settings have classes', () => {
    const css = scaleRules(SAMPLE);
    expect(css).toContain('.ir-leastwidth-lg{--ir-least-width:var(--extent-lg)}');
    expect(css).toContain('.ir-leastcolumn-narrow{--ir-least-column:var(--column-narrow)}');
  });

  test("a controlsize step a site adds takes the small step's other sizes until the brand says its own", () => {
    const css = scaleRules({ ...SAMPLE, scales: own.scales });
    expect(css).toContain('--button-padding-inline:var(--controlsize-padding-xl,var(--controlsize-padding-small))');
    const held = heldKinds({ ...SAMPLE, scales: own.scales });
    expect(held.get('--controlsize-text-xl')).toEqual(held.get('--controlsize-text-small'));
  });
});
