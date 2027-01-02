import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { summarize } from '../src/index.ts';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function brand(d: Mutable<Definition>, id: string): Record<string, string> {
  const tokens = d.brands[id];
  if (tokens === undefined) throw new Error(`no brand ${id}`);
  return tokens;
}

describe('a data colour too pale to be a shape (#375)', () => {
  test('IR505: still refused, and the fix says what a brand does instead', () => {
    const problem = checkWith(d => Object.assign(brand(d, 'a'), { '--data-2': '#FFD666' })).find(one => one.where === 'brands/a.css: --data-2 on --color-surface');
    expect(problem?.code).toBe('IR505');
    expect(problem?.fix).toContain('darker step');
    expect(problem?.fix).toContain('"outline": "strong"');
  });
});

describe('the page backdrop (#132)', () => {
  const set = (id: string, settings: Readonly<Record<string, string>>) => checkWith(d => Object.assign(brand(d, id), settings));

  test('off by default: every layer is transparent, so a brand with no backdrop is measured as before', () => {
    expect(codes(set('b', {}))).toEqual([]);
  });

  test('a see-through brand colour, a place and a size are accepted in every form the frame can draw', () => {
    const ok = { '--page-backdrop-3': 'color-mix(in srgb, var(--color-accent) 3%, transparent)', '--page-backdrop-3-at': 'right top', '--page-backdrop-3-size': '40rem' };
    expect(codes(set('c', ok))).toEqual([]);
    expect(codes(set('c', { '--page-backdrop-2': 'rgb(201 164 92 / 0.04)', '--page-backdrop-2-at': '20% -10rem', '--page-backdrop-2-size': '70vw 30rem' }))).toEqual([]);
  });

  test('IR518: a layer that is not one colour, a place that is not a position, or a size that is not a size', () => {
    for (const [name, value] of [
      ['--page-backdrop-1', '40rem'],
      ['--page-backdrop-1', 'color-mix(in oklab, red, blue)'],
      ['--page-backdrop-1', 'currentColor'],
      ['--page-backdrop-2-at', 'middle'],
      ['--page-backdrop-2-at', '10% 20% 30%'],
      ['--page-backdrop-3-size', '50%'],
      ['--page-backdrop-3-size', '-4rem 2rem'],
    ] as const) {
      const problems = set('c', { [name]: value });
      expect(codes(problems)).toEqual(['IR518']);
      expect(problems[0]?.where).toBe(`brands/c.css: ${name}`);
    }
  });

  test('IR505: every floor on the page is measured again where the glows are strongest, all of them laid over the page', () => {
    // Each glow on its own leaves accent words readable; together they do not.
    const one = { '--page-backdrop-1': 'color-mix(in srgb, var(--palette-blue) 6%, transparent)' };
    expect(codes(set('a', { ...one, '--page-backdrop-2': 'transparent' }))).toEqual([]);
    const problems = set('a', { ...one, '--page-backdrop-2': 'color-mix(in srgb, var(--color-accent) 6%, transparent)' });
    expect(codes(problems)).toContain('IR505');
    expect(problems.find(problem => problem.message.includes('--color-accent'))?.message).toContain('"--page-backdrop-1" and "--page-backdrop-2" over "--color-surface"');
  });

  test('a backdrop in a dark brand is held the same way', () => {
    const problems = set('c', { '--page-backdrop-1': 'color-mix(in srgb, var(--palette-cream) 40%, transparent)' });
    expect(codes(problems)).toContain('IR505');
    expect(problems[0]?.where).toContain('on --page-backdrop-1');
  });
});

test('letter smoothing takes auto or antialiased and nothing else (IR536)', () => {
  const told = (value: string) => codes(checkWith(d => { brand(d, 'a')['--letter-smoothing'] = value; }));
  expect(told('auto')).toEqual([]);
  expect(told('antialiased')).toEqual([]);
  for (const value of ['grayscale', 'none']) expect(told(value)).toContain('IR536');
  // A value that holds more than one is refused before its name is read.
  expect(told('antialiased; color: red')).toContain('IR514');
});

describe('font-synthesis is a value the stylesheet can write (IR517)', () => {
  test('refuses a word font-synthesis does not know', () => {
    const problems = checkWith(d => { brand(d, 'a')['--font-synthesis'] = 'bold'; });
    expect(codes(problems)).toContain('IR517');
    expect(problems.find(p => p.code === 'IR517')?.where).toBe('brands/a.css: --font-synthesis');
  });

  test('allows auto, none and a list of the four parts', () => {
    for (const value of ['auto', 'none', 'weight', 'style weight', 'weight style small-caps position']) {
      expect(codes(checkWith(d => { brand(d, 'a')['--font-synthesis'] = value; }))).not.toContain('IR517');
    }
  });
});

describe('brand values hold no CSS punctuation (IR514)', () => {
  const UNSAFE = ['#fff; } body{display:none}', 'red }', '{', '<b>', 'a /* b', 'a */ b', 'a\\b', 'a\nb', 'a\u0007b', '@import "x"', 'URL(x)', 'Expression(1)', 'image-set("a.png" 1x)', '-webkit-image-set("a.png" 1x)', 'src("a.png")', 'image("a.png")', 'cross-fade(red, blue)', 'element(#x)', 'linear-gradient(red, blue)', 'a"b', "it's", '"Inter, serif', 'calc(1px', 'calc(1px))', ')', 'rgb(0 0 0]', '[a', 'calc(var(--a)'];
  for (const value of UNSAFE) {
    test(`refuses ${JSON.stringify(value)}`, () => {
      const problems = checkWith(d => {
        brand(d, 'a')['--color-surface'] = value;
      });
      expect(codes(problems)).toContain('IR514');
      expect(problems.find(p => p.code === 'IR514')?.fix).toBeString();
    });
  }

  test('names the function that is not allowed', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--color-surface'] = 'image-set("a.png" 1x)';
    });
    expect(problems.find(p => p.code === 'IR514')?.message).toContain('"image-set("');
  });

  test('allows the plain functions and balanced quotes', () => {
    for (const value of ['rgb(0 0 0 / 50%)', 'oklch(60% 0.1 200)', 'color-mix(in srgb, red 50%, blue)', 'calc(var(--a) * 2)', 'clamp(1rem, 2vw, 3rem)', 'min(1px, 2px)', 'cubic-bezier(0.2, 0, 0, 1)', 'steps(4, end)', '"Inter", \'Helvetica Neue\', system-ui, sans-serif']) {
      expect(codes(checkWith(d => { brand(d, 'a')['--probe'] = value; brand(d, 'b')['--probe'] = value; brand(d, 'c')['--probe'] = value; }))).not.toContain('IR514');
    }
  });

  test('refuses a setting name that is not a setting name', () => {
    expect(codes(checkWith(d => { brand(d, 'a')['--x; y'] = '1'; }))).toContain('IR514');
  });

  test('refuses an unsafe value in the shared file', () => {
    expect(codes(checkWith(d => { d.sharedTokens['--x'] = 'a; b'; }))).toContain('IR514');
  });

  test('the sample brands, shared settings and quoted font stacks still pass', () => {
    expect(codes(checkWith(() => {}))).not.toContain('IR514');
    expect(codes(checkWith(d => { brand(d, 'a')['--font-body'] = '"Inter", system-ui, sans-serif'; }))).not.toContain('IR514');
  });
});

describe('scale step names (IR515)', () => {
  test('refuses a step that is not plain', () => {
    const problems = checkWith(d => {
      const space = d.scales['space'];
      if (space === undefined) throw new Error('no space scale');
      space.steps = [...space.steps, '9 } x'];
    });
    expect(codes(problems)).toContain('IR515');
  });

  test('the sample scales pass', () => {
    expect(codes(checkWith(() => {}))).not.toContain('IR515');
  });
});

describe('brands', () => {
  test('IR501 a brand does not set something the others set', () => {
    const problems = checkWith(d => {
      delete brand(d, 'b')['--button-size'];
    });
    // The compact button's words read the button size by default, so a brand without it names that too (IR503).
    expect(problems.map(p => [p.code, p.where])).toEqual([['IR501', 'brands/b.css'], ['IR503', 'brands/b.css: --button-size-compact']]);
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
      brand(d, 'a')['--button-text'] = 'color-mix(in oklab, red, blue)';
    });
    expect(problems.map(p => [p.code, p.severity])).toEqual([['IR506', 'warning']]);
    expect(problems[0]?.message).toContain('"color-mix(in oklab, red, blue)"');
    expect(summarize(problems).passed).toBe(true);
  });

  test('a var() with a fallback is left over, and is reported as unmeasurable', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--button-text'] = 'var(--nothing, #fff)';
    });
    expect(codes(problems)).toEqual(['IR506']);
  });

  describe('floors measure every colour format', () => {
    const cases: Array<[string, string]> = [
      ['rgb', 'rgb(255 255 255)'],
      ['rgba', 'rgba(255, 255, 255, 1)'],
      ['hsl', 'hsl(0 0% 100%)'],
      ['oklch', 'oklch(100% 0 0)'],
      ['oklab', 'oklab(1 0 0)'],
      ['a colour name', 'white'],
      ['hex with alpha', '#ffffffff'],
    ];
    for (const [format, value] of cases) {
      test(`${format} white text is refused like #fff on brand b's pink button`, () => {
        const problems = checkWith(d => {
          brand(d, 'b')['--button-text'] = value;
        });
        expect(codes(problems)).toEqual(['IR505']);
        expect(problems[0]?.message).toContain('4.46');
      });
    }

    test('a var() chain into a palette setting in another format is followed', () => {
      const problems = checkWith(d => {
        brand(d, 'b')['--palette-white'] = 'oklch(100% 0 0)';
        brand(d, 'b')['--button-text'] = 'var(--palette-white)';
      });
      expect(codes(problems)).toEqual(['IR505']);
    });

    test('a readable colour in another format passes', () => {
      const problems = checkWith(d => {
        brand(d, 'a')['--button-text'] = 'oklch(100% 0 0)';
        brand(d, 'a')['--button-surface'] = 'hsl(0 0% 0%)';
      });
      expect(problems).toEqual([]);
    });
  });

  test('a settings circle in a floor is reported with IR504, not skipped', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--button-text'] = 'var(--button-surface)';
      brand(d, 'a')['--button-surface'] = 'var(--button-text)';
    });
    expect(codes(problems)).toContain('IR504');
    expect(codes(problems)).toContain('IR507');
  });

  test('see-through text is laid over its surface before it is measured', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--button-text'] = 'rgb(255 255 255 / 10%)';
    });
    expect(codes(problems)).toEqual(['IR505']);
  });

  test('a see-through surface is laid over the page colour before it is measured', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--button-surface'] = 'rgb(0 0 0 / 0%)';
      brand(d, 'a')['--button-text'] = '#ffffff';
    });
    expect(codes(problems)).toEqual(['IR505']);
  });

  test('IR509, not IR505, for words drawn in a see-through page colour: there is nothing solid to measure (#340)', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--color-surface'] = 'rgb(255 255 255 / 50%)';
    });
    expect(problems.filter(p => p.where.includes('--button-success-text on --button-success-surface')).map(p => p.code)).toEqual(['IR509']);
  });

  test('IR509 a see-through page colour cannot be measured, and is a warning', () => {
    const problems = checkWith(d => {
      brand(d, 'a')['--color-surface'] = 'rgb(255 255 255 / 50%)';
    });
    expect(problems.every(p => p.code === 'IR509' && p.severity === 'warning')).toBe(true);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0]?.fix).toContain('solid colour');
  });

  test('IR507 a floor names a setting a brand does not have', () => {
    const problems = checkWith(d => {
      d.floors.push({ text: '--link-text', on: '--color-surface', min: 4.5, why: 'Links must be readable.' });
    });
    expect(codes(problems)).toEqual(['IR507', 'IR507', 'IR507']);
  });
});

test('a focus ring is never told to stand over its control, or further off than it has room (IR536)', () => {
  const told = (value: string) => codes(checkWith(d => { brand(d, 'a')['--focus-ring-offset'] = value; }));
  for (const value of ['0px', '2px', '4px']) expect(told(value)).toEqual([]);
  for (const value of ['-2px', '12px']) expect(told(value)).not.toEqual([]);
});
