/**
 * Where the registry may write. Every write and every removal of a definition's files asks `placeIn` for the place first, so
 * whatever name reached it, nothing outside the definition's own folder is touched.
 */
import { readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { isInside, realPlace } from '@inregister/definition';

/** Said of a path that does not lead to a place inside the folder. */
export class OutsideFolder extends Error {}

/**
 * The full path of a definition's file, when its real place is below `root`: links are followed, and of a file that is not
 * there yet, the nearest folder that is. `others` are folders this one path may also be in. Throws `OutsideFolder` for any other.
 */
export function placeIn(root: string, path: string, others: readonly string[] = []): string {
  const no = (): OutsideFolder => new OutsideFolder(`"${path.slice(0, 120)}" is not a place inside the definition folder.`);
  if (path === '' || isAbsolute(path) || path.includes('\0')) throw no();
  const target = resolve(root, path);
  let inside: boolean;
  try {
    const real = realPlace(target);
    inside = [root, ...others].some(folder => isInside(realPlace(folder), real));
  } catch {
    throw no();
  }
  if (!inside) throw no();
  return target;
}

/** What went wrong, in words, with the folder's place on this machine left out. */
export function saidWithin(root: string, thrown: unknown): string {
  let said = thrown instanceof Error ? thrown.message : String(thrown);
  const places = [root];
  try {
    places.push(realpathSync(root));
  } catch {
    // A folder that is not there has one name.
  }
  for (const place of places.sort((a, b) => b.length - a.length)) said = said.split(`${place}${sep}`).join('').split(place).join('.');
  return said;
}

/**
 * Finds names that differ only in capital letters. Some disks hold two such names as one file, so writing or taking out one
 * would reach the other. One finder is made for each change, and reads each folder once.
 */
export function capitalsFinder(root: string): (path: string) => string | undefined {
  const folders = new Map<string, Map<string, string[]>>();
  const namesIn = (folder: string): Map<string, string[]> => {
    let names = folders.get(folder);
    if (names === undefined) {
      folders.set(folder, (names = new Map()));
      try {
        for (const name of readdirSync(folder)) names.set(name.toLowerCase(), [...(names.get(name.toLowerCase()) ?? []), name]);
      } catch {
        // A folder that is not there yet holds nothing.
      }
    }
    return names;
  };
  /** The file or folder already there, or already asked about, that `path` differs from only in its capital letters. */
  return path => {
    const target = resolve(root, path);
    // Outside the definition only the file's own name is looked at.
    const steps = isInside(resolve(root), target) ? relative(root, target).split(sep) : [basename(target)];
    let at = isInside(resolve(root), target) ? resolve(root) : dirname(target);
    for (const step of steps) {
      const names = namesIn(at);
      const same = names.get(step.toLowerCase());
      if (same === undefined) names.set(step.toLowerCase(), [step]);
      else if (!same.includes(step)) return relative(root, join(at, same[0] ?? ''));
      at = join(at, step);
    }
    return undefined;
  };
}
