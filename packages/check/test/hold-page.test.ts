import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function brand(d: Mutable<Definition>, id: string): Record<string, string> {
  const tokens = d.brands[id];
  if (tokens === undefined) throw new Error(`no brand ${id}`);
  return tokens;
}

describe('the settings that hold the page take only hold or free (#280)', () => {
  test('every box that holds the page has its own setting, hold by default', () => {
    expect(SAMPLE.optionalSettings['--menu-hold-page']?.default).toBe('hold');
    expect(SAMPLE.optionalSettings['--select-hold-page']?.default).toBe('hold');
    expect(SAMPLE.behaviours?.['hold-page']?.reads['setting']).toMatchObject({ type: 'string', required: true, enum: ['menu', 'select', 'popover'] });
    expect(SAMPLE.optionalSettings['--popover-hold-page']?.default).toBe('hold');
  });

  test('a word that is not hold or free is refused, in a brand and in the shared settings (IR525)', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--menu-hold-page'] = 'freee';
      brand(d, 'b')['--select-hold-page'] = 'none';
    });
    expect(problems.map(one => one.code)).toEqual(['IR525', 'IR525']);
    expect(problems[0]?.message).toBe('In brand "a", "--menu-hold-page" is "freee", which is not hold or free, so the page would be held without anyone choosing it.');
    expect(problems[0]?.where).toBe('brands/a.css: --menu-hold-page');
    expect(problems[0]?.fix).toContain('free');
    expect(checkWith(d => void ((d.sharedTokens as Record<string, string>)['--menu-hold-page'] = 'Free')).map(one => one.code)).toEqual(['IR525']);
  });

  test('hold and free pass, with room around them', () => {
    expect(checkWith(d => {
      brand(d, 'a')['--menu-hold-page'] = ' free ';
      brand(d, 'b')['--select-hold-page'] = 'hold';
    })).toEqual([]);
  });

  test('a box that holds the page must name its setting (IR151)', () => {
    const problems = checkWith(d => {
      const entries = d.entries as unknown as Record<string, unknown>;
      entries['menu'] = JSON.parse(JSON.stringify(entries['menu']).replace('"active":{"$bind":"local.open"},"setting":"menu"', '"active":{"$bind":"local.open"}'));
    });
    expect(problems.some(one => one.code === 'IR151' && one.message.includes('setting'))).toBe(true);
  });
});
