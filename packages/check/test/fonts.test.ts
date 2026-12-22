import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition, FontAsset } from '@inregister/definition';
import { SAMPLE, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const figtree = SAMPLE.fonts['figtree'] as FontAsset;

/** The sample plus a font made from Figtree's own files, changed by the test. */
function withFont(change: (font: Mutable<FontAsset>) => void, extra?: (d: Mutable<Definition>) => void) {
  // The asset is added for the rule under test and nothing uses it, so the unused warnings (IR830, IR831) are left out.
  return checkWith(d => {
    const font = structuredClone(figtree) as Mutable<FontAsset>;
    font.name = 'inter';
    font.family = 'Inter';
    font.file = 'assets/inter.json';
    change(font);
    d.fonts['inter'] = font;
    extra?.(d);
  }).filter(problem => problem.code !== 'IR830' && problem.code !== 'IR831');
}

const set = (target: object, key: string, value: unknown): void => {
  (target as Record<string, unknown>)[key] = value;
};

describe('fonts', () => {
  test('the sample raises nothing: no weight is missing, and no brand draws in a system font', () => {
    expect(checkWith(() => {})).toEqual([]);
  });

  // One test for each case, so each has the whole time limit to itself: a whole check runs for every case.
  const wrongShapes: ((font: Mutable<FontAsset>) => void)[] = [
    font => set(font, 'kind', 'icon-set'),
    font => set(font, 'family', ''),
    font => set(font, 'fallback', 'cursive'),
    font => set(font, 'display', 'block'),
    font => set(font, 'faces', []),
    font => set(font.faces[0] as object, 'weight', 'bold'),
    font => set(font.faces[0] as object, 'weight', '0 900'),
    font => set(font.faces[0] as object, 'weight', '900 100'),
    font => set(font.faces[0] as object, 'weight', '100 1001'),
    font => set(font.faces[0] as object, 'style', 'oblique'),
    font => set(font.faces[0] as object, 'file', 'nothex'),
    font => set(font, 'licence', ''),
  ];
  test.each(wrongShapes.map(change => [String(change).replace(/^\w+ => /, ''), change] as const))('IR811 refuses each wrong part of the shape: %s', (_, change) => {
    expect(codes(withFont(change))).toEqual(['IR811']);
  });

  // One test for each case, so each has the whole time limit to itself: a whole check runs for every case.
  const breakOuts: ((font: Mutable<FontAsset>) => void)[] = [
    font => set(font, 'family', 'Inter"; } body { display: none } @font-face { font-family: "x'),
    font => set(font, 'family', 'Inter, Arial'),
    font => set(font, 'family', '-Inter'),
    font => set(font.faces[0] as object, 'stretch', '62 125'),
    font => set(font.faces[0] as object, 'stretch', '62%; } body { display: none } @font-face { x: y'),
    font => set(font.faces[0] as object, 'stretch', 'wide'),
    font => set(font.faces[0] as object, 'unicodeRange', 'U+0-FF; } body { display: none } @font-face { font-family: x'),
    font => set(font.faces[0] as object, 'unicodeRange', 'U+0-FF,'),
    font => set(font.faces[0] as object, 'unicodeRange', 'U+1234567'),
    font => set(font.faces[0] as object, 'unicodeRange', 'U+4?5'),
    font => set(font.faces[0] as object, 'unicodeRange', '0-FF'),
    font => set(font.faces[0] as object, 'subset', 'latin; }'),
    font => set(font.faces[0] as object, 'subset', 'Latin'),
  ];
  test.each(breakOuts.map(change => [String(change).replace(/^\w+ => /, ''), change] as const))('IR811 refuses a family, stretch, range or subset that could break out of a font rule: %s', (_, change) => {
    expect(codes(withFont(change))).toEqual(['IR811']);
  });

  const realFonts: ((font: Mutable<FontAsset>) => void)[] = [
    font => set(font.faces[0] as object, 'stretch', '62.5% 125%'),
    font => set(font.faces[0] as object, 'stretch', '75%'),
    font => set(font.faces[0] as object, 'stretch', 'condensed'),
    font => set(font.faces[0] as object, 'unicodeRange', 'U+0000-00FF, U+0131, U+4??, U+25-2F'),
    font => set(font, 'family', 'Public Sans 4'),
    font => set(font, 'family', 'Big-Shoulders Display'),
  ];
  test.each(realFonts.map(change => [String(change).replace(/^\w+ => /, ''), change] as const))('IR811 takes the stretch, range and subset a real font file comes with: %s', (_, change) => {
    expect(withFont(change)).toEqual([]);
  });

  test('IR811 takes a single weight and a range within 1 to 1000', () => {
    expect(withFont(font => set(font.faces[0] as object, 'weight', '400'))).toEqual([]);
    expect(withFont(font => set(font.faces[0] as object, 'weight', '1 1000'))).toEqual([]);
  });

  test('IR812 refuses a face whose file is not stored', () => {
    const problems = withFont(font => set(font.faces[0] as object, 'file', 'a'.repeat(64)));
    expect(codes(problems)).toEqual(['IR812']);
    expect(problems[0]?.message).toContain('is not stored');
  });

  test('IR813 refuses a face whose file is not a font', () => {
    const problems = withFont(
    font => set(font.faces[0] as object, 'file', 'b'.repeat(64)),
      d => (d.assetFiles['b'.repeat(64)] = { path: `${SAMPLE.root}/inregister.json`, bytes: 1 }),
    );
    expect(codes(problems)).toEqual(['IR813']);
  });

  test('IR813 refuses a file that is missing from the disk', () => {
    const problems = withFont(
    font => set(font.faces[0] as object, 'file', 'c'.repeat(64)),
      d => (d.assetFiles['c'.repeat(64)] = { path: `${SAMPLE.root}/no-such-file.woff2`, bytes: 1 }),
    );
    expect(codes(problems)).toEqual(['IR813']);
  });

  test('a Latin-extended file, which has no plain letters to measure, is a font', () => {
    expect(figtree.faces.some(face => face.subset === 'latin-ext')).toBe(true);
    expect(checkWith(() => {})).toEqual([]);
  });

  test('IR814 refuses two fonts with one family', () => {
    const problems = withFont(font => set(font, 'family', 'Figtree'));
    expect(codes(problems)).toEqual(['IR814']);
    expect(problems[0]?.message).toContain('"Figtree"');
  });

  test('a broken font does not switch off the rules for the others', () => {
    const problems = withFont(
    font => set(font, 'faces', []),
      d => {
        const other = structuredClone(figtree) as Mutable<FontAsset>;
        other.name = 'other';
        other.family = 'Other';
        set(other.faces[0] as object, 'file', 'a'.repeat(64));
        d.fonts['other'] = other;
      },
    );
    expect(codes(problems)).toEqual(['IR811', 'IR812']);
  });

  test('IR815 warns when a heading weight is outside its font', () => {
    const problems = checkWith(d => set(d.brands['a'] as object, '--heading-weight', '950'));
    expect(codes(problems)).toEqual(['IR815']);
    expect(problems[0]?.severity).toBe('warning');
    expect(problems[0]?.message).toContain('"archivo"');
  });

  test('IR815 warns when bold text is outside the body font', () => {
    const problems = checkWith(d => {
      const font = d.fonts['figtree'] as Mutable<FontAsset>;
      for (const face of font.faces) set(face, 'weight', '300 600');
    });
    expect(codes(problems)).toEqual(['IR815']);
    expect(problems[0]?.message).toContain('bold text');
  });

  test('IR815 warns when --button-weight is outside the body font', () => {
    const problems = checkWith(d => set(d.brands['a'] as object, '--button-weight', '950'));
    expect(codes(problems)).toEqual(['IR815']);
    expect(problems[0]?.severity).toBe('warning');
    expect(problems[0]?.message).toContain('--button-weight');
    expect(problems[0]?.message).toContain('"figtree"');
  });

  test('IR815 warns for the medium and semibold weights the blocks ask for through font-medium and font-semibold', () => {
    const problems = checkWith(d => {
      const font = d.fonts['figtree'] as Mutable<FontAsset>;
      for (const face of font.faces) set(face, 'weight', '300 400');
    });
    // Medium, semibold and bold text, and brand A's own --button-weight of 600.
    expect(codes(problems)).toEqual(['IR815', 'IR815', 'IR815', 'IR815']);
    const text = problems.map(problem => problem.message).join('\n');
    expect(text).toContain('medium text');
    expect(text).toContain('semibold text');
    expect(text).toContain('bold text');
  });

  test('IR815 reads --heading-weight: bold as 700, as the stylesheet does', () => {
    const problems = checkWith(d => {
      set(d.brands['a'] as object, '--heading-weight', 'bold');
      const font = d.fonts['archivo'] as Mutable<FontAsset>;
      for (const face of font.faces) set(face, 'weight', '100 600');
    });
    expect(codes(problems)).toEqual(['IR815']);
    expect(problems[0]?.message).toContain('heading text at 700');
  });

  test('IR815 counts only upright faces', () => {
    const problems = checkWith(d => {
      const font = d.fonts['figtree'] as Mutable<FontAsset>;
      set(font, 'faces', font.faces.filter(face => face.style === 'italic'));
    });
    expect(codes(problems)).toContain('IR815');
  });

  test('IR816 warns when a brand draws its body in a system font', () => {
    const problems = checkWith(d => set(d.brands['b'] as object, '--font-body', '"Helvetica Neue", Arial, sans-serif'));
    // Brand b's own font is then drawn by no brand, so IR830 says so too.
    expect(codes(problems)).toEqual(['IR816', 'IR830']);
    expect(problems[0]?.severity).toBe('warning');
  });

  test('a font the site loads itself is named by family with no warning (#83)', () => {
    const problems = checkWith(d => {
      d.fonts['inter'] = { name: 'inter', kind: 'font', family: 'Inter', fallback: 'sans', licence: 'SIL Open Font Licence 1.1', loaded: 'site', variable: '--font-inter', faces: [] };
      set(d.brands['b'] as object, '--font-body', '"Inter", system-ui, sans-serif');
    });
    // Brand b's old body font is now drawn by no brand. Inter itself raises nothing.
    expect(codes(problems)).toEqual(['IR830']);
    expect(problems[0]?.message).toContain('nunito-sans');
  });

  test('a font the site loads itself may leave its faces out, and may not keep files or a product variable', () => {
    const site = (extra: Record<string, unknown>) =>
      codes(checkWith(d => {
        d.fonts['inter'] = { name: 'inter', kind: 'font', family: 'Inter', fallback: 'sans', licence: 'SIL Open Font Licence 1.1', loaded: 'site', file: 'assets/inter.json', ...extra } as never;
      }));
    expect(site({})).toEqual(['IR830']);
    expect(site({ faces: figtree.faces })).toEqual(['IR811']);
    expect(site({ variable: '--ir-font-body' })).toEqual(['IR811']);
    expect(site({ variable: 'font-inter' })).toEqual(['IR811']);
    expect(site({ loaded: 'cdn' })).toContain('IR811');
    expect(withFont(font => set(font, 'variable', '--font-inter'))).toHaveLength(1);
  });

  test.each(['system-ui, sans-serif', 'ui-sans-serif, system-ui, sans-serif', 'ui-serif, serif', 'ui-rounded, sans-serif', 'ui-monospace, monospace', 'System-UI'])('a brand says it draws in the device\'s own font with "%s": no file, no IR816 (#339)', stack => {
    const problems = checkWith(d => {
      set(d.brands['b'] as object, '--font-body', stack);
      set(d.brands['b'] as object, '--font-heading', 'var(--font-body)');
    });
    // Brand b's own fonts are then drawn by no brand, so only IR830 is left.
    expect(codes(problems).filter(code => code !== 'IR830')).toEqual([]);
  });

  test.each(['"system-ui", sans-serif', '-apple-system, sans-serif', 'sans-serif'])('"%s" is not the device font keyword, so IR816 still warns', stack => {
    expect(codes(checkWith(d => set(d.brands['b'] as object, '--font-body', stack)))).toContain('IR816');
  });

  test('a brand on the device font is still held to the readability floors', () => {
    const problems = checkWith(d => {
      set(d.brands['a'] as object, '--font-body', 'system-ui, sans-serif');
      set(d.brands['a'] as object, '--color-text', '#EEEEEE');
    });
    expect(codes(problems)).toContain('IR505');
  });

  test.each(['system-ui', 'UI-Serif', 'ui-monospace'])('IR811 refuses a registered font with the family "%s", which means the device font', family => {
    expect(codes(withFont(font => set(font, 'family', family)))).toEqual(['IR811']);
  });

  test('IR816 is a warning and never an error, so system stacks stay allowed', () => {
    const problems = checkWith(d => {
      set(d.brands['a'] as object, '--font-heading', 'Verdana, sans-serif');
      set(d.brands['a'] as object, '--font-body', 'Verdana, sans-serif');
    });
    expect(problems.every(problem => problem.severity === 'warning')).toBe(true);
    expect(codes(problems)).toEqual(['IR816', 'IR816', 'IR830', 'IR830']);
  });
});
