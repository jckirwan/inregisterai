import { describe, expect, test } from 'bun:test';
import { contrastOfColours, parseColour } from '../../definition/src/index.ts';
import { raiseColour, raiseToFloors, readMuiThemes, readThemeSettings, siteModules, themeSettings } from '../src/mui-theme.ts';

const SOURCE = `
import { createTheme } from '@mui/material/styles';
const brandBlue = '#1976d2';
export const theme = createTheme({
  // the site's own values
  palette: {
    primary: { main: '#0b57d0', contrastText: '#fff' },
    secondary: { main: brandBlue },
    error: { main: "#b3261e" },
    text: { primary: '#1a1a1a', secondary: '#9a9a9a' },
    background: { default: '#ffffff', paper: '#fafafa' },
    divider: 'rgba(0, 0, 0, 0.12)',
  },
  typography: { fontFamily: '"Inter", sans-serif', fontSize: 12, h1: { fontSize: 40 } },
  shape: { borderRadius: 6 },
  components: { MuiButton: { styleOverrides: { root: { textTransform: 'none' } } } },
});
`;

describe('MUI theme values', () => {
  const themes = readMuiThemes('src/theme.ts', SOURCE);
  test('reads literals and local constants at dotted paths', () => {
    expect(themes.length).toBe(1);
    const v = themes[0]!.values;
    expect(v.get('palette.primary.main')).toBe('#0b57d0');
    expect(v.get('palette.error.main')).toBe('#b3261e');
    expect(v.get('shape.borderRadius')).toBe(6);
    expect(v.get('palette.secondary.main')).toBe('#1976d2');
    expect(v.get('components.MuiButton.styleOverrides.root.textTransform')).toBe('none');
  });
  test('gives settings only for what the site wrote, never a MUI default', () => {
    const names = themeSettings(themes[0]!).map(s => s.setting).sort();
    expect(names).toEqual(['--color-accent', '--color-action', '--color-danger', '--color-line', '--color-muted', '--color-raised', '--color-surface', '--color-text', '--font-body', '--radius-control', '--text-body']);
    expect(readMuiThemes('a.ts', 'const t = createTheme(base);')).toEqual([]);
  });
  test('raises a value under a floor, and names it', () => {
    const { settings, raised } = raiseToFloors(readThemeSettings(themes));
    const muted = raised.find(r => r.setting === '--color-muted');
    expect(muted?.was).toBe('#9a9a9a');
    expect(muted?.now).not.toBe('#9a9a9a');
    expect(settings.find(s => s.setting === '--color-muted')?.value).toBe(muted?.now);
    expect(raised.find(r => r.setting === '--text-body')?.now).toBe('14px');
    expect(raised.some(r => r.setting === '--color-text')).toBe(false);
  });
  test('measures nothing when the theme gave no page colour', () => {
    const { raised } = raiseToFloors(themeSettings({ file: 'x', values: new Map<string, string | number>([['palette.text.secondary', '#cccccc']]) }));
    expect(raised).toEqual([]);
  });
  test('never writes a value that could end a rule or start a comment', () => {
    const bad = readMuiThemes('x.ts', `createTheme({ palette: { primary: { main: '#fff; } body { x: y' } }, typography: { fontFamily: 'A; } /*' } })`);
    expect(themeSettings(bad[0]!)).toEqual([]);
  });
});

describe('draft reads the theme', () => {
  test('a draft writes the theme into the brand, raises what is under a floor, and the CLI names it', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { draftDefinition } = await import('../src/draft-definition.ts');
    const { parseFindings } = await import('../src/findings.ts');
    const root = mkdtempSync(join(tmpdir(), 'migrate-theme-'));
    try {
      mkdirSync(join(root, 'src'), { recursive: true });
      writeFileSync(join(root, 'src', 'theme.ts'), SOURCE);
      const findings = parseFindings(JSON.stringify({ formatVersion: 1, tool: 'x', folder: root, findings: [], summary: {} }));
      const result = draftDefinition(findings, { project: root, out: join(root, '..', `${root.split('/').pop()}-draft`) });
      const css = readFileSync(join(result.out, 'brands', 'draft.css'), 'utf8');
      expect(css).toContain('--color-action: #0b57d0; /* from createTheme palette.primary.main in src/theme.ts */');
      expect(css).toContain('raised from #9a9a9a');
      expect(result.raised.map(r => r.setting).sort()).toEqual(['--color-accent', '--color-muted', '--text-body']);
      rmSync(result.out, { recursive: true, force: true });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('a theme spread over several files', () => {
  const files = new Map([
    ['src/theme/config.ts', "export const config = { palette: { primary: { main: '#1877F2' }, grey: { '500': '#919EAB', '800': '#1C252E' } } };"],
    ['src/theme/colors.ts', "export const neon = { 400: '#7578ff', 500: '#635bff' } satisfies Record<number, string>;\nexport const stone = { 950: '#090a0b' } as const;"],
    [
      'src/theme/palette.ts',
      `import { createPaletteChannel, varAlpha } from 'some-helpers';
import { config } from './config';
import { neon, stone } from '@/theme/colors';
export const primary = createPaletteChannel(config.palette.primary);
export const grey = createPaletteChannel(config.palette.grey);
export const text = { light: { primary: grey[800] } };
export const schemes = {
  dark: { palette: { primary: { main: neon[400] } } },
  light: { palette: { primary, secondary: { main: neon['500'] }, text: text.light, neutral: { ...stone }, background: { default: 'var(--mui-palette-neutral-950)' }, divider: varAlpha(grey['500Channel'], 0.2) } },
};`,
    ],
    ['src/theme/index.ts', "export * from './palette';"],
    [
      'src/theme/theme.ts',
      `import { createTheme as make } from '@mui/material/styles';
import { schemes as colorSchemes } from '.';
let font = 'Later';
const base = { colorSchemes, shape: { borderRadius: 8 }, typography: { fontFamily: font, fontSize: pick(14) } };
export const theme = make(base, { shape: { borderRadius: 6 } });`,
    ],
  ]);
  const modules = siteModules(files, [{ prefix: '@/', to: ['src'] }]);
  const read = readMuiThemes('src/theme/theme.ts', files.get('src/theme/theme.ts')!, modules);

  test('follows constants and imports, takes the light scheme, and leaves what would have to be run', () => {
    const settings = Object.fromEntries(readThemeSettings(read).map(one => [one.setting, one.value]));
    expect(settings).toEqual({ '--color-action': '#1877F2', '--color-accent': '#635bff', '--color-text': '#1C252E', '--color-surface': '#090a0b', '--radius-control': '6px' });
  });

  test('names that lead back to themselves, or nowhere, end', () => {
    const loop = new Map([
      ['a.ts', "import { b } from './b';\nexport const a = { ...b, x: b };"],
      ['b.ts', "import { a } from './a';\nexport const b = { ...a, y: a };"],
      ['t.ts', "import { createTheme } from '@mui/material';\nimport { a } from './a';\nimport { gone } from 'a-package';\ncreateTheme({ palette: { primary: { main: a.x.y }, secondary: { main: gone.main } } });"],
    ]);
    expect(readMuiThemes('t.ts', loop.get('t.ts')!, siteModules(loop))).toEqual([]);
  });
});

test('a raised colour still reads at the ratio once it is written as a hex', () => {
  const page = parseColour('#f9fafb')!;
  for (const ratio of [3, 4.5]) {
    for (let grey = 100; grey < 250; grey++) {
      const now = raiseColour({ rgb: [grey, grey + 3, 255 - grey / 2], alpha: 1 }, page, ratio)!;
      expect(contrastOfColours(parseColour(now)!, page)).toBeGreaterThanOrEqual(ratio);
    }
  }
});
