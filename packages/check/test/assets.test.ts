import { describe, expect, test } from 'bun:test';
import type { CompositionNode, IconSet } from '@inregister/definition';
import { SAMPLE, checkPage, checkWith, codes } from './helpers.ts';
import type { Mutable } from './helpers.ts';

function iconNode(name: unknown): CompositionNode {
  return { use: 'icon', props: { name } };
}

/** The sample with a new icon set, a copy of Material changed by the test. */
function withSet(name: string, change: (set: Mutable<IconSet>) => void) {
  return checkWith(d => {
    const set = structuredClone(SAMPLE.iconSets.material) as Mutable<IconSet>;
    set.name = name;
    set.file = `assets/${name}.json`;
    change(set);
    d.iconSets[name] = set;
  });
}

describe('assets', () => {
  test('the sample raises nothing, and the base set passes IR801', () => {
    expect(checkWith(() => {})).toEqual([]);
    expect(Object.keys(SAMPLE.iconSets.lucide?.icons ?? {}).length).toBeGreaterThan(2000);
  });

  test('IR801 refuses a script element', () => {
    const problems = withSet('shady', set => {
      set.icons.close = [['script', {}]];
    });
    expect(codes(problems)).toEqual(['IR801']);
    expect(problems[0]?.where).toBe('assets/shady.json: icons.close');
    expect(problems[0]?.message).toContain('"script"');
  });

  test('IR801 refuses an event attribute', () => {
    const problems = withSet('shady', set => {
      set.icons.close = [['path', { d: 'M0 0', onload: 'x' }]];
    });
    expect(codes(problems)).toEqual(['IR801']);
  });

  test('IR801 refuses url in a value', () => {
    const problems = withSet('shady', set => {
      set.icons.close = [['path', { d: 'url(#x)' }]];
    });
    expect(codes(problems)).toEqual(['IR801']);
  });

  test('IR801 refuses a value with a character outside the list', () => {
    const problems = withSet('shady', set => {
      set.icons.close = [['path', { d: 'M0 0;<' }]];
    });
    expect(codes(problems)).toEqual(['IR801']);
  });

  test('IR801 allows fill only as currentColor', () => {
    expect(
      withSet('fine', set => {
        set.icons.close = [['path', { d: 'M0 0', fill: 'currentColor' }]];
      }),
    ).toEqual([]);
    const problems = withSet('shady', set => {
      set.icons.close = [['path', { d: 'M0 0', fill: 'red' }]];
    });
    expect(codes(problems)).toEqual(['IR801']);
  });

  test('IR802 a brand names a set that is not registered', () => {
    const problems = checkWith(d => {
      (d.brands.b as Record<string, string>)['--icon-set'] = 'nowhere';
    });
    expect(codes(problems)).toEqual(['IR802']);
    expect(problems[0]?.where).toBe('brands/b.css');
    expect(problems[0]?.message).toContain('"nowhere"');
    expect(problems[0]?.fix).toContain('"lucide" and "material"');
  });

  test('IR803 names the icon, the brand and the set', () => {
    const problems = checkPage([iconNode('rocket')]);
    expect(codes(problems)).toEqual(['IR803']);
    expect(problems[0]?.message).toContain('"rocket"');
    expect(problems[0]?.message).toContain('"b"');
    expect(problems[0]?.message).toContain('"material"');
    expect(problems[0]?.where).toBe('pages/test.json');
  });

  test('IR803 suggests the nearest names the set has', () => {
    const problems = checkPage([iconNode('serch')]);
    expect(codes(problems)).toContain('IR803');
    expect(problems.find(problem => problem.code === 'IR803')?.fix).toContain('"search"');
  });

  test('IR803 an old name and a pinned name that exists are fine', () => {
    expect(checkPage([iconNode('add'), iconNode('star'), iconNode('lucide:rocket')])).toEqual([]);
  });

  test('IR803 and IR804 a built-in property name is not an icon or a set', () => {
    expect(codes(checkPage([iconNode('constructor')]))).toContain('IR803');
    expect(codes(checkPage([iconNode('__proto__')]))).toContain('IR803');
    expect(codes(checkPage([iconNode('constructor:x')]))).toEqual(['IR804']);
    expect(codes(checkPage([iconNode('material:toString')]))).toEqual(['IR804']);
  });

  test('IR804 a pin to a set that is not registered', () => {
    const problems = checkPage([iconNode('nowhere:star')]);
    expect(codes(problems)).toEqual(['IR804']);
    expect(problems[0]?.message).toContain('"nowhere"');
  });

  test('IR804 a pin to a set that lacks the icon', () => {
    const problems = checkPage([iconNode('material:rocket')]);
    expect(codes(problems)).toEqual(['IR804']);
    expect(problems[0]?.message).toContain('"rocket"');
  });

  test('IR805 a brand set lacks an icon the blocks draw', () => {
    const problems = checkWith(d => {
      const set = d.iconSets.material as Mutable<IconSet>;
      delete set.icons.close;
    });
    expect(codes(problems)).toContain('IR805');
    const found = problems.find(problem => problem.code === 'IR805');
    expect(found?.where).toBe('brands/b.css');
    expect(found?.message).toContain('"close"');
  });

  test('IR806 refuses a bound icon', () => {
    const problems = checkPage([iconNode({ $bind: 'props.icon' })]);
    expect(codes(problems)).toContain('IR806');
    expect(problems.find(problem => problem.code === 'IR806')?.fix).toContain('when');
  });

  test('IR807 an alias points at an icon the set does not have', () => {
    const problems = checkWith(d => {
      const set = d.iconSets.material as Mutable<IconSet>;
      set.aliases = { ...set.aliases, sparkle: 'sparkles_gone' };
    });
    expect(codes(problems)).toEqual(['IR807']);
    expect(problems[0]?.where).toBe('assets/material.json: aliases.sparkle');
  });
});
