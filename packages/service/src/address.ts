/**
 * Turning a `sqlite:` or `file:` address into a local path, the same way on every system.
 *
 * These all work, on Windows as well as elsewhere:
 *
 *   sqlite:data/r.db            sqlite:C:/data/r.db        sqlite:C:\data\r.db
 *   sqlite:/var/lib/r.db        sqlite:///C:/data/r.db     sqlite:///var/lib/r.db
 *   file:data/store             file:C:/data/store         file:///C:/data/store
 *
 * A drive letter such as `C:` is part of the path. It is never read as a scheme, because the scheme is only what
 * comes before the first colon of the whole address, and the address always starts with `sqlite:` or `file:`.
 */
import path from 'node:path';

/** The few things of `node:path` the parsing uses. Pass `path.win32` to read Windows paths on any system. */
export type PathRules = Pick<typeof path.posix, 'resolve' | 'isAbsolute'>;

const DRIVE = /^[A-Za-z]:([\\/]|$)/;

/**
 * The local path an address names. `scheme` is `sqlite` or `file`, without the colon.
 * Relative paths are resolved from the folder the process runs in.
 */
export function addressToPath(url: string, scheme: 'sqlite' | 'file', rules: PathRules = path): string {
  if (!url.toLowerCase().startsWith(`${scheme}:`)) throw new Error(`"${url}" is not a ${scheme}: address.`);
  let rest = url.slice(scheme.length + 1);
  const query = rest.indexOf('?');
  if (query >= 0) rest = rest.slice(0, query);
  if (scheme === 'sqlite' && rest === ':memory:') return ':memory:';
  if (rest.startsWith('//')) {
    // The URL form: file:///C:/data or sqlite:///var/lib. What follows the two slashes is the host, which is empty.
    rest = rest.slice(2);
    if (rest.startsWith('localhost/')) rest = rest.slice('localhost'.length);
    if (!rest.startsWith('/')) throw new Error(`"${url}" has a host name in it. Write ${scheme}:///path for a path on this machine.`);
    try {
      rest = decodeURIComponent(rest);
    } catch {
      throw new Error(`"${url}" has a broken % escape in its path.`);
    }
    // The leading slash before a drive letter belongs to the URL form: /C:/data is C:/data.
    if (/^\/[A-Za-z]:([\\/]|$)/.test(rest)) rest = rest.slice(1);
  }
  if (rest === '') throw new Error(scheme === 'sqlite' ? 'A sqlite: address needs a file, such as sqlite:/data/registry.db, or sqlite::memory:.' : 'A file: address needs a folder, such as file:/data/registry.');
  // A bare drive such as "C:" would mean the current folder on that drive. Ask for a real path.
  if (DRIVE.test(rest) && rest.length <= 3 && scheme === 'sqlite') throw new Error(`"${url}" names a drive, not a file.`);
  return rules.resolve(rest);
}
