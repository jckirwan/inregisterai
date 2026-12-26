/** A site with no runtime: the run adds it with the site's own package manager, mounts it, and only then moves the uses. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { installArgs, packageManager, planMount } from '../src/mount.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
const temp = (): string => {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'mount ')));
  made.push(folder);
  return folder;
};
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function put(root: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
}
const read = (root: string, file: string): string => readFileSync(join(root, file), 'utf8');

const VITE = {
  'package.json': '{ "name": "my-shop", "private": true, "type": "module", "devDependencies": { "vite": "^7.0.0" } }\n',
  'index.html': '<!doctype html>\n<div id="root"></div>\n<script type="module" src="/src/main.tsx"></script>\n',
  'tsconfig.json': '{}\n',
  'src/main.tsx': "// The app.\nimport './index.css';\n",
  'src/index.css': ':root {\n  --primary: #1d4ed8;\n}\n',
  'src/App.tsx': "import { Button } from '@/components/ui/button';\n\nexport const App = () => <main style={{ color: '#1d4ed8' }}><Button variant=\"outline\">Create account</Button></main>;\n",
};

describe('working out a mount', () => {
  test('the package manager is the one whose lockfile the site has, and two are not certain', () => {
    for (const [lock, manager] of [['package-lock.json', 'npm'], ['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lock', 'bun']] as const) {
      const root = temp();
      put(root, { [lock]: '' });
      expect(packageManager(root, {})).toEqual({ manager, lock });
    }
    const both = temp();
    put(both, { 'yarn.lock': '', 'package-lock.json': '' });
    expect(packageManager(both, {})).toHaveProperty('why');
    expect(packageManager(both, { packageManager: 'yarn@4.0.0' })).toEqual({ manager: 'yarn', lock: 'yarn.lock' });
    const workspace = temp();
    put(workspace, { 'pnpm-lock.yaml': '', 'apps/web/package.json': '{}' });
    expect(packageManager(join(workspace, 'apps', 'web'), {})).toEqual({ manager: 'pnpm', lock: '../../pnpm-lock.yaml' });
  });

  // Each line was tried with the real tool: pnpm refuses `--exact`, and Yarn 2 and later refuse `--ignore-scripts`.
  test('every package manager is given flags it knows, one exact version and no install scripts', () => {
    const args = (manager: 'npm' | 'pnpm' | 'yarn' | 'bun', yarn?: number): string => installArgs({ manager, spec: 'x@1.0.0', files: [] }, yarn).join(' ');
    expect(args('npm')).toBe('install --save-exact --ignore-scripts x@1.0.0');
    expect(args('pnpm')).toBe('add --save-exact --ignore-scripts x@1.0.0');
    expect(args('bun')).toBe('add --exact --ignore-scripts x@1.0.0');
    expect(args('yarn', 1)).toBe('add --exact --ignore-scripts x@1.0.0');
    expect(args('yarn', 4)).toBe('add --exact --mode=skip-build x@1.0.0');
  });

  test('a Vite entry gets one line, under the comments it opens with, and the exact version', () => {
    const root = temp();
    put(root, VITE);
    const { mount } = planMount(root, ['button']);
    expect(mount?.entry?.into(VITE['src/main.tsx'])).toBe("// The app.\nimport './inregister/mount';\nimport './index.css';\n");
    expect(mount?.install?.spec).toMatch(/^@inregister\/release@npm:@inregisterai\/release@\d+\.\d+\.\d+$/);
    expect(mount?.byHand).toEqual([]);
  });

  test('Create React App and the Next app router have certain entries too', () => {
    const cra = temp();
    put(cra, { 'package.json': '{ "dependencies": { "react-scripts": "5" } }', 'src/index.js': "import React from 'react';\n" });
    const entry = planMount(cra, ['button']).mount?.entry;
    expect(entry?.file).toBe('src/index.js');
    expect(entry?.into(read(cra, 'src/index.js'))).toBe("import './inregister/mount';\nimport React from 'react';\n");
    const next = temp();
    put(next, { 'package.json': '{ "dependencies": { "next": "16" } }', 'tsconfig.json': '{}', 'app/layout.tsx': "import './globals.css';\n\nexport default function L({ children }) {\n  return (\n    <html>\n      <body>{children}\n      </body>\n    </html>\n  );\n}\n" });
    const mount = planMount(next, ['button']).mount!;
    const after = mount.entry?.into(read(next, 'app/layout.tsx'));
    expect(after).toStartWith("import InRegisterAiMount from '../inregister/mount';\nimport './globals.css';");
    expect(after).toContain('  <InRegisterAiMount />\n      </body>');
  });

  test('an entry that is not certain is left to the person, with the line to add', () => {
    const root = temp();
    put(root, { 'package.json': '{ "devDependencies": { "vite": "7" } }', 'index.html': '<script type="module" src="/src/a.ts"></script><script type="module" src="/src/b.ts"></script>', 'src/a.ts': '', 'src/b.ts': '' });
    const mount = planMount(root, ['button']).mount!;
    expect(mount.entry).toBeUndefined();
    expect(mount.byHand[0]).toContain("import './inregister/mount';");
  });

  test('a MUI theme to follow is reason enough, with no atom and no setting of the site to connect', () => {
    const root = temp();
    put(root, VITE);
    const { mount } = planMount(root, [], { theme: true });
    expect(mount?.theme).toBe(true);
    expect(mount?.atoms).toEqual([]);
    expect(planMount(root, [], {})).toEqual({});
  });

  test('a site that mounts the release itself, or has its own inregister folder, is left as it is', () => {
    const own = temp();
    put(own, { ...VITE, 'src/mount.ts': "import '@inregister/release';\n" });
    expect(planMount(own, ['button']).mount).toBeUndefined();
    const folder = temp();
    put(folder, { ...VITE, 'src/inregister/mine.ts': '' });
    expect(planMount(folder, ['button'])).toHaveProperty('why');
  });
});

let packages = '';
let tarball = '';
beforeAll(() => {
  packages = temp();
  for (const name of ['scan', 'migrate', 'release']) execFileSync(process.execPath, [join(ROOT, 'packages', name, 'build.ts'), join(packages, name)], { stdio: 'ignore' });
  const packed = execFileSync('npm', ['pack', '--json', '--pack-destination', packages], { cwd: join(packages, 'release'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  tarball = join(packages, (JSON.parse(packed) as { filename: string }[])[0]!.filename);
}, 300_000);

const git = (root: string, ...args: string[]): void => void execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'ignore' });
const scan = (root: string): void => void execFileSync('node', [join(packages, 'scan', 'dist', 'cli.js'), 'src'], { cwd: root, stdio: 'ignore' });
const migrate = (root: string, ...args: string[]) => {
  const done = spawnSync('node', [join(packages, 'migrate', 'dist', 'cli.js'), ...args], { cwd: root, encoding: 'utf8' });
  return { code: done.status, out: `${done.stdout}${done.stderr}` };
};
function site(files: Record<string, string>): string {
  const root = join(temp(), 'my shop');
  put(root, { '.gitignore': 'node_modules\ndrift-scan\n', ...files });
  // Above the site, where an install in the site does not take it away.
  const installed = join(root, '..', 'node_modules', '@inregisterai', 'scan');
  mkdirSync(installed, { recursive: true });
  execFileSync('cp', ['-R', join(packages, 'scan', 'dist'), join(packages, 'scan', 'package.json'), installed]);
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'start');
  scan(root);
  return root;
}

describe('the run with the built packages', () => {
  test('says what it will add, changes nothing without a yes', () => {
    const root = site(VITE);
    const run = migrate(root, '--swap', '--release-package', tarball);
    expect(run.out).toContain('with npm, to package.json');
    expect(run.out).toContain("import './inregister/mount';");
    expect(run.out).toContain('Library components that move to atoms: 1 (1 to ir-button)');
    expect(run.out.trim().split('\n').length).toBeLessThan(40);
    expect(read(root, 'package.json')).toBe(VITE['package.json']);
    expect(existsSync(join(root, 'src', 'inregister'))).toBe(false);
  });

  test('with a yes it installs, mounts, writes the brand and moves the use, and a second run changes nothing', () => {
    const root = site(VITE);
    const run = migrate(root, '--swap', '--yes', '--release-package', tarball);
    expect(run.out).toContain('1 of 1 fixes confirmed');
    expect(run.code).toBe(0);
    expect(run.out).not.toContain('more than before');
    expect(read(root, 'package.json')).toMatch(/"@inregister\/release":\s*"file:/);
    expect(read(root, 'src/App.tsx')).toContain('<ir-button emphasis="secondary"');
    expect(read(root, 'src/main.tsx')).toContain("import './inregister/mount';");
    expect(read(root, 'src/inregister/mount.ts')).toContain("import '@inregister/release/blocks/button';");
    const brand = read(root, 'src/inregister/brands.css');
    expect(brand).toContain('@layer inregister {\n:root, :host {');
    expect(brand).toContain('--button-surface');
    expect(read(root, 'src/inregister/elements.d.ts')).toContain('"ir-button"');
    // React writes a flag as `disabled`, which is `true`: the types of a yes or no setting must take it, or the site's type check fails.
    expect(read(root, 'src/inregister/elements.d.ts')).toContain("disabled?: boolean | 'true' | 'false';");
    expect(read(root, 'drift-scan/left-to-do.md')).not.toContain('Held back');
    const check = spawnSync('node', [join(root, 'node_modules', '@inregister', 'release', 'cli.mjs'), 'check', `${root}-inregister`], { encoding: 'utf8' });
    expect(check.stdout).toContain('0 errors');

    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'moved');
    const again = migrate(root, '--swap', '--yes', '--release-package', tarball);
    expect(again.out).toContain('Nothing to change.');
  }, 120_000);

  test('a mount made with no atom gets the whole sheet when atoms come', () => {
    const root = site({ ...VITE, 'src/index.css': ':root {\n  --primary: #1d4ed8;\n}\n', 'src/main.tsx': `import './index.css';\n${VITE['src/main.tsx']}` });
    expect(migrate(root, '--yes', '--release-package', tarball).code).toBe(0);
    const slim = read(root, 'src/inregister/brands.css');
    expect(read(root, 'src/inregister/mount.ts')).not.toContain('ir-atoms.css');
    expect(existsSync(join(root, 'src', 'inregister', 'elements.d.ts'))).toBe(false);
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'connected');
    scan(root);
    expect(migrate(root, '--swap', '--yes', '--release-package', tarball).code).toBe(0);
    const whole = read(root, 'src/inregister/brands.css');
    console.log(`brands.css: ${slim.length} bytes with no atom, ${whole.length} with`);
    expect(whole.length).toBeGreaterThan(slim.length * 2);
    expect(read(root, 'src/inregister/mount.ts')).toContain('ir-atoms.css');
    expect(existsSync(join(root, 'src', 'inregister', 'elements.d.ts'))).toBe(true);
  }, 120_000);

  test('a site drawn on a server is given no runtime, and each use stays with the reason', () => {
    const root = site({ ...VITE, 'package.json': '{ "name": "my-shop", "private": true, "dependencies": { "next": "16.0.0", "react": "19.0.0" } }\n' });
    const run = migrate(root, '--swap', '--yes', '--release-package', tarball);
    expect(run.out).toContain('Library components that move to atoms: 0');
    expect(read(root, 'src/App.tsx')).toContain('<Button variant="outline">');
    expect(existsSync(join(root, 'src', 'inregister'))).toBe(false);
    expect(read(root, 'package.json')).not.toContain('release');
    expect(read(root, 'drift-scan/left-to-do.md')).toContain('draws on a server');
  }, 120_000);

  test('when the install fails, the swaps are held back and the other fixes are made', () => {
    const root = site(VITE);
    const run = migrate(root, '--swap', '--yes', '--release-package', join(packages, 'not-there.tgz'));
    expect(run.out).toContain('The release could not be added');
    expect(read(root, 'src/App.tsx')).toContain('<Button variant="outline">');
    expect(existsSync(join(root, 'src', 'inregister'))).toBe(false);
    expect(read(root, 'src/main.tsx')).toBe(VITE['src/main.tsx']);
    expect(read(root, 'drift-scan/left-to-do.md')).toContain('Held back until then: 1 to `ir-button`');
  }, 120_000);

  // The commonest MUI site keeps its colours in its theme alone, with no CSS custom property and no component swapped.
  test('a MUI site whose settings are all in its theme is connected', () => {
    const root = site({
      ...VITE,
      'src/index.css': 'body {\n  margin: 0;\n}\n',
      'src/theme.ts': "import { createTheme } from '@mui/material/styles';\nexport const theme = createTheme({ palette: { primary: { main: '#7b1fa2' } } });\n",
      'src/App.tsx': "import { ThemeProvider } from '@mui/material/styles';\nimport Button from '@mui/material/Button';\nimport { theme } from './theme';\n\nexport const App = () => (\n  <ThemeProvider theme={theme}>\n    <Button>Create account</Button>\n  </ThemeProvider>\n);\n",
    });
    const dry = migrate(root, '--release-package', tarball);
    expect(dry.out).toContain('Would connect your MUI theme, in src/App.tsx');
    const run = migrate(root, '--yes', '--release-package', tarball);
    expect(run.code).toBe(0);
    expect(read(root, 'src/App.tsx')).toContain('<InRegisterAiThemeProvider theme={theme}>');
    expect(existsSync(join(root, 'src', 'inregister', 'theme-provider.ts'))).toBe(true);
    expect(read(root, 'src/inregister/brands.css')).toContain('--color-action');
    expect(read(root, 'src/main.tsx')).toContain("import './inregister/mount';");
  }, 120_000);
});
