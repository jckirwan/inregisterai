/** The two steps, run as a person runs them: the built packages, under plain Node, in a folder with no copy of this repository. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { runGuided } from '../src/guided.ts';
import { unifiedDiff } from '../src/line-diff.ts';
import { drawable } from '../src/site.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
const temp = (): string => {
  const folder = mkdtempSync(join(tmpdir(), 'two step '));
  made.push(folder);
  return folder;
};
let packages = '';

beforeAll(() => {
  packages = temp();
  for (const name of ['scan', 'migrate']) execFileSync(process.execPath, [join(ROOT, 'packages', name, 'build.ts'), join(packages, name)], { stdio: 'ignore' });
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function put(root: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
}

const git = (root: string, ...args: string[]): void => void execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'ignore' });

/** A site folder with a space in its name, the scanner installed in it, committed and scanned. */
function site(files: Record<string, string>): string {
  const root = join(temp(), 'my shop');
  put(root, { '.gitignore': 'node_modules\ndrift-scan\n', 'package.json': '{ "name": "my-shop" }\n', ...files });
  const installed = join(root, 'node_modules', '@inregisterai', 'scan');
  mkdirSync(installed, { recursive: true });
  execFileSync('cp', ['-R', join(packages, 'scan', 'dist'), join(packages, 'scan', 'package.json'), installed]);
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'start');
  scan(root);
  return root;
}
const scan = (root: string): void => void execFileSync('node', [join(packages, 'scan', 'dist', 'cli.js'), 'src'], { cwd: root, stdio: 'ignore' });
const migrate = (root: string, ...args: string[]) => {
  const done = spawnSync('node', [join(packages, 'migrate', 'dist', 'cli.js'), ...args], { cwd: root, encoding: 'utf8' });
  return { code: done.status, out: `${done.stdout}${done.stderr}` };
};
const read = (root: string, file: string): string => readFileSync(join(root, file), 'utf8');

/** What a site that has the release mounted holds. */
const MOUNTED = {
  'vendor/inregister/library/library.json': '{}\n',
  'src/main.tsx': "import '@inregister/release/web/ir-atoms.css';\nimport './inregister/web/brands.css';\nimport { registeredBlocks, blockTag } from '@inregister/release';\nfor (const [name, element] of registeredBlocks()) customElements.define(blockTag(name), element);\n",
};

const SHADCN = {
  'src/index.css': ':root {\n  --primary: #1d4ed8;\n}\n',
  'src/pages/sign up page.tsx': [
    "import { Button } from '@/components/ui/button';",
    '',
    'export function SignUp() {',
    '  return (',
    "    <main style={{ color: '#1d4ed8' }}>",
    '      <Button variant="outline">Create account</Button>',
    '      <Button className="w-full">Wide one</Button>',
    '    </main>',
    '  );',
    '}',
    '',
  ].join('\n'),
  'src/components/ui/button.tsx': 'export const Button = (props: object) => <button {...props} />;\n',
};

const MUI = {
  'src/theme.ts': "import { createTheme } from '@mui/material/styles';\nexport const theme = createTheme({ palette: { primary: { main: '#7b1fa2' } } });\n",
  'src/Order.tsx': "import Button from '@mui/material/Button';\n\nexport const Order = () => <Button variant=\"contained\">Place order</Button>;\n",
};

const PAGE = 'src/pages/sign up page.tsx';

describe('migrate with no command', () => {
  test('says what to run when there is no scan, or the source changed after it', () => {
    const empty = temp();
    const none = migrate(empty);
    expect(none.code).toBe(2);
    expect(none.out).toContain('npx @inregisterai/scan src');
    const root = site(SHADCN);
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(root, PAGE), later, later);
    const stale = migrate(root);
    expect(stale.code).toBe(2);
    expect(stale.out).toContain('older than the source');
  });

  test('with no terminal it shows a short plan and the diff, and changes nothing', () => {
    const root = site({ ...SHADCN, ...MOUNTED });
    const before = read(root, PAGE);
    const run = migrate(root);
    expect(run.code).toBe(0);
    expect(run.out).toContain('Run again with --yes');
    expect(run.out).toContain('Library components that move to atoms: 1 (1 to ir-button)');
    expect(run.out.trim().split('\n').length).toBeLessThan(40);
    expect(read(root, PAGE)).toBe(before);
    expect(read(root, 'drift-scan/plan.diff')).toContain('+      <ir-button emphasis="secondary"');
    expect(existsSync(`${root}-inregister`)).toBe(false);
  });

  test('with --yes it writes, drafts beside the site, scans again, and a second run has nothing to do', () => {
    const root = site({ ...SHADCN, ...MOUNTED });
    const run = migrate(root, '--yes');
    expect(run.out).toContain('1 of 1 fixes confirmed');
    expect(run.code).toBe(0);
    const page = read(root, PAGE);
    expect(page).toContain('<ir-button emphasis="secondary"');
    expect(page).toContain("color: 'var(--primary)'");
    expect(page).toContain('<Button className="w-full">');
    const todo = read(root, 'drift-scan/left-to-do.md');
    expect(todo).toContain('migrate-finding');
    const order = ['Serve the draft definition', '--registry <address>', 'Connect your AI tool', 'Finish the draft', '`followRegistry('].map(step => todo.indexOf(step));
    expect(order.every((at, n) => at > (order[n - 1] ?? todo.indexOf('## Do this in order')))).toBe(true);
    expect(order.at(-2)).toBeLessThan(todo.indexOf('## For your AI tool'));
    expect(todo).toContain('docs/using-in-a-site.md, "Following a registry live"');
    expect(todo).toContain(`## ${PAGE}`);
    expect(todo).toContain('className is written on the element');
    expect(todo).toContain('@inregister/release@npm:@inregisterai/release@');
    expect(existsSync(`${root}-inregister/TODO.md`)).toBe(true);

    writeFileSync(`${root}-inregister/TODO.md`, 'mine\n');
    const again = migrate(root, '--yes');
    expect(again.code).toBe(0);
    expect(again.out).toContain('Nothing to change.');
    expect(readFileSync(`${root}-inregister/TODO.md`, 'utf8')).toBe('mine\n');
  });

  test('holds a swap back when the site cannot draw the element, unless told', () => {
    const root = site(SHADCN);
    const run = migrate(root, '--yes', '--no-install');
    expect(run.code).toBe(0);
    expect(run.out).toContain('Held back: 1 use (1 to ir-button)');
    expect(run.out).toContain('You asked for nothing to be installed.');
    expect(run.out).toContain('1 setting of your own could read the brand, and is not connected');
    expect(read(root, 'src/index.css')).toBe(SHADCN['src/index.css']);
    expect(read(root, PAGE)).toContain('<Button variant="outline">');
    expect(read(root, 'drift-scan/left-to-do.md')).toContain('Held back until then: 1 to `ir-button`');
    git(root, 'commit', '-qam', 'colour');
    expect(migrate(root, '--yes', '--swap', '--no-install').code).toBe(0);
    expect(read(root, PAGE)).toContain('<ir-button emphasis="secondary"');
  });

  test('a swap the site cannot draw yet is said on screen, and no line counts nothing', () => {
    const root = site(SHADCN);
    const run = migrate(root, '--yes', '--swap', '--no-install', '--allow-dirty');
    expect(run.out).toContain('empty boxes until the site has the release');
    expect(run.out).not.toContain('0 of 0');
    expect(read(root, 'drift-scan/left-to-do.md')).toContain('## Do this in order');
  });

  test('a swap asked for is not called held back when the release cannot be added', () => {
    const root = site(SHADCN);
    const run = migrate(root, '--yes', '--swap', '--allow-dirty', '--release-package', 'file:/nowhere/at-all.tgz');
    expect(run.out).toContain('The release could not be added');
    expect(run.out).not.toContain('held back');
    expect(run.out).toContain('an empty box until the site has the release');
    expect(read(root, PAGE)).toContain('<ir-button');
  });

  test('refuses to write over uncommitted work, unless told', () => {
    const root = site({ ...SHADCN, ...MOUNTED });
    writeFileSync(join(root, PAGE), `${read(root, PAGE)}// not committed\n`);
    scan(root);
    const run = migrate(root, '--yes');
    expect(run.code).toBe(2);
    expect(run.out).toContain('not committed');
    expect(read(root, PAGE)).toContain('<Button variant="outline">');
    expect(migrate(root, '--yes', '--allow-dirty').code).toBe(0);
    expect(read(root, PAGE)).toContain('<ir-button emphasis="secondary"');
  });

  test('moves a MUI site, and leaves the colours its theme computes with', () => {
    const root = site({ ...MUI, ...MOUNTED });
    const run = migrate(root, '--yes');
    expect(run.code).toBe(0);
    expect(read(root, 'src/Order.tsx')).toContain('<ir-button emphasis="primary"');
    expect(read(root, 'src/theme.ts')).toContain("'#7b1fa2'");
  });

  test('asks once in a terminal, and no means no', async () => {
    const root = site({ ...SHADCN, ...MOUNTED });
    const asked: string[] = [];
    const run = (answer: string) => runGuided({ root, recipes: join(ROOT, 'recipes'), say: () => {}, ask: async question => (asked.push(question), answer) });
    expect(await run('n')).toBe(0);
    expect(read(root, PAGE)).toContain('<Button variant="outline">');
    expect(await run('yes')).toBe(0);
    expect(read(root, PAGE)).toContain('<ir-button emphasis="secondary"');
    expect(asked).toHaveLength(2);
    expect(asked[0]).toBe('Change 1 file and write the draft definition? [y/N] ');
  });

  test('the package carries the recipes and no pictures', () => {
    const recipes = join(packages, 'migrate', 'recipes');
    expect(existsSync(join(recipes, 'shadcn-button-variants', 'recipe.json'))).toBe(true);
    expect(existsSync(join(recipes, 'shadcn-button-variants', 'shots'))).toBe(false);
  });
});

test('an element counts as drawable only with the release, a define, both stylesheets and the block', () => {
  const root = temp();
  put(root, { 'vendor/inregister/library/library.json': '{}\n', 'src/main.ts': "import '/vendor/inregister/web/blocks/button.js';\nimport 'ir-atoms.css';\nimport 'brands.css';\n" });
  expect(drawable(root)('ir-button')).toBe(false);
  put(root, { 'src/define.ts': 'defineBlocks();\n' });
  expect(drawable(root)('ir-button')).toBe(true);
  expect(drawable(root)('ir-stack')).toBe(false);
});

test('a diff shows each change with its place', () => {
  expect(unifiedDiff('a.ts', 'one\ntwo\nthree\n', 'one\n2\nthree\n')).toBe('--- a/a.ts\n+++ b/a.ts\n@@ -1,4 +1,4 @@\n one\n-two\n+2\n three\n \n');
});
