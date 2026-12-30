/** What the classes of a dark area point at, read from the stylesheet they are written in. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const styles = readFileSync(join(import.meta.dir, '..', 'src', 'styles.css'), 'utf8');

/** Each setting a utility names, with what it points it at. */
export function settingsOf(utility: string): Readonly<Record<string, string>> {
  const start = styles.indexOf(`@utility ${utility} {`);
  if (start === -1) throw new Error(`styles.css has no utility ${utility}.`);
  const body = styles.slice(start, styles.indexOf('\n}\n', start));
  return Object.fromEntries([...body.matchAll(/^ +(--[\w-]+): ([^;]+);$/gm)].map(found => [found[1] as string, found[2] as string]));
}

/** What an inverse panel hands to what it holds. */
export const INVERSE_SETTINGS = { ...settingsOf('ir-area'), ...settingsOf('ir-inverse') };
/** What a stack filled with a wash hands to what it holds. */
export const FILLED_SETTINGS = { ...settingsOf('ir-area'), ...settingsOf('ir-filled') };
