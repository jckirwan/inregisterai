import { describe, expect, test } from 'bun:test';
import { join, resolve } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { defaultSettings, planMuiConnect, providerFiles } from '../src/connect-mui.ts';
import { THEME_PATHS } from '../src/mui-theme.ts';

/** A MUI site's one provider is swapped for ours when that is certain, and left alone with the reason when it is not (0099). */
const folder = 'src/inregister';
const APP = `import { ThemeProvider, createTheme } from '@mui/material/styles';
import { theme } from './theme';

export default function App() {
  return (
    <ThemeProvider theme={theme} defaultMode="light">
      <CssBaseline />
      <Screens />
    </ThemeProvider>
  );
}
export const other = createTheme();
`;
const plan = (files: Record<string, string>, next = false) => planMuiConnect(Object.entries(files).map(([file, text]) => ({ file, text })), { folder, next });
const changed = (text: string, file = 'src/App.tsx'): string => {
  const found = plan({ [file]: text });
  if (found.edit === undefined) throw new Error(found.why ?? 'nothing to do');
  return found.edit.into(text);
};
const why = (files: Record<string, string>, next = false): string => {
  const found = plan(files, next);
  expect(found.edit).toBeUndefined();
  return found.why ?? '';
};

describe('planning the swap', () => {
  test('one app-level provider is swapped, keeping every prop and child', () => {
    const out = changed(APP);
    expect(out).toBe(`import { InRegisterAiThemeProvider } from './inregister/InRegisterAiThemeProvider';
import { createTheme } from '@mui/material/styles';
import { theme } from './theme';

export default function App() {
  return (
    <InRegisterAiThemeProvider theme={theme} defaultMode="light">
      <CssBaseline />
      <Screens />
    </InRegisterAiThemeProvider>
  );
}
export const other = createTheme();
`);
    expect(() => new Bun.Transpiler({ loader: 'tsx' }).transformSync(out)).not.toThrow();
    // Run again on the result: nothing left to do.
    expect(plan({ 'src/App.tsx': out })).toEqual({});
  });

  test('the import goes after use client, and MUI\'s name stays where something else reads it', () => {
    const text = `'use client';\nimport {\n  ThemeProvider as Provider,\n} from '@mui/material';\ntype P = typeof Provider;\nexport const Providers = ({ children }) => <Provider theme={theme}>{children}</Provider>;\n`;
    const out = changed(text, 'app/providers.tsx');
    expect(out).toStartWith(`'use client';\nimport { InRegisterAiThemeProvider } from '../src/inregister/InRegisterAiThemeProvider';\n`);
    expect(out).toContain('ThemeProvider as Provider');
    expect(out).toContain('<InRegisterAiThemeProvider theme={theme}>{children}</InRegisterAiThemeProvider>');
  });

  test('a default import and a lone named one are taken out whole', () => {
    for (const line of ["import ThemeProvider from '@mui/material/styles/ThemeProvider';", "import { ThemeProvider } from '@mui/material';"]) {
      const out = changed(`${line}\nroot.render(<ThemeProvider theme={theme}><App /></ThemeProvider>);\n`, 'src/main.tsx');
      expect(out).not.toContain('@mui');
    }
  });

  test('what is not certain is left, with the reason', () => {
    const one = (body: string, from = '@mui/material/styles'): Record<string, string> => ({ 'src/App.tsx': `import { ThemeProvider } from '${from}';\n${body}` });
    const good = 'export default () => <ThemeProvider theme={theme}><App /></ThemeProvider>;';
    expect(why(one('export default () => <ThemeProvider theme={a}><ThemeProvider theme={b}><App /></ThemeProvider></ThemeProvider>;'))).toContain('2 MUI ThemeProviders');
    expect(why({ ...one(good), 'src/Panel.tsx': one(good)['src/App.tsx']! })).toContain('2 MUI ThemeProviders');
    expect(why({ 'src/App.tsx': `import { ThemeProvider } from './theme-provider';\nimport Button from '@mui/material/Button';\n${good}` })).toContain('does not come from MUI');
    expect(why(one('export default () => <CssVarsProvider theme={theme} />;'))).toContain('CssVarsProvider');
    expect(why({ ...one(good), 'src/theme.ts': "import { extendTheme } from '@mui/material/styles';\nexport const theme = extendTheme();" })).toContain('extendTheme');
    expect(why({ ...one(good), 'src/theme.ts': "import { createTheme } from '@mui/material/styles';\nexport const theme = createTheme({ cssVariables: true });" })).toContain('cssVariables');
    expect(why({ 'src/ui.ts': "export { ThemeProvider } from '@mui/material/styles';" })).toContain('own module');
    expect(why(one('export default () => <ThemeProvider><App /></ThemeProvider>;'))).toContain('no theme');
    expect(why(one('export default () => createElement(ThemeProvider, { theme });'))).toContain('createElement');
    expect(why({ 'src/Card.tsx': one('export default () => <ThemeProvider theme={small}><b /></ThemeProvider>;')['src/App.tsx']! })).toContain('whole app');
    expect(why({ 'app/layout.tsx': one(good)['src/App.tsx']! }, true)).toContain('server component');
    expect(plan({ 'app/layout.tsx': `'use client';\n${one(good)['src/App.tsx']}` }, true).edit).toBeDefined();
    // A comment is not code, and a site with no MUI has nothing to say.
    expect(plan({ 'src/App.tsx': '// <ThemeProvider theme={x}> from @mui/material\n' })).toEqual({});
    expect(plan({ 'src/App.tsx': "import { ThemeProvider } from 'styled-components';" })).toEqual({});
  });
});

describe('the provider\'s file', () => {
  const sample = loadDefinition(join(resolve(import.meta.dir, '..', '..', '..'), 'definition'));
  Object.assign(sample.brands['a']!, { '--color-action': '#6a1b9a', '--color-accent': 'var(--color-action)', '--text-body': '14px' });
  const brandCss = brandStylesheet(sample);

  test('the table holds the screen\'s values, not print\'s, with var() followed', () => {
    const settings = defaultSettings(brandCss);
    expect([settings.get('--color-action'), settings.get('--color-accent'), settings.get('--text-body')]).toEqual(['#6a1b9a', '#6a1b9a', '14px']);
    expect(defaultSettings(':root, :host {\n  --a: var(--b);\n  --b: var(--a);\n}\n').size).toBe(0);
  });

  test('both forms are written, parse, and name every theme path the brand has', () => {
    for (const typescript of [true, false]) {
      const [[name, text]] = [...providerFiles({ brandCss, typescript, next: true, registry: 'https://r.example"; x()//' })] as [[string, string]];
      expect(name).toBe(`InRegisterAiThemeProvider.${typescript ? 'ts' : 'js'}`);
      expect(text).toStartWith('// Written by @inregisterai/migrate.');
      expect(text).toContain("'use client';");
      expect(text).toContain(`REGISTRY${typescript ? ': string' : ''} = "https://r.example\\"; x()//";`);
      // The release's core needs a browser, so no import of it runs on a server.
      expect(text).not.toMatch(/^import .*@inregister\/release/m);
      expect(() => new Bun.Transpiler({ loader: typescript ? 'ts' : 'js' }).transformSync(text)).not.toThrow();
      for (const [path] of THEME_PATHS) expect(text).toContain(`"${path}"`);
    }
    expect([...providerFiles({ brandCss, typescript: false }).values()][0]).toContain('const REGISTRY = "";');
  });
});
