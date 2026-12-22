import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { formatDefinition, loadDefinition } from '@inregister/definition';
import { find, formatFound } from './find.ts';
import type { SharedList } from './find.ts';
import { writeGenerated } from './index.ts';
import { GenerateRefusal } from './web.ts';

export const GENERATE_USAGE = 'generate [definitionDir] [outDir] [--files <servedDir>]';
export const FORMAT_USAGE = 'format [definitionDir] [--long] [--check]';
export const FIND_USAGE = 'find <words> [--json] [--list <file>]';

/**
 * The registry origin a site's font files are read from: the origin of `INREGISTER_URL`, the registry address the site is
 * built with, so the built stylesheet asks for the same addresses the registry later sends. Empty when it is not set.
 */
export function fontBaseFromEnv(env: Readonly<Record<string, string | undefined>>): string {
  const url = (env['INREGISTER_URL'] ?? '').trim();
  if (url === '') return '';
  try {
    const origin = new URL(url).origin;
    return /^https?:\/\//.test(origin) ? origin : '';
  } catch {
    return '';
  }
}

/**
 * Writes everything each platform needs from a definition. Gives the exit code. With `--files <dir>`, every font and
 * picture file is also written to `<dir>/assets/files/`, for a site that serves a folder as it stands (a Next.js `public/`).
 */
export function runGenerate(args: readonly string[]): number {
  const at = args.indexOf('--files');
  const files = at === -1 ? undefined : args[at + 1];
  if (at !== -1 && (files === undefined || files.startsWith('--'))) throw new Error('Say which folder the site serves after --files, such as --files public.');
  const unknown = args.find((arg, index) => arg.startsWith('--') && index !== at);
  if (unknown !== undefined) throw new Error(`Unknown option ${unknown}.`);
  const [definitionDir = 'definition', outDir = 'generated'] = args.filter((_, index) => at === -1 || (index !== at && index !== at + 1));
  if (!existsSync(join(definitionDir, 'inregister.json'))) throw new Error(`${definitionDir} is not a definition folder. It has no inregister.json.`);
  const definition = loadDefinition(resolve(definitionDir));
  if (definition.tooDeep !== undefined) {
    console.error(`${definition.tooDeep.join(', ')} nests too deep to be read, so nothing was written. The check says what to do (IR182).`);
    return 1;
  }
  for (const problem of definition.loadProblems) console.error(`warning: ${problem}`);
  const fontBase = fontBaseFromEnv(process.env);
  // A site built with the address of its registry follows it live, and draws what the registry holds then (0089).
  if (definition.manifest.fixedAtBuild && (process.env['INREGISTER_URL'] ?? '').trim() !== '') {
    console.error(
      'inregister.json has "fixedAtBuild", which is experimental and may change or go, but INREGISTER_URL is set, so this site follows a registry live. A change there may use what a fixed build leaves out. Take "fixedAtBuild" out to keep following, or build without INREGISTER_URL. Nothing was written.',
    );
    return 1;
  }
  const said: string[] = [];
  let written: string[];
  try {
    written = writeGenerated(definition, resolve(outDir), { fontBase, say: line => said.push(line), ...(files === undefined ? {} : { files: resolve(files) }) });
  } catch (problem) {
    if (!(problem instanceof GenerateRefusal)) throw problem;
    console.error(problem.message);
    return 1;
  }
  if (fontBase !== '') console.log(`Font files are read from ${fontBase}, the registry this site follows (INREGISTER_URL).`);
  console.log(`Wrote ${written.length} files to ${outDir}/`);
  if (files !== undefined) console.log(`Font and picture files are also in ${files}/assets/files/, where the site serves them.`);
  for (const path of written) console.log(`  ${path}`);
  for (const line of said) console.log(line);
  return 0;
}

/** Searches a shared list by name, other name and purpose. Finding nothing is an answer, not a failure. */
export function runFind(args: readonly string[], defaultList: string = join('generated', 'registry', 'shared-list.json')): number {
  const wanted: string[] = [];
  let json = false;
  let file = defaultList;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? '';
    if (arg === '--json') json = true;
    else if (arg === '--list') {
      index += 1;
      file = args[index] ?? '';
    } else if (arg.startsWith('--')) throw new Error(`Unknown option ${arg}.`);
    else wanted.push(arg);
  }
  if (wanted.length === 0) throw new Error('Say what to look for.');
  if (!existsSync(file)) throw new Error(`${file} is missing. Run generate first.`);
  const list = JSON.parse(readFileSync(file, 'utf8')) as SharedList;
  const result = find(list, wanted.join(' '));
  console.log(json ? JSON.stringify(result, null, 2) : formatFound(result));
  return 0;
}

/**
 * Rewrites a definition's files in the shorthand, or in the long form with `--long`. The meaning never changes.
 * With `--check` nothing is written, and the exit code is 1 when a file is not in the form asked for.
 */
export function runFormat(args: readonly string[]): number {
  const unknown = args.find(arg => arg.startsWith('--') && arg !== '--long' && arg !== '--check');
  if (unknown !== undefined) throw new Error(`Unknown option ${unknown}.`);
  const definitionDir = args.find(arg => !arg.startsWith('--')) ?? 'definition';
  if (!existsSync(join(definitionDir, 'inregister.json'))) throw new Error(`${definitionDir} is not a definition folder. It has no inregister.json.`);
  const long = args.includes('--long');
  const dryRun = args.includes('--check');
  const result = formatDefinition(definitionDir, { long, dryRun });
  if (result.problems.length > 0) {
    for (const problem of result.problems) console.error(problem);
    console.error('Nothing was rewritten. Fix these first.');
    return 1;
  }
  const form = long ? 'the long form' : 'the shorthand';
  if (result.changed.length === 0) console.log(`All ${result.files.length} files are already in ${form}.`);
  else console.log(`${dryRun ? 'Not in' : 'Rewrote in'} ${form}: ${result.changed.length} of ${result.files.length} files\n${result.changed.map(file => `  ${file}`).join('\n')}`);
  return dryRun && result.changed.length > 0 ? 1 : 0;
}
