import { hasWildcard, normalisePattern, patternMatches } from './glob.ts';

/** True when the text is a whole number of 1 or more, such as "2". */
export function isDepth(groupBy: string): boolean {
  return /^[1-9]\d*$/.test(groupBy.trim());
}

/** True when `--group-by` or the config's `groupBy` is usable: a depth, or a pattern with a wildcard. */
export function isGroupBy(groupBy: string): boolean {
  return isDepth(groupBy) || hasWildcard(groupBy);
}

function leading(file: string, depth: number): string {
  const parts = normalisePattern(file).split('/');
  // The last part is the file name, so a file at the top of the scan is in ".".
  const folders = parts.slice(0, -1).slice(0, depth);
  return folders.length === 0 ? '.' : folders.join('/');
}

/**
 * The folder a file counts under. `groupBy` is a whole number (the first n folders of the path) or a glob such
 * as `apps/plugins/*` (a file under a matching folder counts under that folder; any other file counts by its
 * first folder).
 */
export function folderOf(file: string, groupBy: string): string {
  if (isDepth(groupBy)) return leading(file, Number(groupBy));
  const parts = normalisePattern(file).split('/');
  const folderParts = normalisePattern(groupBy).split('/').filter(part => part !== '').length;
  if (parts.length - 1 >= folderParts) {
    const candidate = parts.slice(0, folderParts).join('/');
    if (patternMatches(groupBy, candidate)) return candidate;
  }
  return leading(file, 1);
}
