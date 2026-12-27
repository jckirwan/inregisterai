/**
 * The clean-up of unused files (record 0135). A file's address holds the hash of its bytes, and a site built a month ago may
 * still ask for it, while the registry keeps no old versions and no list of releases. So it cannot tell, of a file nothing
 * names now, whether something once did. What it can tell is which files nothing has named since they were stored: it
 * lists each new one in `uploads.json`, and strikes it the first time an accepted change writes its hash. The clean-up
 * takes out only those. It lists them first, and removes only the ones asked for by name.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** The list of stored files nothing has named yet, in the definition folder, so a store keeps it with the files. */
export const UPLOADS_FILE = 'uploads.json';

const HASH = /^[0-9a-f]{64}$/;

/** The files stored and never named. A list that cannot be read gives none: nothing is then taken out. */
export function neverNamed(root: string): string[] {
  try {
    const { unnamed } = JSON.parse(readFileSync(join(root, UPLOADS_FILE), 'utf8')) as { unnamed?: unknown };
    return Array.isArray(unnamed) ? unnamed.filter((hash): hash is string => typeof hash === 'string' && HASH.test(hash)) : [];
  } catch {
    return [];
  }
}

export const uploadsText = (unnamed: readonly string[]): string =>
  `${JSON.stringify({ note: 'Written by the registry: stored files that nothing has named since they were uploaded. The clean-up takes out only these.', unnamed: [...unnamed].sort() }, null, 2)}\n`;

/**
 * Which of these hashes some file under the folders names: every file there but the stored files themselves and the list,
 * so a canned answer or a hand edit counts as much as a card does.
 */
export function namedIn(folders: readonly string[], hashes: readonly string[]): Set<string> {
  const found = new Set<string>();
  if (hashes.length === 0) return found;
  for (const folder of folders) {
    if (!existsSync(folder)) continue;
    for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const path = join(entry.parentPath, entry.name);
      const name = relative(folder, path).split(sep).join('/');
      if (name === UPLOADS_FILE || name.startsWith('assets/files/')) continue;
      const text = readFileSync(path, 'utf8');
      for (const hash of hashes) if (text.includes(hash)) found.add(hash);
    }
  }
  return found;
}
