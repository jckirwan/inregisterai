import { resolve } from 'node:path';
import { draftDefinition, readFindingsFile } from './draft-definition.ts';
import { FindingsError, parseFindings } from './findings.ts';
import { ProjectError } from './project.ts';

const USAGE =
  'Usage: migrate draft <findings.json> --out <folder> [--project <folder>] [--tokens <css>] [--library <path>] [--against <definition>] [--name <text>]';

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

/** Reads `--flag value` pairs. A flag may repeat. */
function flags(args: readonly string[]): { positional: string[]; values: Map<string, string[]> } {
  const positional: string[] = [];
  const values = new Map<string, string[]>();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const value = args[++i];
    if (value === undefined) fail(`${arg} needs a value.\n${USAGE}`);
    values.set(arg, [...(values.get(arg) ?? []), value]);
  }
  return { positional, values };
}

const [command, ...rest] = process.argv.slice(2);
if (command !== 'draft') fail(USAGE);
const { positional, values } = flags(rest);
const input = positional[0];
const out = values.get('--out')?.[0];
if (input === undefined || out === undefined) fail(USAGE);

try {
  const file = parseFindings(readFindingsFile(input));
  const project = values.get('--project')?.[0] ?? file.folder;
  const against = values.get('--against')?.[0];
  const name = values.get('--name')?.[0];
  const tokens = values.get('--tokens');
  const library = values.get('--library');
  const result = draftDefinition(file, {
    project: resolve(project),
    out,
    ...(tokens === undefined ? {} : { tokens }),
    ...(library === undefined ? {} : { library }),
    ...(against === undefined ? {} : { against }),
    ...(name === undefined ? {} : { name }),
  });
  const count = (m: string): number => result.cards.filter(c => c.match === m).length;
  console.log(`Wrote a draft definition to ${result.out}.`);
  console.log(`  ${result.settings} brand settings, ${result.words} words (${result.wordsLeftOut} left out because the scan cut them short), ${result.calls.length} calls.`);
  console.log(`  ${result.cards.length} library components: ${count('matched')} matched, ${count('probable')} probable, ${count('new')} new.`);
  console.log(`  ${result.todo.length} things for the check to be happy about. They are in ${result.out}/TODO.md, most findings first.`);
} catch (error) {
  if (error instanceof FindingsError || error instanceof ProjectError) fail(error.message);
  throw error;
}
