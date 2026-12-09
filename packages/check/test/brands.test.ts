import { describe, expect, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { summarize } from '../src/index.ts';
import { checkWith, codes } from './helpers.ts';
import type { Mutable } from './helpers.ts';

function brand(d: Mutable<Definition>, id: string): Record<string, string> {
  const tokens = d.brands[id];
  if (tokens === undefined) throw new Error(`no brand ${id}`);
  return tokens;
}

describe('brands', () => {
  test('IR501 a brand does not set something the others set', () => {
    const problems = checkWith(d => {
      delete brand(d, 'b')['--button-size'];
    });
    expect(problems.map(p => [p.code, p.where])).toEqual([['IR501', 'brands/b.css']]);
    expect(problems[0]?.message).toContain('"--button-size"');
  });

  test('IR502 a brand sets something the others do not', () => {
    const problems = checkWith(d => {
      brand(d, 'c')['--button-glow'] = '0 0 4px gold';
    });
    expect(problems.map(p => [p.code, p.where])).toEqual([['IR502', 'brands/c.css']]);
  });

  test('a brand may have its own palette names', () => {
    const problems = checkWith(d => {
      brand(d, 'c')['--palette-gold'] = '#FFD700';
    });
    expect(problems).toEqual([]);
  });

  test('IR503 a setting points at something that is not set', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--card-top-color'] = 'var(--palette-teal)';
    });
    expect(codes(problems)).toEqual(['IR503']);
  });

  test('IR503 a setting may not point into another brand', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--card-top-color'] = 'var(--palette-pink)';
    });
    expect(codes(problems)).toEqual(['IR503']);
  });

  test('a setting may point at the shared file', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--button-size'] = 'var(--text-body)';
    });
    expect(problems).toEqual([]);
  });

  test('IR504 settings that point at each other in a circle', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--card-top-color'] = 'var(--badge-border-color)';
      brand(d, 'a')['--badge-border-color'] = 'var(--card-top-color)';
    });
    expect(codes(problems)).toEqual(['IR504', 'IR504']);
  });

  test('IR505 a floor is broken, and the message gives the measured value', () => {
    const problems = checkWith(d => {
      brand(d, 'b')['--button-text'] = 'var(--palette-white)';
    });
    expect(codes(problems)).toEqual(['IR505']);
    expect(problems[0]?.message).toContain('4.46');
    expect(problems[0]?.message).toContain('4.5');
  });

  test('IR506 a value that cannot be measured is a warning, and does not fail the check', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--button-text'] = 'rgb(255 255 255)';
    });
    expect(problems.map(p => [p.code, p.severity])).toEqual([['IR506', 'warning']]);
    expect(summarize(problems).passed).toBe(true);
  });

  test('IR507 a floor names a setting a brand does not have', () => {
    const problems = checkWith(d => {
      d.floors.push({ text: '--link-text', on: '--color-surface', min: 4.5, why: 'Links must be readable.' });
    });
    expect(codes(problems)).toEqual(['IR507', 'IR507', 'IR507']);
  });
});
