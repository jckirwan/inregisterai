import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { draftDefinition, readFindingsFile } from './draft-definition.ts';
import { FindingsError, parseFindings } from './findings.ts';
import { importLineFor, PLAIN_TAG } from './codemods.ts';
import { formatDiff, planFixes, verifyCleared, writeFixes } from './fix.ts';
import type { FixOptions } from './fix.ts';
import { checkRecipes, readBlocks } from './check-recipes.ts';
import { readMatches } from './libraries.ts';
import { openByHandle } from './open-by-handle.ts';
import { ProjectError, readProjectConfig } from './project.ts';
import { slotsToEntries } from './entries.ts';
import { upgradeDefinition } from './upgrade.ts';
import { groupSidebars } from './sidebar-groups.ts';
import { runGuided } from './guided.ts';
import { plain } from './safe.ts';
import { bundledRecipes } from './recipes-folder.ts';

const USAGE = [
  'Usage:',
  '  migrate [--yes] [--allow-dirty] [--swap] [--no-install] [--release-package <tarball>] [--registry <address>] [--out <folder>] [--recipes <folder>]    after npx @inregisterai/scan src',
  '      connects your settings to the brand. No library component is swapped unless you add --swap: then those with one right answer are, where the site can draw them and has no dark look',
  '  migrate draft <findings.json> --out <folder> [--project <folder>] [--tokens <css>] [--library <path>] [--library-release <folder>] [--against <definition>] [--recipes <folder>] [--name <text>]',
  '  migrate fix <findings.json> [--project <folder>] [--tokens <css>] [--brand-css <brands.css>] [--words <words.json> --word-call <name> [--word-from <module>]] [--button <Tag> [--button-from <module>]] [--text-field <Tag> [--text-field-from <module>]] [--write] [--keys-out <file>]',
  '  migrate swap <project folder> [--recipes <folder>] [--brand <css>] [--write]',
  '  migrate recipes <folder> [--library <release or definition folder>]',
  '  migrate verify <before.json> <after.json> --keys <file>',
  '  migrate upgrade <definition folder> [--write]',
  '  migrate sidebar-groups <definition folder> [--write]',
  '  migrate entries <definition folder> [--write]',
  '  migrate open-by-handle <definition> [--write]',
  '  migrate capture <url> [--routes / /about ...] [--widths 390,1440 ...] [--out <folder>] [--library-release <folder>] [--base <definition>] [--name <text>]',
].join('\n');

/** Every .json file under a folder, as paths from it with forward slashes, kept to those that start with `prefix`. Plain Node, so the npm package needs nothing more. */
function jsonFilesUnder(folder: string, prefix: string): string[] {
  return (readdirSync(folder, { recursive: true }) as string[])
    .map((one) => one.split(sep).join('/'))
    .filter((one) => one.startsWith(prefix) && one.endsWith('.json'))
    .sort();
}

function fail(message: string): never {
  // A message may name a file of the site's.
  console.error(message.split('\n').map(plain).join('\n'));
  process.exit(2);
}

/** Reads `--flag value` pairs and bare `--flag` switches. A flag may repeat. */
function flags(args: readonly string[], switches: readonly string[]): { positional: string[]; values: Map<string, string[]>; on: Set<string> } {
  const positional: string[] = [];
  const values = new Map<string, string[]>();
  const on = new Set<string>();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (switches.includes(arg)) on.add(arg);
    else if (!arg.startsWith('--')) positional.push(arg);
    else {
      const value = args[++i];
      if (value === undefined) fail(`${arg} needs a value.\n${USAGE}`);
      values.set(arg, [...(values.get(arg) ?? []), value]);
    }
  }
  return { positional, values, on };
}

// A pipe is written after the command ends on some systems, so an exit would cut the report short. Writes wait instead.
for (const stream of [process.stdout, process.stderr]) (stream as { _handle?: { setBlocking?(on: boolean): void } })._handle?.setBlocking?.(true);

const argv = process.argv.slice(2);
// With no command, the whole migration: the first word is then an option or nothing.
const guided = argv.length === 0 || (argv[0] as string).startsWith('-');
const [command, ...rest] = guided ? ['', ...argv] : argv;
if (command === 'capture') {
  // Capture reads a running site in a browser. It is loaded only here, so draft, fix and verify never load one.
  // Playwright is an optional peer of the npm package, so say how to add it rather than show a module error.
  let capture: typeof import('./capture/cli.ts');
  try {
    capture = await import('./capture/cli.ts');
  } catch (error) {
    if (String(error).includes('playwright')) fail('capture needs Playwright and Chromium: npm i playwright && npx playwright install chromium');
    throw error;
  }
  await capture.captureCommand(rest, fail);
  process.exit();
}
const { positional, values, on } = flags(rest, ['--write', '--yes', '--allow-dirty', '--swap', '--no-install', '--help', '-h']);
const one = (name: string): string | undefined => values.get(name)?.[0];
const spread = <K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } => (value === undefined ? {} : ({ [key]: value } as { [P in K]?: V }));

function runDraft(): void {
  const input = positional[0];
  const out = one('--out');
  if (input === undefined || out === undefined) fail(USAGE);
  const file = parseFindings(readFindingsFile(input));
  const result = draftDefinition(file, {
    project: resolve(one('--project') ?? file.folder),
    out,
    ...spread('tokens', values.get('--tokens')),
    ...spread('library', values.get('--library')),
    ...spread('against', one('--against')),
    ...spread('libraryRelease', one('--library-release')),
    ...spread('recipes', one('--recipes') ?? bundledRecipes()),
    ...spread('name', one('--name')),
  });
  const count = (m: string): number => result.cards.filter(c => c.match === m).length;
  console.log(`Wrote a draft definition to ${result.out}.`);
  if (result.library !== undefined) console.log(`  Built on the released library at ${result.library}.`);
  else if (result.releasesFound.length > 1) console.log(`  Found ${result.releasesFound.length} released libraries, so none is named. Say which with --library-release: ${result.releasesFound.join(', ')}.`);
  else console.log('  Names no released library, so find has only the draft to look in. Give one with --library-release.');
  console.log(`  ${result.settings} brand settings, read from ${result.tokenFiles.length} file${result.tokenFiles.length === 1 ? '' : 's'}: ${result.tokenFiles.map(f => relative(resolve(one('--project') ?? file.folder), f)).join(', ') || 'none'}.`);
  if (result.themed.length > 0) console.log(`  ${result.themed.length} settings read from the site's MUI theme: ${result.themed.map(t => t.setting).join(', ')}.`);
  for (const r of result.raised) console.log(`  Raised ${r.setting} from ${r.was} to ${r.now}: ${r.why}.`);
  if (result.starter !== undefined) console.log(`  ${result.starter.settings} settings the site does not give come from the starter, InRegisterAi's sample brand "${result.starter.id}". brands/draft.css marks them.`);
  for (const one of result.moved.filter(m => m.site)) console.log(`  Moved the site's ${one.setting} from ${one.was} to ${one.now}: ${one.why}.`);
  if (result.mapped.length > 0) console.log(`  ${result.mapped.length} settings given from the site's own names: ${result.mapped.map(m => `${m.setting} from ${m.from}`).join(', ')}.`);
  console.log(
    `  ${result.settings} brand settings, ${result.words} words (${result.wordsRestored} read back in full from the source, ${result.wordsLeftOut} left out because they could not be), ${result.calls.length} calls (${result.callsLeftOut} hand-written calls left for the to-do list).`,
  );
  console.log(`  ${result.cards.length} library components: ${count('matched')} use a shared block; ${count('probable')} look like one and ${count('new')} have none, so they are on the to-do list.`);
  if (result.swaps > 0) console.log(`  ${result.swaps} uses of ${result.swapLibraries.every(one => one === 'shadcn/ui' || one === 'MUI') ? 'shadcn/ui or MUI' : result.swapLibraries.join(', ')} components: matched to recipes on the to-do list.`);
  console.log(`  ${result.todo.length} things for the check to be happy about. They are in ${result.out}/TODO.md, most findings first.`);
}

function control(tag: string | undefined, from: string | undefined): FixOptions['button'] {
  if (tag === undefined) return undefined;
  const importLine = from === undefined ? undefined : importLineFor(tag, from);
  if (from !== undefined && importLine === undefined) fail(`${tag} or ${from} is not a plain name, so no import is written for it.`);
  return { tag, ...(importLine === undefined ? {} : { importLine }) };
}

/** What turns each kind of finding into a fix, said when none of that kind was looked at. */
const SWITCH: Readonly<Record<string, string>> = {
  'typed-in-words': 'give --words and --word-call',
  'typed-in-colour': 'name token files with --tokens, or in "tokens.css" of drift-scan.config.json',
  'hand-rolled-control': 'give --button or --text-field, or name the roles in "shared.roles" of drift-scan.config.json',
};

function runFix(): void {
  const input = positional[0];
  if (input === undefined) fail(USAGE);
  const file = parseFindings(readFindingsFile(input));
  const project = resolve(one('--project') ?? file.folder);
  const config = readProjectConfig(project);
  // A control the project's own scan config names is the one to use, when none is given.
  const fromConfig = (role: string): FixOptions['button'] => {
    const tag = config.roles[role];
    if (tag === undefined) return undefined;
    // A name and a path from a config are written into code, so only plain ones are used; otherwise the control is left as it is.
    const importLine = config.importPath === undefined ? undefined : importLineFor(tag, config.importPath);
    if (!PLAIN_TAG.test(tag) || (config.importPath !== undefined && importLine === undefined)) {
      console.log(`  The ${role} in "shared.roles" or the package import path of drift-scan.config.json is not a plain name, so ${role}s are left as they are.`);
      return undefined;
    }
    return { tag, ...(importLine === undefined ? {} : { importLine }) };
  };
  const options: FixOptions = {
    project,
    ...spread('tokens', values.get('--tokens')),
    ...spread('words', one('--words')),
    ...spread('wordCall', one('--word-call')),
    ...spread('wordFrom', one('--word-from')),
    ...spread('brandCss', one('--brand-css')),
    ...spread('button', control(one('--button'), one('--button-from')) ?? fromConfig('button')),
    ...spread('textField', control(one('--text-field'), one('--text-field-from')) ?? fromConfig('text-field')),
  };
  if ((options.words === undefined) !== (options.wordCall === undefined)) fail('--words and --word-call go together.');
  const result = planFixes(file, options);
  const write = on.has('--write');
  console.log(result.changes.length === 0 ? 'Nothing is certain enough to change.' : formatDiff(result));
  if (write) writeFixes(project, result);
  const edits = result.changes.reduce((n, c) => n + c.findings.length, 0);
  console.log(`${write ? 'Changed' : 'Would change'} ${result.changes.length} files, clearing ${edits} findings.${write ? '' : ' This was a dry run. Add --write to change the files.'}`);
  console.log(`Left alone on purpose: ${result.left.length}. Not looked at: ${result.untouched}. They stay in the report for the AI loop or a person.`);
  for (const [kind, n] of Object.entries(result.untouchedKinds)) if (SWITCH[kind] !== undefined) console.log(`  ${n} ${kind} not looked at: ${SWITCH[kind]}.`);
  for (const l of result.left.slice(0, 20)) console.log(plain(`  ${l.finding.file}:${l.finding.line} ${l.reason}`));
  const keysOut = one('--keys-out');
  if (keysOut !== undefined) writeFileSync(keysOut, `${JSON.stringify({ expected: result.expected }, null, 2)}\n`);
}

async function runSwap(): Promise<void> {
  const input = positional[0];
  const recipes = one('--recipes') ?? bundledRecipes();
  if (input === undefined || recipes === undefined) fail(USAGE);
  const project = resolve(input);
  // The swap reads the source with a parser, which is large, so it is loaded only here.
  const { planSwaps } = await import('./swap.ts');
  const result = planSwaps(project, readMatches(resolve(recipes)), { brand: (values.get('--brand') ?? []).map(f => resolve(f)) });
  const write = on.has('--write');
  console.log(result.changes.length === 0 ? 'Nothing is certain enough to swap.' : formatDiff(result));
  if (write) writeFixes(project, result);
  console.log(`${write ? 'Changed' : 'Would change'} ${result.changes.length} files.${write ? '' : ' This was a dry run. Add --write to change the files.'}`);
  console.log(`Left alone: ${result.leftUses.length} uses. Classes, sx and props the recipe does not map stay as findings for the scan.`);
  for (const l of result.leftUses.slice(0, 20)) console.log(plain(`  ${l.file}:${l.line} ${l.name}: ${l.reason}`));
}

/** Says what the tool would ignore in a recipes folder, and why. Exits with 1 when there is anything. */
function runRecipes(): void {
  const folder = positional[0];
  if (folder === undefined) fail(USAGE);
  if (!existsSync(folder)) fail(`There is no folder at ${resolve(folder)}.`);
  const library = one('--library');
  const result = checkRecipes(resolve(folder), library === undefined ? undefined : readBlocks(library));
  if (result.recipes === 0) fail(`There are no recipes in ${resolve(folder)}. A recipe is <name>/recipe.json or <library>/<name>/recipe.json.`);
  for (const problem of result.problems) console.log(plain(`${problem.recipe}${problem.match === undefined ? '' : `, ${problem.match}`}: ${problem.why}`));
  console.log(`${result.recipes} recipes, ${result.matches} matches read, ${result.rules} with a swap rule. ${result.problems.length} problem${result.problems.length === 1 ? '' : 's'}.`);
  if (library === undefined) console.log('What a swap rule writes was not held to the blocks. Give --library <release or definition folder> for that.');
  if (result.problems.length > 0) process.exitCode = 1;
}

async function runAll(): Promise<void> {
  if (on.has('--help') || on.has('-h')) {
    console.log(USAGE);
    return;
  }
  const unknown = [...positional, ...[...values.keys()].filter(name => name !== '--out' && name !== '--recipes' && name !== '--release-package' && name !== '--registry')];
  if (unknown.length > 0) fail(`Unknown option ${unknown[0]}.\n${USAGE}`);
  const recipes = one('--recipes') ?? bundledRecipes();
  if (recipes === undefined) fail('No recipes were found with this package. Give them with --recipes.');
  const terminal = process.stdin.isTTY === true && process.stdout.isTTY === true;
  const ask = async (question: string): Promise<string> => {
    const lines = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return await lines.question(question);
    } finally {
      lines.close();
    }
  };
  process.exitCode = await runGuided({
    root: process.cwd(),
    recipes: resolve(recipes),
    ...spread('out', one('--out')),
    yes: on.has('--yes'),
    allowDirty: on.has('--allow-dirty'),
    swap: on.has('--swap'),
    noInstall: on.has('--no-install'),
    ...spread('releasePackage', one('--release-package')),
    ...spread('registry', one('--registry')),
    ...(terminal ? { ask } : {}),
  });
}

function runVerify(): void {
  const [beforePath, afterPath] = positional;
  const keysPath = one('--keys');
  if (beforePath === undefined || afterPath === undefined || keysPath === undefined) fail(USAGE);
  const before = parseFindings(readFindingsFile(beforePath));
  const after = parseFindings(readFindingsFile(afterPath));
  const expected = (JSON.parse(readFileSync(keysPath, 'utf8')) as { expected?: string[] }).expected ?? [];
  const result = verifyCleared(before, after, expected);
  if (result.keyless) fail('The findings have no keys, so a re-scan cannot confirm anything. Scan again with a version that writes keys.');
  console.log(`${result.cleared.length} of ${expected.length} findings are cleared.`);
  if (result.stillThere.length > 0) {
    console.log(`${result.stillThere.length} are still there: ${result.stillThere.join(', ')}.`);
    process.exit(1);
  }
}

/** Groups every flat sidebar in a definition's cards into sidebar-group uses (0057). Writes only with --write. */
function runSidebarGroups(): void {
  const folder = positional[0];
  if (folder === undefined) fail(USAGE);
  let total = 0;
  for (const file of jsonFilesUnder(folder, '')) {
    const path = resolve(folder, file);
    const text = readFileSync(path, 'utf8');
    if (!text.includes('"sidebar"')) continue;
    const result = groupSidebars(JSON.parse(text) as unknown, file);
    for (const place of result.skipped) console.log(`  Left alone, not plain headings and links: ${place}`);
    if (result.changed === 0) continue;
    total += result.changed;
    console.log(`  ${file}: ${result.changed} sidebar${result.changed === 1 ? '' : 's'} grouped`);
    if (on.has('--write')) writeFileSync(path, `${JSON.stringify(result.card, null, 2)}\n`);
  }
  console.log(`${total} sidebar${total === 1 ? '' : 's'} ${on.has('--write') ? 'grouped' : 'to group; run again with --write'}. Then run bun run format definition.`);
}

/** Every sortable list and set of tabs that takes a slot of blocks takes a list of entries from its page's content (0057). */
function runEntries(): void {
  const folder = positional[0];
  if (folder === undefined) fail(USAGE);
  let total = 0;
  for (const file of jsonFilesUnder(folder, 'pages/')) {
    const path = resolve(folder, file);
    const text = readFileSync(path, 'utf8');
    if (!text.includes('"sortable-list"') && !text.includes('"tabs"')) continue;
    const page = JSON.parse(text) as { content?: { key?: unknown } };
    const key = typeof page.content?.key === 'string' ? page.content.key : undefined;
    const content: Record<string, unknown> = {};
    if (key !== undefined) for (const one of jsonFilesUnder(folder, 'content/').filter((one) => one.startsWith(`content/${key}.`) && !one.slice(`content/${key}.`.length).includes('/'))) content[one] = JSON.parse(readFileSync(resolve(folder, one), 'utf8')) as unknown;
    const result = slotsToEntries(page, content, file);
    for (const place of result.skipped) console.log(`  Left alone, not read with certainty: ${place}`);
    if (result.changed === 0) continue;
    total += result.changed;
    console.log(`  ${file}: ${result.changed} use${result.changed === 1 ? '' : 's'} given entries`);
    if (!on.has('--write')) continue;
    writeFileSync(path, `${JSON.stringify(result.page, null, 2)}\n`);
    for (const [one, words] of Object.entries(result.content)) writeFileSync(resolve(folder, one), `${JSON.stringify(words, null, 2)}\n`);
  }
  console.log(`${total} use${total === 1 ? '' : 's'} ${on.has('--write') ? 'given entries' : 'to change; run again with --write'}. Then run bun run format definition.`);
}

/** Every JSON file under a folder, by its path relative to the folder. */
function jsonUnder(folder: string, base = folder): Map<string, unknown> {
  const found = new Map<string, unknown>();
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) for (const [name, content] of jsonUnder(path, base)) found.set(name, content);
    else if (entry.name.endsWith('.json')) found.set(relative(base, path), JSON.parse(readFileSync(path, 'utf8')) as unknown);
  }
  return found;
}

/** Record 0056: every dialog, drawer or other window given open in a definition is opened by its handle instead. */
function runOpenByHandle(): void {
  const folder = positional[0];
  if (folder === undefined) fail(USAGE);
  const write = on.has('--write');
  const result = openByHandle(jsonUnder(resolve(folder)));
  for (const line of result.moved) console.log(`  ${line}`);
  for (const line of result.left) console.log(`  left: ${line}`);
  if (write) for (const [file, content] of result.changed) writeFileSync(join(resolve(folder), file), `${JSON.stringify(content, null, 2)}\n`);
  console.log(`${write ? 'Changed' : 'Would change'} ${result.changed.size} files, moving ${result.moved.length} windows to their handles.${write ? ' Run bun run format on the folder to write them in the shorthand.' : ' This was a dry run. Add --write to change the files.'}`);
}

/** Moves a definition to what today's check asks for: keys on repeated lists, a control on each atom, renamed atoms and levels. */
function runUpgrade(): void {
  const folder = positional[0];
  if (folder === undefined) fail(USAGE);
  const root = resolve(folder);
  const files = jsonUnder(root);
  const result = upgradeDefinition(files, path => {
    try {
      return readFileSync(join(root, path), 'utf8');
    } catch {
      return undefined;
    }
  });
  for (const line of result.done) console.log(`  ${line}`);
  for (const line of result.left) console.log(`  left: ${line}`);
  const write = on.has('--write');
  if (write) for (const [file, content] of result.changed) writeFileSync(join(root, file), `${JSON.stringify(content, null, 2)}\n`);
  console.log(`${write ? 'Changed' : 'Would change'} ${result.changed.size} files, with ${result.done.length} changes. ${result.left.length} places need a person.${write ? ' Run bun run format on the folder to write them in the shorthand.' : ' This was a dry run. Add --write to change the files.'}`);
}

try {
  if (guided) await runAll();
  else if (command === 'draft') runDraft();
  else if (command === 'entries') runEntries();
  else if (command === 'upgrade') runUpgrade();
  else if (command === 'sidebar-groups') runSidebarGroups();
  else if (command === 'open-by-handle') runOpenByHandle();
  else if (command === 'fix') runFix();
  else if (command === 'swap') await runSwap();
  else if (command === 'recipes') runRecipes();
  else if (command === 'verify') runVerify();
  else fail(USAGE);
} catch (error) {
  if (error instanceof FindingsError || error instanceof ProjectError) fail(error.message);
  throw error;
}
