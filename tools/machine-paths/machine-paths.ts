/**
 * A package must not say who built it. A bundler may write where a file stood into what it makes, with the name of the person in it.
 * Each package's build asks here before it says it is built.
 */
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..', '..');
const real = (path: string): string => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

/** The files of a folder that hold one of the paths: the repository, the home folder or the temp folder of this machine, unless others are given. */
export function machinePaths(folder: string, paths: readonly string[] = [ROOT, homedir(), tmpdir()].flatMap(path => [path, real(path)])): string[] {
  // The first slash is left out, since a path from another folder, such as `../../Users/a`, has none of its own. A folder such as
  // `/tmp` or `/root` names nobody, and its name is a word like any other.
  const looked = [...new Set(paths)].map(path => path.replace(/^[\\/]+|[\\/]+$/g, '')).filter(path => /[\\/]/.test(path));
  const forms = looked.flatMap(path => (path.includes('\\') ? [path, path.split('\\').join('\\\\'), path.split('\\').join('/')] : [path]));
  const holds = forms.map(path => new RegExp(`${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`));
  return (readdirSync(folder, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => join(entry.parentPath, entry.name))
    .filter(file => {
      const text = readFileSync(file, 'latin1');
      return holds.some(one => one.test(text));
    })
    .map(file => file.slice(folder.length + 1).split('\\').join('/'))
    .sort();
}

/** Stops a build whose files hold a path of this machine. */
export function refuseMachinePaths(folder: string, paths?: readonly string[]): void {
  const found = machinePaths(folder, paths);
  if (found.length > 0) throw new Error(`A path of this machine is in ${found.join(', ')}, so the package is not to be published.`);
}
