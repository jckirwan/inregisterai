import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { check } from '../../check/src/index.ts';
import { loadDefinition } from '../../definition/src/index.ts';
import { sharedList } from '../../generate/src/web.ts';
import type { SharedList } from '../../generate/src/find.ts';
import { draftBrand, readTokens, typedColours } from './brand.ts';
import { cardJson, matchCards, readLibrary } from './cards.ts';
import type { CardDraft } from './cards.ts';
import { callsJson, draftCalls, readSources } from './contract.ts';
import type { CallDraft } from './contract.ts';
import { draftWords } from './draft.ts';
import type { FindingsFile } from './findings.ts';
import { filesUnder, isInside, isSource, ProjectError, readProjectConfig, tokenFiles } from './project.ts';
import { makeTodo, todoMarkdown } from './todo.ts';
import type { TodoItem } from './todo.ts';

export interface DraftOptions {
  /** The scanned project's folder. */
  readonly project: string;
  /** Where the draft is written. Never inside the project. */
  readonly out: string;
  /** Token CSS files or folders. Default: what the project's scan config names. */
  readonly tokens?: readonly string[];
  /** Files or folders holding the shared library's components. Default: the scan config's package export entries. */
  readonly library?: readonly string[];
  /** A definition folder whose shared list the library is matched against. With none, every export is new. */
  readonly against?: string;
  readonly name?: string;
}

export interface DraftResult {
  readonly out: string;
  readonly words: number;
  readonly wordsLeftOut: number;
  readonly settings: number;
  readonly cards: readonly CardDraft[];
  readonly calls: readonly CallDraft[];
  readonly todo: readonly TodoItem[];
}

function write(file: string, text: string): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** Writes a draft definition from a scan and the project it scanned, then runs the check on it and writes what it refuses as a to-do list. */
export function draftDefinition(file: FindingsFile, options: DraftOptions): DraftResult {
  const project = resolve(options.project);
  const out = resolve(options.out);
  if (!existsSync(project)) throw new ProjectError(`There is no project folder at ${project}.`);
  if (isInside(project, out)) throw new ProjectError(`The draft must not be written inside the scanned project (${project}). Choose another folder.`);
  const config = readProjectConfig(project);

  // Brand: the project's own token settings.
  const tokenPaths = tokenFiles(project, options.tokens ?? [], config);
  const brand = draftBrand(readTokens(tokenPaths), typedColours(file), tokenPaths, project);
  write(join(out, 'brands', 'draft.css'), brand);
  write(join(out, 'brands', 'shared.css'), '/* Settings every brand shares. */\n');

  // Words.
  const words = draftWords(file);
  write(join(out, 'words', 'en.json'), json(words.words));

  // Blocks: the library's exports, matched against a shared list.
  const libraryPaths = (options.library ?? config.libraries.map(p => resolve(project, p))).flatMap(p => filesUnder(resolve(p), isSource));
  const list: SharedList | undefined = options.against === undefined ? undefined : sharedList(loadDefinition(resolve(options.against)));
  const cards = matchCards(readLibrary(libraryPaths), list);
  for (const card of cards) {
    if (card.match === 'matched') continue;
    write(join(out, 'blocks', `${card.name}.json`), json(cardJson(card, relative(join(out, 'blocks'), card.export.file))));
  }

  // Contract: RTK Query endpoints and calls the scan found written by hand.
  const calls = draftCalls(readSources(filesUnder(project, isSource)), file);
  write(join(out, 'contract', 'calls.json'), json(callsJson(calls)));

  write(
    join(out, 'inregister.json'),
    json({ name: options.name ?? 'Draft from a scan', brands: ['draft'], defaultBrand: 'draft', brandNames: { draft: 'Draft' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'] }),
  );
  for (const folder of ['compositions', 'pages']) mkdirSync(join(out, folder), { recursive: true });

  // The check is the only rulebook. Its refusals are the to-do list.
  const problems = check(loadDefinition(out));
  const todo = makeTodo(problems, file);
  write(join(out, 'TODO.md'), todoMarkdown(todo));
  write(join(out, 'todo.json'), json(todo));
  return { out, words: Object.keys(words.words).length, wordsLeftOut: words.truncated.length, settings: readTokens(tokenPaths).size, cards, calls, todo };
}

export function readFindingsFile(path: string): string {
  if (!existsSync(path)) throw new ProjectError(`There is no file at ${path}.`);
  return readFileSync(path, 'utf8');
}
