/** What `migrate` with no command finds out about the site it is run in. It only reads, apart from running the scan as its own process. */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { filesUnder, findReleases, isCss, isInside, isSource, ProjectError } from './project.ts';
import { parseFindings } from './findings.ts';
import { inMountFolder } from './mount.ts';
import { findProgram, npmScript, programEnv } from './safe.ts';
import type { FindingsFile } from './findings.ts';

/** The scanner this version of migrate runs when the site has none installed. Exact, so a re-scan does not change under a person. */
export const SCAN_VERSION = '0.4.0';

export interface Site {
  /** The folder migrate runs in, which is where the scan was run: it holds `drift-scan/`. */
  readonly root: string;
  /** The scanned folder, from the root. Empty when the root itself was scanned. */
  readonly scanned: string;
  /** The findings, with each file named from the root. */
  readonly findings: FindingsFile;
}

const slashes = (path: string): string => path.split(sep).join('/');

/** Files that are the product's release or its output, never the site's own to change. */
const notVendor = (root: string) => (path: string): boolean => !slashes(relative(root, path)).split('/').includes('vendor');

/** The site in this folder. Says exactly what to run when there is no scan, or the source changed after it. */
export function readSite(root: string): Site {
  const file = join(root, 'drift-scan', 'findings.json');
  const scanFirst = 'npx @inregisterai/scan src';
  if (!existsSync(file)) throw new ProjectError(`There is no drift-scan/findings.json here. From the site's own folder, run:\n\n  ${scanFirst}\n\n(Name the folder your source is in, if it is not src.) Then run this again.`);
  const read = parseFindings(readFileSync(file, 'utf8'));
  const folder = resolve(root, read.folder);
  if (!isInside(root, folder)) throw new ProjectError(`The scan was of ${folder}, which is not inside this folder. Run the scan from the site's own folder:\n\n  ${scanFirst}`);
  if (!existsSync(folder)) throw new ProjectError(`The scan was of ${read.folder}, which is not here. Run it again from the site's own folder:\n\n  ${scanFirst}`);
  const scanned = slashes(relative(root, folder));
  const at = statSync(file).mtimeMs;
  const newer = filesUnder(folder, name => isSource(name) || isCss(name)).find(path => statSync(path).mtimeMs > at);
  if (newer !== undefined) throw new ProjectError(`The scan is older than the source: ${slashes(relative(root, newer))} changed after it. Run the scan again, then this:\n\n  npx @inregisterai/scan ${scanned === '' ? '.' : scanned}`);
  const findings = read.findings.map(one => ({ ...one, file: scanned === '' ? one.file : `${scanned}/${one.file}` })).filter(one => !inMountFolder(root, one.file));
  return { root, scanned, findings: { folder: read.folder, findings } };
}

/** CSS files that name the site's own settings in `:root`, for a site whose scan config does not list them. */
export function findTokenFiles(root: string): string[] {
  return filesUnder(root, isCss)
    .filter(notVendor(root))
    .filter(path => !/(^|[\\/])(ir-atoms|brands|blocks|tailwind)\.css$/.test(path) && /:root\b[^{}]*\{[^}]*--[\w-]+\s*:/.test(readFileSync(path, 'utf8')));
}

/**
 * Says which `ir-` elements the site can draw today. A bare `<ir-button>` with nothing registered is an empty box, so a use is
 * only swapped when the release is in the site, something defines the blocks, both stylesheets are loaded and the block is imported.
 */
export function drawable(root: string): (tag: string) => boolean {
  const installed = ['@inregister', '@inregisterai'].some(scope => existsSync(join(root, 'node_modules', scope, 'release')));
  if (!installed && findReleases(root).length === 0) return () => false;
  const text = filesUnder(root, name => isSource(name) || isCss(name) || name.endsWith('.html'))
    .filter(notVendor(root))
    .map(path => readFileSync(path, 'utf8'))
    .join('\n');
  if (!/\bdefineBlocks\s*\(|customElements\.define\s*\(/.test(text) || !text.includes('ir-atoms.css') || !text.includes('brands.css')) return () => false;
  const every = /['"](?:@inregister(?:ai)?\/release|[^'"\n]*inregister[^'"\n]*\/web\/index(?:\.js)?)['"]/.test(text);
  return tag => {
    const name = tag.replace(/^ir-/, '');
    return /^[a-z-]+$/.test(name) && (every || new RegExp(`['"][^'"\\n]*(?:inregister[^'"\\n]*|release/)blocks/${name}(?:\\.js)?['"]`).test(text));
  };
}

/** The scanner installed where the site would resolve it from. */
function installedScan(root: string): string | undefined {
  for (let folder = root; ; folder = dirname(folder)) {
    const cli = join(folder, 'node_modules', '@inregisterai', 'scan', 'dist', 'cli.js');
    if (existsSync(cli)) return cli;
    if (dirname(folder) === folder) return undefined;
  }
}

/** Refuses a reports folder the scanner could be led out of: it writes there itself, so no file in it may be a link. */
function plainReports(root: string): void {
  const reports = join(root, 'drift-scan');
  if (!existsSync(reports)) return;
  if (!isInside(realpathSync(root), realpathSync(reports))) throw new ProjectError('drift-scan leads outside this folder, so nothing is written there.');
  for (const name of readdirSync(reports)) if (lstatSync(join(reports, name)).isSymbolicLink()) throw new ProjectError(`drift-scan/${name} is a symbolic link, so the scan was not run again.`);
}

/**
 * Scans the site again, in a process of its own (0026: migrate never imports the scanner). Every part is one argument; there
 * is no shell. The scanner installed in the site is the one program of the site's that is run, and only after the person has
 * said yes to the changes.
 */
export function rescan(site: Site): void {
  plainReports(site.root);
  const folder = site.scanned === '' ? '.' : site.scanned.startsWith('-') ? `./${site.scanned}` : site.scanned;
  const run = (command: string, args: readonly string[]): void => void execFileSync(command, args, { cwd: site.root, env: programEnv(site.root), stdio: ['ignore', 'ignore', 'pipe'] });
  const own = installedScan(site.root);
  if (own !== undefined) return run(process.execPath, [own, folder]);
  const args = ['exec', '--yes', `--package=@inregisterai/scan@${SCAN_VERSION}`, '--', 'inregisterai-scan', folder];
  const script = npmScript(site.root);
  if (script !== undefined) return run(process.execPath, [script, ...args]);
  const npm = findProgram('npm', site.root);
  if (npm === undefined) throw new ProjectError('npm was not found outside this folder.');
  run(npm, args);
}

/**
 * The files among these with work git does not hold yet, or undefined when the folder is not in git and nothing can be said.
 *
 * A repository's own config can name programs for `git status` to run. The file system monitor and the hooks are turned off,
 * and so is every filter driver the repository (not the person) sets up. Submodules are not entered, since each has a config
 * of its own, and nothing is fetched.
 */
export function uncommitted(root: string, files: readonly string[]): string[] | undefined {
  if (files.length === 0) return [];
  const git = findProgram('git', root);
  if (git === undefined) return undefined;
  const env = { ...programEnv(root), GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1' };
  const run = (args: readonly string[]): string => execFileSync(git, args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const off = ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', '-c', 'protocol.allow=never'];
  try {
    for (const name of repositoryFilters(run)) off.push('-c', `filter.${name}.clean=`, '-c', `filter.${name}.smudge=`, '-c', `filter.${name}.process=`, '-c', `filter.${name}.required=false`);
    const out = run([...off, '--literal-pathspecs', 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--ignored', '--ignore-submodules=all', '--', ...files]);
    return out.split('\0').filter(Boolean).map(line => line.slice(3));
  } catch {
    return undefined;
  }
}

/** The filter drivers set in the repository's own config. Reading the config runs nothing. A name `-c` cannot carry stops the run. */
function repositoryFilters(run: (args: readonly string[]) => string): string[] {
  let out: string;
  try {
    out = run(['config', '--show-scope', '--null', '--name-only', '--get-regexp', '^filter\\..*\\.(clean|smudge|process|required)$']);
  } catch (error) {
    // git answers 1 when no setting matches. Anything else means the config could not be read.
    if ((error as { status?: number }).status === 1) return [];
    throw error;
  }
  const parts = out.split('\0');
  const names = new Set<string>();
  for (let i = 0; i + 1 < parts.length; i += 2) {
    if (parts[i] !== 'local' && parts[i] !== 'worktree') continue;
    const name = parts[i + 1]!.replace(/^filter\./, '').replace(/\.(clean|smudge|process|required)$/, '');
    if (name.includes('=')) throw new ProjectError('The repository sets up a git filter that cannot be turned off.');
    names.add(name);
  }
  return [...names];
}

/** A folder that exists and holds anything. */
export const holdsFiles = (folder: string): boolean => existsSync(folder) && (!statSync(folder).isDirectory() || readdirSync(folder).length > 0);
