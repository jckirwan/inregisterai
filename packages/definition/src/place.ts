/**
 * Where a name or a path may lead. A name in a definition may become the name of a file, and a card may name a file of code.
 * The door, the loader and the check all hold both to the rules here.
 */
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

/** The most letters a name may have, so it fits in a file's name with a language and an ending after it. */
export const MOST_FILE_NAME = 100;
/** Letters, digits, `_`, `-` and dots, with no dot or hyphen first: never a step to another folder. */
const FILE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
/** The same rule in words, for the fix of a problem. */
export const FILE_NAME_WORDS = `Use letters, digits, dots, hyphens and underscores, starting with a letter or a digit, at most ${MOST_FILE_NAME} of them, such as "team.list".`;

/** Whether a name can be the name of a file. One every object already has, such as "constructor", cannot. */
export const isFileName = (name: unknown): boolean => typeof name === 'string' && name.length <= MOST_FILE_NAME && FILE_NAME.test(name) && !(name in {});

/** Whether a path is below a folder, and not the folder itself. Both are given as they really are, with links followed. */
export function isInside(folder: string, path: string): boolean {
  const step = relative(folder, path);
  return step !== '' && step !== '..' && !step.startsWith(`..${sep}`) && !isAbsolute(step);
}

/**
 * Where a path really is, with every link followed. Of a path that is not there yet, the nearest folder that is there is
 * followed. Throws for a link that leads nowhere. The system's own way is used, since the other may open the file.
 */
export function realPlace(path: string): string {
  const rest: string[] = [];
  for (let at = resolve(path); ; at = dirname(at)) {
    if (lstatSync(at, { throwIfNoEntry: false }) !== undefined) return join(realpathSync.native(at), ...rest);
    if (dirname(at) === at) return join(at, ...rest);
    rest.unshift(basename(at));
  }
}

/** The most bytes one file of code may have. The largest of the product's own is well under a tenth of it. */
export const MOST_CODE_BYTES = 500_000;

/** The text of a file of code, or why it is not read. */
export type CodeRead = { readonly text: string; readonly real: string } | { readonly why: string };

/**
 * Reads a file of code that a card names. It must be an ordinary file, of at most `MOST_CODE_BYTES`, and really in one of
 * `homes` (real folders). `undefined` when nothing is there.
 */
export function readCode(path: string, homes: readonly string[]): CodeRead | undefined {
  try {
    if (!existsSync(path)) return undefined;
    // Asked before anything opens it. A pipe or a device may never answer.
    const found = statSync(path);
    if (!found.isFile()) return { why: 'is not an ordinary file, so it is not read' };
    const real = realpathSync.native(path);
    if (!homes.some(home => isInside(home, real))) return { why: 'is outside the definition and the folders named in "registerFrom", so it is not read' };
    if (found.size > MOST_CODE_BYTES) return { why: `is larger than ${MOST_CODE_BYTES} bytes, so it is not read` };
    return { text: readFileSync(real, 'utf8'), real };
  } catch {
    return { why: 'cannot be read' };
  }
}

/** The relative paths a file of code imports or exports from, but not a type alone, which makes nothing. Its time grows with the text and no faster. */
export function importedPaths(text: string): string[] {
  const found: string[] = [];
  // A path is in quotes, and the words that import it are between its first quote and the mark before that. So each part
  // of the text between two marks is read once.
  let before = -1;
  let word = -1;
  let opened: { readonly at: number; readonly imports: boolean } | undefined;
  for (const { index } of text.matchAll(/['"`;()]/g)) {
    const quote = text[index] === "'" || text[index] === '"';
    if (quote && opened !== undefined) {
      if (opened.imports && index > opened.at + 1) found.push(text.slice(opened.at + 1, index));
      opened = undefined;
    }
    if (quote && /^\.{1,2}\/[^'"]/.test(text.slice(index + 1, index + 5))) opened = { at: index, imports: bringsIn(text.slice(before + 1, index), text[before] === '(' && word === before) };
    // `import(` is the one that loads as it runs.
    if (text[index] === '(' && /\bimport$/.test(text.slice(Math.max(0, index - 7), index))) word = index;
    before = index;
  }
  return found;
}

/** Whether the words just before a quoted path import it. `called` is true when they follow `import(`. */
function bringsIn(words: string, called: boolean): boolean {
  const said = words.trimEnd();
  if (called) return said === '';
  if (said !== words && /\bimport$/.test(said.slice(-7))) return true;
  if (!/\bfrom$/.test(said.slice(-5))) return false;
  return /\bimport\s+(?!\s|type\b)/.test(said) || /\bexport\s+(?!\s|type\b)/.test(said.slice(said.lastIndexOf('=') + 1));
}
