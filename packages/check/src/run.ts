import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { applyOverlay, check, formatReport, readOverlay, summarize } from './index.ts';

interface Options {
  readonly definitionDir: string | undefined;
  readonly json: boolean;
  readonly overlays: readonly string[];
}

export const CHECK_USAGE = 'check <definitionDir> [--json] [--with <mistakeFile>]...';

function parseArgs(args: readonly string[]): Options {
  const overlays: string[] = [];
  let definitionDir: string | undefined;
  let json = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? '';
    if (arg === '--json') json = true;
    else if (arg === '--with') {
      index += 1;
      const file = args[index];
      if (file === undefined) throw new Error('--with needs a file.');
      overlays.push(file);
    } else if (arg.startsWith('--')) throw new Error(`Unknown option ${arg}.`);
    else definitionDir ??= arg;
  }
  return { definitionDir, json, overlays };
}

function withOverlays(definition: Definition, files: readonly string[]): { definition: Definition; stories: string[] } {
  const stories: string[] = [];
  let current = definition;
  for (const file of files) {
    if (!existsSync(file)) throw new Error(`${file} does not exist.`);
    const overlay = readOverlay(file);
    current = applyOverlay(current, overlay, file);
    stories.push(`With ${file}: ${overlay.story ?? 'no story given.'}`);
  }
  return { definition: current, stories };
}

/**
 * Runs the check from command line arguments, prints the report, and gives the exit code:
 * 0 when the definition passes, 1 when it does not. A mistake in the arguments throws.
 */
export function runCheck(args: readonly string[]): number {
  const options = parseArgs(args);
  if (options.definitionDir === undefined) throw new Error('No definition folder given.');
  if (!existsSync(join(options.definitionDir, 'inregister.json'))) {
    throw new Error(`${options.definitionDir} is not a definition folder. It has no inregister.json.`);
  }
  const { definition, stories } = withOverlays(loadDefinition(options.definitionDir), options.overlays);
  const problems = check(definition);
  const summary = summarize(problems);
  if (options.json) console.log(JSON.stringify({ problems, summary }, null, 2));
  else console.log([...stories, formatReport(problems)].join('\n\n'));
  return summary.passed ? 0 : 1;
}
