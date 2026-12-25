import { describe, expect, test } from 'bun:test';
import { join, resolve } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { defaultSettings, muiSiteSettings, planMuiConnect, providerFiles } from '../src/connect-mui.ts';
import { readMuiThemes } from '../src/mui-theme.ts';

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
    expect(out).toBe(`import { InRegisterAiThemeProvider } from './inregister/theme-provider';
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
    expect(out).toStartWith(`'use client';\nimport { InRegisterAiThemeProvider } from '../src/inregister/theme-provider';\n`);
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

describe('a theme behind a wrapper of the site\'s own', () => {
  const app = "import { ThemeProvider } from 'src/theme/theme-provider';\nexport default ({ children }) => <ThemeProvider>{children}</ThemeProvider>;\n";
  const wrapper = `'use client';
import { ThemeProvider as VarsProvider } from '@mui/material/styles';
import { createTheme } from './create-theme';

export function ThemeProvider({ children, ...other }) {
  const theme = createTheme();
  return (
    <VarsProvider disableTransitionOnChange theme={theme} defaultMode="light" {...other}>
      {children}
    </VarsProvider>
  );
}
`;
  const made = "import { createTheme as make } from '@mui/material/styles';\nexport const createTheme = () => make({ cssVariables: { colorSchemeSelector: 'class' }, colorSchemes: { light: {}, dark: {} } });\n";

  test('the one MUI provider inside it is the certain case, with CSS variables and colour schemes too', () => {
    const files = { 'src/app.tsx': app, 'src/theme/theme-provider.tsx': wrapper, 'src/theme/create-theme.ts': made };
    for (const next of [false, true]) {
      const found = plan(files, next);
      expect(found.edit?.file).toBe('src/theme/theme-provider.tsx');
      expect(found.edit!.into(wrapper)).toContain('<InRegisterAiThemeProvider disableTransitionOnChange theme={theme} defaultMode="light" {...other}>');
    }
    expect(plan({ 'src/App.tsx': "import { ThemeProvider, extendTheme } from '@mui/material/styles';\nexport default () => <ThemeProvider theme={extendTheme()}><App /></ThemeProvider>;" }).edit).toBeDefined();
  });
});

test('MUI\'s name goes from the import when the file only gives its own provider that name', () => {
  const file = `import { ThemeProvider } from '@mui/material/styles';\nfunction Own({ children }) {\n  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;\n}\nexport { Own as ThemeProvider };\n`;
  const after = changed(file, 'src/theme-provider.tsx');
  expect(after).not.toContain('@mui/material/styles');
  expect(after).toContain('export { Own as ThemeProvider };');
});

test('an import that never names a module does not hold the run up', () => {
  const start = performance.now();
  plan({ 'src/App.tsx': `import { ThemeProvider } from '@mui/material/styles';\nimport${' '.repeat(20_000)}x\nexport const App = () => <ThemeProvider theme={theme}><Page /></ThemeProvider>;` });
  expect(performance.now() - start).toBeLessThan(1_000);
});

describe('the provider\'s file', () => {
  const sample = loadDefinition(join(resolve(import.meta.dir, '..', '..', '..'), 'definition'));
  Object.assign(sample.brands['a']!, { '--color-action': '#6a1b9a', '--color-accent': 'var(--color-action)', '--text-body': '14px' });
  Object.assign(sample.brands['a']!, { '--site-mui-palette-primary-main': 'var(--color-action)', '--site-mui-typography-fontFamily': 'var(--font-body)', '--site-mui-shape-borderRadius': '6px' });
  const brandCss = brandStylesheet(sample);

  test('the table holds the screen\'s values, not print\'s, with var() followed', () => {
    const settings = defaultSettings(brandCss);
    expect([settings.get('--color-action'), settings.get('--color-accent'), settings.get('--text-body')]).toEqual(['#6a1b9a', '#6a1b9a', '14px']);
    expect(defaultSettings(':root, :host {\n  --a: var(--b);\n  --b: var(--a);\n}\n').size).toBe(0);
  });

  test('one setting is named for each theme value the brand can follow, the path in the name', () => {
    const themes = readMuiThemes('t.ts', "createTheme({ palette: { primary: { main: '#6a1b9a', light: '#9c4dcc' }, info: { main: '#00b8d9' }, background: { neutral: '#eee', neutralChannel: '1 2 3' } }, shape: { borderRadius: 6 } });");
    expect(muiSiteSettings(themes)).toEqual([
      { name: '--site-mui-palette-primary-main', value: '#6a1b9a', sameAs: '--color-action' },
      { name: '--site-mui-palette-info-main', value: '#00b8d9' },
      { name: '--site-mui-palette-background-neutral', value: '#eee' },
      { name: '--site-mui-shape-borderRadius', value: '6px', sameAs: '--radius-control' },
    ]);
  });

  test('both forms are written, parse, and hold only the site\'s own names', () => {
    for (const typescript of [true, false]) {
      const [[name, text]] = [...providerFiles({ brandCss, typescript, next: true, registry: 'https://r.example"; x()//' })] as [[string, string]];
      expect(name).toBe(`theme-provider.${typescript ? 'ts' : 'js'}`);
      expect(text).toStartWith('// Written by @inregisterai/migrate.');
      expect(text).toContain("'use client';");
      expect(text).toContain(`REGISTRY${typescript ? ': string' : ''} = "https://r.example\\"; x()//";`);
      expect(() => new Bun.Transpiler({ loader: typescript ? 'ts' : 'js' }).transformSync(text)).not.toThrow();
      expect(text).toContain('"--site-mui-palette-primary-main": "#6a1b9a",');
      expect(text).toContain('"--site-mui-shape-borderRadius": "6px",');
      expect(text).toMatch(/"--site-mui-typography-fontFamily": "[^v]/);
      expect(text).not.toContain('--color-');
    }
    expect([...providerFiles({ brandCss, typescript: false }).values()][0]).toContain('const REGISTRY = "";');
  });
});
