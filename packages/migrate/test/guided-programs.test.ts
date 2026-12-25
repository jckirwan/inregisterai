/** What the run starts, with stand-in programs on PATH: which flags they get, what they may change, and what is said when one fails. */
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { runGuided } from '../src/guided.ts';
import { installRelease, planMount } from '../src/mount.ts';
import { SCAN_VERSION, uncommitted } from '../src/site.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
const temp = (): string => {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'programs ')));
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
const git = (root: string, ...args: string[]): void => void execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'ignore' });

const kept = { path: process.env['PATH'], npm: process.env['npm_execpath'] };
let bin = '';
let log = '';
beforeEach(() => {
  bin = temp();
  log = join(bin, 'log');
  process.env['PATH'] = [bin, kept.path].join(delimiter);
  delete process.env['npm_execpath'];
});
afterEach(() => {
  process.env['PATH'] = kept.path;
  if (kept.npm !== undefined) process.env['npm_execpath'] = kept.npm;
});
/** A stand-in program. It logs the folder it runs in and its arguments, then does what `body` says. */
function program(name: string, body = ''): void {
  put(bin, { [name]: `#!/bin/sh\necho "$PWD|$*" >> '${log}'\n${body}\n` });
  chmodSync(join(bin, name), 0o755);
}
const started = (): string[] => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);

/** What a site that has the release mounted holds, so a swapped element draws. */
const MOUNTED = { 'vendor/inregister/library/library.json': '{}\n', 'src/main.tsx': "import '@inregister/release/web/ir-atoms.css';\nimport './inregister/web/brands.css';\nimport { registeredBlocks, blockTag } from '@inregister/release';\nfor (const [name, element] of registeredBlocks()) customElements.define(blockTag(name), element);\n" };
const BUTTON = "import { Button } from '@/components/ui/button';\n";
const SITE = {
  '.gitignore': 'node_modules\ndrift-scan\n',
  'package.json': '{ "devDependencies": { "vite": "7.0.0" } }\n',
  'package-lock.json': '{}\n',
  'index.html': '<script type="module" src="/src/main.tsx"></script>\n',
  'src/index.css': ':root {\n  --primary: #1d4ed8;\n}\n',
  'src/main.tsx': "import './index.css';\n",
  'src/App.tsx': `${BUTTON}\nexport const App = () => <Button>Go</Button>;\n`,
};
/** A committed site with a scan, in `inside` of its repository. */
function site(files: Record<string, string> = {}, inside = ''): string {
  const top = temp();
  const root = join(top, inside);
  put(root, { ...SITE, ...files });
  git(top, 'init', '-q');
  git(top, 'add', '-A');
  git(top, 'commit', '-qm', 'start');
  put(root, { 'drift-scan/findings.json': JSON.stringify({ formatVersion: 1, folder: 'src', findings: [] }) });
  const later = new Date(Date.now() + 5000);
  utimesSync(join(root, 'drift-scan', 'findings.json'), later, later);
  return root;
}
const run = async (root: string, extra: Partial<Parameters<typeof runGuided>[0]> = {}) => {
  const said: string[] = [];
  const out = { code: undefined as number | undefined, error: undefined as Error | undefined, said };
  try {
    out.code = await runGuided({ root, swap: true, recipes: join(ROOT, 'recipes'), yes: true, say: line => said.push(line), ...extra });
  } catch (error) {
    out.error = error as Error;
  }
  return { ...out, text: said.join('\n') };
};

/** What a stand-in npm does for an install: the release, whose generator writes a small stylesheet, and the changed files. */
const INSTALLS = `
mkdir -p node_modules/@inregister/release/library
echo '{}' > node_modules/@inregister/release/package.json
cat > node_modules/@inregister/release/cli.mjs <<'X'
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync(process.argv[4] + '/web', { recursive: true });
writeFileSync(process.argv[4] + '/web/brands.css', '/* brand */');
X
echo '{ "changed": true }' > package.json
echo '{ "changed": true }' > package-lock.json`;
/** The same npm, asked for the scanner, puts one in the folder it runs in. */
const FETCHES = `
mkdir -p node_modules/@inregisterai/scan/dist
cat > node_modules/@inregisterai/scan/dist/cli.js <<'X'
require('node:fs').writeFileSync('drift-scan/findings.json', JSON.stringify({ formatVersion: 1, folder: process.argv[2], findings: [] }));
X`;
const npm = (installs = INSTALLS, fetches = FETCHES): void => program('npm', `case "$*" in *@inregisterai/scan@*) ${fetches}\n;; *) ${installs}\n;; esac`);

describe('the yarn that runs is asked what it is', () => {
  const install = { manager: 'yarn', spec: 'x@1.0.0', files: ['package.json'] } as const;
  const yarn = (says: string): void => program('yarn', `if [ "$1" = --version ]; then ${says}; fi`);
  const add = (files: Record<string, string>, says: string): string | undefined => {
    const root = temp();
    put(root, { 'package.json': '{}', ...files });
    yarn(says);
    installRelease(root, install);
    expect(started()[0]).toBe(`${root}|--version`);
    return started()[1]?.split('|')[1];
  };

  test('Yarn 1 is given its own flag, whatever files the site has', () => {
    expect(add({ '.yarnrc.yml': '', 'yarn.lock': '__metadata:\n  version: 8\n' }, 'echo 1.22.22')).toBe('add --exact --ignore-scripts x@1.0.0');
  });
  test('Yarn 3 and later are given theirs', () => {
    expect(add({ 'yarn.lock': '# yarn lockfile v1\n' }, 'echo 4.5.0')).toBe('add --exact --mode=skip-build x@1.0.0');
  });
  test.each(['echo nonsense', 'exit 1', 'true', 'echo 2.4.3'])('nothing is installed when it says "%s", and the command is given', says => {
    expect(() => add({}, says)).toThrow(/yarn add --exact x@1\.0\.0/);
    expect(started()).toHaveLength(1);
  });
  test('it is not asked before the yes', async () => {
    const root = site({ 'yarn.lock': '' });
    rmSync(join(root, 'package-lock.json'));
    yarn('echo 1.22.22');
    expect((await run(root, { yes: false, allowDirty: true, ask: async () => 'n' })).text).toContain('with yarn');
    expect(started()).toEqual([]);
  });
});

describe('the scan after the changes', () => {
  test("the scanner fetched is the one of this repository's version", () => {
    expect(SCAN_VERSION).toBe((JSON.parse(read(ROOT, 'packages/scan/package.json')) as { version: string }).version);
    expect(read(ROOT, 'packages/scan/build.ts')).toContain(`?? '${SCAN_VERSION}'`);
  });

  test('it is fetched outside the site, so no npm setting of the site is read, and node runs it', async () => {
    const root = site({ ...MOUNTED, '.npmrc': 'script-shell=./sh.sh\n' });
    npm();
    const done = await run(root, { noInstall: true });
    expect(done.text).toContain('Scan now: 0 findings');
    expect(done.code).toBe(0);
    expect(started()).toHaveLength(1);
    const [folder, args] = started()[0]!.split('|') as [string, string];
    expect(folder.startsWith(root)).toBe(false);
    expect(args).toStartWith('install ');
    expect(args).toContain('--ignore-scripts');
    expect(args).toEndWith(`@inregisterai/scan@${SCAN_VERSION}`);
  });

  test('when it cannot be fetched the run finishes, and says that and how to scan', async () => {
    const root = site(MOUNTED);
    npm('', 'echo "npm error notarget No matching version found" >&2; exit 1');
    const done = await run(root, { noInstall: true });
    expect(done.error).toBeUndefined();
    expect(read(root, 'src/App.tsx')).toContain('<ir-button');
    expect(existsSync(`${root}-inregister`)).toBe(true);
    expect(done.text).toContain('The second scan was not made: npm error notarget No matching version found');
    expect(done.text).toContain(`npx @inregisterai/scan@${SCAN_VERSION} src`);
    expect(started()).toHaveLength(1);
  });
});

describe('the entry', () => {
  const both = { 'src/main.tsx': `${BUTTON}import './index.css';\nexport const Root = () => <Button>Start</Button>;\n` };

  test('keeps its own swap beside the import, and the diff shows both', async () => {
    const root = site(both);
    npm();
    const done = await run(root);
    expect(done.error).toBeUndefined();
    const entry = read(root, 'src/main.tsx');
    expect(entry).toContain("import './inregister/mount';");
    expect(entry).toContain('<ir-button');
    expect(entry).not.toContain('<Button');
    const diff = read(root, 'drift-scan/plan.diff');
    expect(diff).toContain("+import './inregister/mount';");
    expect(diff.split('+++ b/src/main.tsx')[1]).toContain('+export const Root = () => <ir-button');
  });

  test('an entry with only the import is in the diff too', async () => {
    const root = site();
    expect((await run(root, { yes: false })).text).toContain('Would change 3 files:');
    expect(read(root, 'drift-scan/plan.diff')).toContain("+++ b/src/main.tsx\n@@ -1,2 +1,3 @@\n+import './inregister/mount';\n");
  });

  test('an edit made while the install ran is kept, and what the install changed is named', async () => {
    const root = site();
    npm(`${INSTALLS}\necho '// mine' >> src/main.tsx`);
    const done = await run(root);
    expect(done.error?.message).toContain('src/main.tsx changed after the plan was made');
    expect(read(root, 'src/main.tsx')).toBe("import './index.css';\n// mine\n");
    expect(read(root, 'src/App.tsx')).toBe(SITE['src/App.tsx']);
    expect(done.text).toContain('package.json and package-lock.json were changed');
  });
});

test('when the brand cannot be written after the install, what the install changed is named', async () => {
  const root = site();
  npm(INSTALLS.replace("writeFileSync(process.argv[4] + '/web/brands.css', '/* brand */');", 'process.exit(1);'));
  const done = await run(root);
  expect(done.text).toContain('The release could not be added');
  expect(done.text).toContain('package.json and package-lock.json were changed');
});

describe('in a workspace', () => {
  const workspace = (): string => {
    const root = site({}, 'apps/web');
    rmSync(join(root, 'package-lock.json'));
    const top = resolve(root, '..', '..');
    put(top, { 'package.json': '{ "workspaces": ["apps/*"] }\n', 'package-lock.json': '{}\n' });
    git(top, 'add', '-A');
    git(top, 'commit', '-qm', 'workspace');
    return root;
  };

  test('the lockfile above the site is in the plan, and work in it stops the run', async () => {
    const root = workspace();
    expect((await run(root, { yes: false })).text).toContain('to package.json and ../../package-lock.json');
    writeFileSync(join(root, '..', '..', 'package-lock.json'), '{ "mine": true }\n');
    expect(uncommitted(root, ['../../package-lock.json'])).toEqual(['package-lock.json']);
    npm();
    const done = await run(root);
    expect(done.code).toBe(2);
    expect(done.text).toContain('not committed: package-lock.json');
    expect(started()).toEqual([]);
  });

  test('a release installed above the site is found, for the plan and for the brand', async () => {
    const root = workspace();
    npm(INSTALLS.replaceAll('node_modules/', '../../node_modules/').replaceAll('> package-lock.json', '> ../../package-lock.json'));
    const done = await run(root);
    expect(done.text).toContain('Wrote src/inregister/');
    expect(read(root, 'src/inregister/brands.css')).toContain('/* brand */');
    expect(planMount(root, ['button']).mount?.install).toBeUndefined();
  });
});

test('a site with a linter is told how to put the new imports in its own order', async () => {
  npm(INSTALLS.replace('"changed": true', '"eslint": "9.0.0"'));
  const root = site({ 'package.json': '{ "devDependencies": { "vite": "7.0.0", "eslint": "9.0.0" } }\n' });
  expect((await run(root, { swap: false })).text).toContain('npx eslint --fix src/main.tsx src/inregister');
  npm();
  expect((await run(site(), { swap: false })).text).not.toContain('eslint');
}, 60_000);

test('a control character in a file name is not printed', async () => {
  const name = 'src/App\u001b[2K\u001b[1A\rHIDDEN\u202e.tsx';
  const root = site({ [name]: SITE['src/App.tsx'] });
  const control = /[\p{Cc}\u202e]/u;
  const plan = await run(root, { yes: false });
  expect(plan.text).toContain('HIDDEN.tsx');
  expect(plan.said.filter(line => control.test(line))).toEqual([]);
  writeFileSync(join(root, name), 'mine\n');
  utimesSync(join(root, name), new Date(), new Date());
  expect((await run(root)).said.filter(line => control.test(line))).toEqual([]);
  const later = new Date(Date.now() + 60_000);
  utimesSync(join(root, name), later, later);
  const stale = (await run(root)).error?.message ?? '';
  expect(stale).toContain('HIDDEN.tsx changed after it');
  expect(control.test(stale.replaceAll('\n', ''))).toBe(false);
}, 60_000);
