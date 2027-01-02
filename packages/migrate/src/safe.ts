/**
 * A repository is not trusted. It must not choose what a run writes, with a link, or what it runs, with a program or a git
 * setting of its own. Every write into a site goes through `writeInside`, and every program is found by `findProgram`.
 */
import { randomBytes } from 'node:crypto';
import { accessSync, constants, existsSync, lstatSync, mkdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { isInside, ProjectError } from './project.ts';

const stats = (path: string): ReturnType<typeof lstatSync> | undefined => lstatSync(path, { throwIfNoEntry: false });

/** Says why `path` may not be written inside `project`, or answers with where the write goes. It changes nothing. */
function place(project: string, path: string): { folder: string; file: string } {
  const root = realpathSync(project);
  const target = resolve(path);
  const refuse = (why: string): never => {
    throw new ProjectError(`${target} ${why}, so it was not written.`);
  };
  // The nearest folder that is there says where the new ones would be made.
  let near = dirname(target);
  const missing: string[] = [];
  while (stats(near) === undefined && dirname(near) !== near) {
    missing.unshift(basename(near));
    near = dirname(near);
  }
  if (!existsSync(near)) refuse('is behind a link that leads nowhere');
  const folder = join(realpathSync(near), ...missing);
  if (!isInside(root, folder)) refuse(`is in a folder outside ${root}`);
  const file = join(folder, basename(target));
  const there = stats(file);
  if (there?.isSymbolicLink() === true) refuse('is a symbolic link');
  if (there !== undefined && !there.isFile()) refuse('is not a plain file');
  return { folder, file };
}

/** Checks a write before any is made, so a run that must refuse one has written none. */
export function canWrite(project: string, path: string): void {
  place(project, path);
}

/** Writes a file inside the project: to a new temporary file beside it, then renamed into its place. */
export function writeInside(project: string, path: string, content: string): void {
  const { folder, file } = place(project, path);
  mkdirSync(folder, { recursive: true });
  const mode = stats(file)?.mode;
  const scratch = join(folder, `.${basename(file)}.${randomBytes(6).toString('hex')}.tmp`);
  try {
    writeFileSync(scratch, content, { flag: 'wx', ...(mode === undefined ? {} : { mode: Number(mode) & 0o777 }) });
    renameSync(scratch, file);
  } finally {
    rmSync(scratch, { force: true });
  }
}

/** The top of what the project is part of: its git repository, unless that is the home folder or above, or else itself. */
function boundary(project: string): string {
  const root = realpathSync(project);
  const home = resolve(homedir());
  for (let folder = root; ; folder = dirname(folder)) {
    if (isInside(folder, home)) return root;
    if (existsSync(join(folder, '.git'))) return folder;
    if (dirname(folder) === folder) return root;
  }
}

/** True when the path, or what it leads to, is part of the project. */
export function inProject(project: string, path: string): boolean {
  const top = boundary(project);
  if (isInside(top, path)) return true;
  try {
    return isInside(top, realpathSync(path));
  } catch {
    return false;
  }
}

/** The PATH entries a program may be found on: absolute ones, outside the project. */
const searched = (project: string): string[] => (process.env['PATH'] ?? '').split(delimiter).filter(entry => isAbsolute(entry) && !inProject(project, entry));

/**
 * The full path of a program. Never found in the working folder, a relative PATH entry or the project (`npx` itself puts the
 * site's `node_modules/.bin` on PATH). On Windows only a `.exe` is answered, since nothing here runs through a shell.
 */
export function findProgram(name: string, project: string): string | undefined {
  const file = process.platform === 'win32' ? `${name}.exe` : name;
  for (const entry of searched(project)) {
    const path = join(entry, file);
    try {
      if (!statSync(path).isFile()) continue;
      accessSync(path, constants.X_OK);
    } catch {
      continue;
    }
    if (!inProject(project, path)) return path;
  }
  return undefined;
}

/** The environment a program is run in, so that what it starts in turn is not found in the project either. */
export function programEnv(project: string): NodeJS.ProcessEnv {
  return { ...process.env, PATH: searched(project).join(delimiter) };
}

/** npm's own script, so it can be run by Node with no shell on any system. Never a copy that is part of the project. */
export function npmScript(project: string): string | undefined {
  const near = dirname(process.execPath);
  return [process.env['npm_execpath'], join(near, 'node_modules', 'npm', 'bin', 'npm-cli.js'), join(near, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')].find(
    path => path !== undefined && isAbsolute(path) && path.endsWith('npm-cli.js') && existsSync(path) && !inProject(project, path),
  );
}

/** Site text for a terminal: no control character, so a file name cannot hide a line, move the cursor or turn the text round. */
export const plain = (text: string): string =>
  text
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/[\t\n\r]+/g, ' ')
    .replace(/[\p{Cc}\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/gu, '');

/** Why a program or a step failed, in one line: the end of what it wrote, without npm's note of where its log is. */
export function reasonOf(error: unknown): string {
  const wrote = (error as { stderr?: Buffer } | undefined)?.stderr?.toString() ?? '';
  const lines = wrote.split('\n').filter(line => line.trim() !== '' && !/complete log of this run|\.log$/.test(line));
  return lines.slice(-3).join(' ') || (error instanceof Error ? error.message.split('\n')[0]! : String(error));
}

/** A path from the project's root, with forward slashes, for a message. */
export const shown = (project: string, path: string): string => relative(project, path).split('\\').join('/');
