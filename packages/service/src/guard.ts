/**
 * The registry never sends out what fails the check (record 0126). The door holds a `register` to that. This holds the
 * other ways in to it: content handed to a page, files changed outside the service, and saved files laid back at start.
 */
import { loadDefinition, ownValue } from '@inregister/definition';
import type { Definition, PageCard } from '@inregister/definition';
import { TooMuchFound, check, roomFor } from '../../check/src/index.ts';
import type { Problem } from '../../check/src/index.ts';
import { saidWithin } from './place.ts';

/** What the registry is not taking, and why. */
export interface Held {
  /** The first problem, in one line. */
  readonly reason: string;
  /** How many there are. */
  readonly problems: number;
}

const problemKey = (problem: Problem): string => JSON.stringify([problem.code, problem.where, problem.message]);
const problem = (message: string, where: string, fix: string): Problem => ({ code: 'IR900', severity: 'error', message, where, fix });

/** The errors in `after` that `before` does not have: the same rule a `register` is held to. */
export function newErrors(after: readonly Problem[], before: readonly Problem[]): Problem[] {
  const old = new Set(before.map(problemKey));
  // A definition too big for the check to follow to its end (IR672) may hide what was added.
  return after.filter(one => one.severity === 'error' && (one.code === 'IR672' || !old.has(problemKey(one))));
}

/** Why a definition that could not even be read is not one. The folder's place on this machine is left out, for `/health` says this aloud. */
export function unreadable(thrown: unknown, root: string): Problem {
  const said = root === '' ? (thrown instanceof Error ? thrown.message : String(thrown)) : saidWithin(root, thrown);
  return problem(`The definition could not be read: ${said}`, '(the definition folder)', 'Put the file right. The check names it.');
}

export const held = (problems: readonly Problem[]): Held => {
  const [first] = problems;
  return { reason: first === undefined ? '' : `${first.code}: ${first.message} (${first.where})`, problems: problems.length };
};

/** The errors of the definition in a folder, or the one that stops it being read. */
export function failures(root: string): Problem[] {
  try {
    return check(loadDefinition(root)).filter(one => one.severity === 'error');
  } catch (thrown) {
    return [unreadable(thrown, root)];
  }
}

const found = new WeakMap<Definition, Problem[]>();
const asItStands = (definition: Definition): Problem[] => {
  let known = found.get(definition);
  if (known === undefined) found.set(definition, (known = check(definition)));
  return known;
};

/**
 * What is wrong with content handed to a page: what a `register` would say of the same content in every language. The
 * page is checked as if it kept the content in its files, so a page whose content is handed in is held to the same rules.
 */
export function contentProblems(definition: Definition, page: string, content: unknown): Problem[] {
  const card = ownValue(definition.entries, page) as PageCard | undefined;
  const kept = card?.content;
  const address = `/content/${page}`;
  if (card === undefined || kept === undefined) return [problem(`"${page}" takes no content.`, address, 'Give its page card a "content" with a key and a shape, or hand the content to a page that has one.')];
  const { key, shape } = kept;
  const { languages, defaultLanguage } = definition.manifest;
  // Only this page is given the content. Another page with the same key is left out of it.
  const entries = Object.fromEntries(
    Object.entries(definition.entries).map(([name, one]) => {
      const other = one.level === 'page' ? (one as PageCard).content : undefined;
      if (name === page) return [name, { ...one, content: { key, shape } }];
      return [name, other?.key === key ? { ...one, content: { ...other, handedIn: true } } : one];
    }),
  );
  const candidate = { ...definition, entries, content: { ...definition.content, [key]: Object.fromEntries(languages.map(language => [language, content])) } } as Definition;
  const before = asItStands(definition);
  const room = roomFor(before);
  let after: Problem[];
  try {
    after = check(candidate, { room: { errors: room.errors + 1000, letters: room.letters + 1024 * 1024 } });
  } catch (thrown) {
    if (!(thrown instanceof TooMuchFound)) return [unreadable(thrown, '')];
    return [problem('This content has too many problems to list.', address, 'Send content of the shape on the page card.')];
  }
  // The content is one, so a problem of it is said once, not once for each language.
  const files = languages.map(language => `content/${key}.${language}.json`);
  const own = `content/${key}.${defaultLanguage}.json`;
  const old = new Set(before.map(problemKey));
  return after
    .filter(one => one.severity === 'error' && !files.some(file => file !== own && one.where.startsWith(file)) && (one.where.startsWith(own) || !old.has(problemKey(one))))
    .map(one => ({ ...one, where: one.where.split(own).join(address) }));
}
