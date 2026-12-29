/** Which file on disk an address of the tool's own server means. */
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

/** The parts of an address, decoded. Null when it is not one this server would write: a bad escape, a backslash or a NUL. */
export function partsOf(pathname: string): string[] | null {
  let path: string;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  return path.includes('\\') || path.includes('\0') ? null : path.split('/').slice(1);
}

/** The file the parts name in `folder`, or null when that is not a file inside it. */
export function inside(folder: string, parts: readonly string[]): string | null {
  if (parts.some(part => part.includes('\\') || part.includes('\0'))) return null;
  const root = resolve(folder);
  const target = resolve(join(root, ...parts));
  const way = relative(root, target);
  return way === '' || way === '..' || way.startsWith(`..${sep}`) || isAbsolute(way) ? null : target;
}
