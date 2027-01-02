import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { check } from '../../check/src/index.ts';
import { loadDefinition, resolveToken } from '../../definition/src/index.ts';
import { sharedList } from '../../generate/src/web.ts';
import type { SharedList } from '../../generate/src/find.ts';
import type { Mapped } from './brand.ts';
import { COMMON_NAMES, draftBrand, mapCommonNames, readTokenFiles, stillNeeded, typedColours, withoutFills } from './brand.ts';
import { connectFiles, withSiteSettings } from './connect.ts';
import { librarySharedList, matchCards, readLibrary } from './cards.ts';
import type { CardDraft } from './cards.ts';
import { composeTodo } from './compose.ts';
import { libraryUsesIn, localValuesIn, matchUses, readMatches, stateTodo, swapTodo } from './libraries.ts';
import { templateUses } from './templates.ts';
import { readApi } from './api.ts';
import { backendJson, callsJson, callsLeftOut, draftCalls } from './contract.ts';
import type { CallDraft } from './contract.ts';
import { draftWords } from './draft.ts';
import type { FindingsFile } from './findings.ts';
import { filesUnder, findReleases, importSourceFolders, isApiSource, isInside, isSource, laravelComposer, libraryFolder, pathAliases, ProjectError, projectLines, readProjectConfig, tokenFiles } from './project.ts';
import { shown } from './safe.ts';
import { muiSiteSettings } from './connect-mui.ts';
import { raiseToFloors, readMuiThemes, readThemeSettings, siteModules } from './mui-theme.ts';
import { holdToTheCheck, readStarter, starterSettings } from './starter.ts';
import type { Moved } from './starter.ts';
import type { Raised, ThemeSetting } from './mui-theme.ts';
import { callTodo, componentTodo, makeTodo, todoMarkdown } from './todo.ts';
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
  /** A definition folder whose shared list the library is matched against. Default: the released library's shared list. */
  readonly against?: string;
  /**
   * The product's released library the draft is built on: a release folder, or its `library/` folder.
   * Default: the one release found in the project (an installed `@inregister/release`, or a `library/library.json` a few folders down).
   */
  readonly libraryRelease?: string;
  /** A recipes folder (`recipes/` of this repository, or a release's). With it, the library components the site uses are matched to recipes and listed on the to-do list. */
  readonly recipes?: string;
  readonly name?: string;
  /** The folder whose files may read the site's settings. Default: the project. */
  readonly readers?: string;
}

export interface DraftResult {
  readonly out: string;
  readonly words: number;
  readonly wordsLeftOut: number;
  /** Words the scan cut short that were read back in full from the source. */
  readonly wordsRestored: number;
  /** The released library the draft names, as a full path, or undefined when none was given or found. */
  readonly library?: string;
  /** Every release found in the project when none was given. More than one means none is named: say which with libraryRelease. */
  readonly releasesFound: readonly string[];
  readonly settings: number;
  /** Settings given from a name the site already used, such as `--foreground` for `--color-text`. Each is a comment line in the draft brand. */
  readonly mapped: readonly Mapped[];
  /** Every token file read: the ones named, and the ones they import. */
  readonly tokenFiles: readonly string[];
  readonly cards: readonly CardDraft[];
  readonly calls: readonly CallDraft[];
  /** Hand-written calls that could not be drafted. Each is on the to-do list with why. */
  readonly callsLeftOut: number;
  /** Uses of library components found, when recipes were given. */
  readonly swaps: number;
  /** The libraries they are from, as a person reads them. */
  readonly swapLibraries: readonly string[];
  /** Brand settings read from the site's MUI theme, after any were raised to the floors. */
  readonly themed: readonly ThemeSetting[];
  /** The theme values the floors would refuse, each moved to the nearest value that passes. */
  readonly raised: readonly Raised[];
  /** The starter brand that gave the settings the site did not, and how many it gave. Undefined with no release to take one from. */
  readonly starter?: { readonly id: string; readonly settings: number };
  /** Values the check refused in the draft brand, and what each became. */
  readonly moved: readonly Moved[];
  readonly todo: readonly TodoItem[];
  /** The site's names the brand holds as `--site-*`, those joined to a product setting, and why others were left. */
  readonly connect: { readonly names: readonly string[]; readonly joined: readonly string[]; readonly left: readonly { name: string; reason: string }[] };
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
  const files = readTokenFiles(tokenPaths);
  // A connected name is held at the value the cascade picks, which is not always the one written last.
  const connect = connectFiles(files.read.filter(path => isInside(project, path)), resolve(options.readers ?? project));
  const cascaded = new Map(files.tokens);
  for (const one of connect.connected) cascaded.set(one.name, one.value);
  const read = { ...files, tokens: withoutFills(cascaded) };
  const mapped = mapCommonNames(read.tokens);
  // MUI's createTheme, read from the site's own source. A setting the token files or a common name already gave is the site's CSS word, and stays.
  const sources = new Map(filesUnder(project, isSource).map(path => [shown(project, path), readFileSync(path, 'utf8')] as const));
  const modules = siteModules(sources, pathAliases(project).map(one => ({ prefix: one.prefix, to: one.folders.map(folder => shown(project, folder)) })));
  const themes = [...sources].flatMap(([file, text]) => (text.includes('createTheme') || text.includes('extendTheme') ? readMuiThemes(file, text, modules) : []));
  const given = new Set([...read.tokens.keys(), ...mapped.map(m => m.setting)]);
  const floored = raiseToFloors(readThemeSettings(themes).filter(s => !given.has(s.setting)));
  // The released library the draft is built on, and the starter it carries for the settings the site does not give.
  const releasesFound = options.libraryRelease === undefined ? findReleases(project) : [];
  const library = options.libraryRelease !== undefined ? libraryFolder(options.libraryRelease) : releasesFound.length === 1 ? releasesFound[0] : undefined;
  const own = new Set([...read.tokens.keys(), ...mapped.map(m => m.setting), ...floored.settings.map(s => s.setting)]);
  const sofar = Object.fromEntries([...read.tokens, ...mapped.map(m => [m.setting, m.value] as const), ...floored.settings.map(s => [s.setting, s.value] as const)]);
  const starter = library === undefined ? undefined : readStarter(library, resolveToken('--color-surface', sofar, {}));
  const added = starter === undefined ? [] : starterSettings(starter, own);
  // The site's own colours, corners, fonts and shadows go in as --site-*, and are then not copied in under their own names.
  const product = new Set([...Object.keys(starter?.tokens ?? {}), ...COMMON_NAMES.map(([setting]) => setting)]);
  const raw = stillNeeded(read.tokens, new Set(connect.connected.map(one => one.name)), product, [...mapped, ...floored.settings].map(one => one.value));
  const brand = draftBrand(raw, typedColours(file), read.read, project, mapped, floored.settings, floored.raised, starter === undefined ? undefined : { id: starter.id, settings: added });
  write(join(out, 'brands', 'draft.css'), brand);
  write(join(out, 'brands', 'shared.css'), '/* Settings every brand shares. */\n');

  // Words. Words the scan cut short are read back in full from the project's source.
  const words = draftWords(file, path => projectLines(project, path));
  // What a formatter shows for a missing value, which a recipe with a list needs (IR208).
  write(join(out, 'words', 'en.json'), json({ 'format.missing': 'Not known', ...words.words }));

  // Blocks: the library's exports, matched against the shared list. No card is written: a card that points at a
  // React component can never pass the check. A match uses the shared block; anything else is a to-do item.
  // A library is the package export folders the scan config names, and the folders its `shared.importSources` name.
  const libraryPaths = (options.library ?? [...config.libraries.map(p => resolve(project, p)), ...importSourceFolders(project, config.importSources)]).flatMap(p => filesUnder(resolve(p), isSource));
  const list: SharedList | undefined =
    options.against !== undefined ? sharedList(loadDefinition(resolve(options.against))) : library === undefined ? undefined : librarySharedList(library);
  const cards = matchCards(readLibrary(libraryPaths), list);
  mkdirSync(join(out, 'atoms'), { recursive: true });

  // Contract: the calls read from the site's own API layer, and those the scan found written by hand.
  const api = readApi(
    filesUnder(project, isApiSource).map(path => ({ file: relative(project, path), text: readFileSync(path, 'utf8') })),
    pathAliases(project).map(alias => ({ prefix: alias.prefix, folders: alias.folders.map(folder => relative(project, folder)) })),
    laravelComposer(project),
  );
  const readLines = (path: string): readonly string[] | undefined => projectLines(project, path);
  const calls = draftCalls(api.calls, file, readLines);
  const callsNotDrafted = callsLeftOut(file, readLines);
  write(join(out, 'contract', 'calls.json'), json(callsJson(calls)));
  // What the backend has, as far as the site's own calls say: each method and path, and no shape, which only a person knows.
  write(join(out, 'contract', 'backend.json'), json(backendJson(calls)));

  write(
    join(out, 'inregister.json'),
    json({
      name: options.name ?? 'Draft from a scan',
      brands: ['draft'],
      defaultBrand: 'draft',
      brandNames: { draft: 'Draft' },
      languages: ['en'],
      defaultLanguage: 'en',
      rightToLeft: [],
      targets: ['web'],
      ...(library === undefined ? {} : { library: relative(out, library) }),
    }),
  );
  for (const folder of ['compositions', 'pages']) mkdirSync(join(out, folder), { recursive: true });
  // A whole brand is held to the floors: what the check refuses in it is moved, and said.
  const moved = starter === undefined ? [] : holdToTheCheck(out, starter, own);

  // Added last, so a name is joined to a product setting by the value the check left there.
  const brandFile = join(out, 'brands', 'draft.css');
  // MUI's theme values go in under --site-mui-*, which the site's theme provider reads.
  const mui = muiSiteSettings(themes).map(one => ({ name: one.name, site: one.name, value: one.value, parts: false, ...(one.sameAs === undefined ? {} : { sameAs: one.sameAs }) }));
  const sited = withSiteSettings(readFileSync(brandFile, 'utf8'), { declared: connect.declared, connected: [...connect.connected, ...mui] });
  write(brandFile, sited.css);

  // The check is the only rulebook. Its refusals are the to-do list.
  const problems = check(loadDefinition(out));
  // The library components the site uses, and the recipe that stands in for each. The mapping is the recipes' own matches.
  const matches = options.recipes === undefined ? [] : readMatches(resolve(options.recipes));
  const code = options.recipes === undefined ? [] : filesUnder(project, isSource).map(path => ({ file: relative(project, path), text: readFileSync(path, 'utf8') }));
  const swaps = matchUses([...code.flatMap(one => libraryUsesIn(one.file, one.text, matches)), ...templateUses(project, matches)], matches);
  const todo = [...makeTodo(problems, file), ...swapTodo(swaps), ...stateTodo(code.flatMap(one => localValuesIn(one.file, one.text, matches))), ...composeTodo(file), ...callTodo(callsNotDrafted), ...api.items, ...componentTodo(cards, file, path => relative(project, path))].sort(
    (a, b) => b.clears - a.clears || b.where.length - a.where.length || a.code.localeCompare(b.code),
  );
  write(join(out, 'TODO.md'), todoMarkdown(todo));
  write(join(out, 'todo.json'), json(todo));
  return {
    out,
    words: Object.keys(words.words).length,
    wordsLeftOut: words.truncated.length,
    wordsRestored: words.restored,
    ...(library === undefined ? {} : { library }),
    releasesFound,
    settings: read.tokens.size + mapped.length + floored.settings.length,
    mapped,
    themed: floored.settings,
    raised: floored.raised,
    ...(starter === undefined ? {} : { starter: { id: starter.id, settings: added.length } }),
    moved,
    tokenFiles: read.read,
    cards,
    calls,
    callsLeftOut: callsNotDrafted.length,
    swaps: swaps.length,
    swapLibraries: [...new Set(swaps.map(one => one.libraryName ?? one.use.libraryName))],
    todo,
    connect: { names: connect.connected.map(one => one.name), joined: sited.joined, left: connect.left },
  };
}

export function readFindingsFile(path: string): string {
  if (!existsSync(path)) throw new ProjectError(`There is no file at ${path}.`);
  return readFileSync(path, 'utf8');
}
