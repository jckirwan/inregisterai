import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { referenceFiles } from './docs.ts';

export const DOCS_USAGE = 'docs [definitionDir] [outDir] [--check]';

/**
 * Writes the generated reference pages (`docs/reference/` by default) from a definition.
 * With `--check`, nothing is written, and the exit code is 1 when a page on disk differs from what would be written.
 */
export function runDocs(args: readonly string[]): number {
  const unknown = args.find(arg => arg.startsWith('--') && arg !== '--check');
  if (unknown !== undefined) throw new Error(`Unknown option ${unknown}.`);
  const [definitionDir = 'definition', outDir = join('docs', 'reference')] = args.filter(arg => !arg.startsWith('--'));
  if (!existsSync(join(definitionDir, 'inregister.json'))) throw new Error(`${definitionDir} is not a definition folder. It has no inregister.json.`);
  const definition = loadDefinition(resolve(definitionDir));
  const files = referenceFiles(definition, dirname(resolve(definitionDir)));
  if (args.includes('--check')) {
    const stale = files.filter(file => !existsSync(join(outDir, file.path)) || readFileSync(join(outDir, file.path), 'utf8') !== file.content);
    if (stale.length === 0) console.log(`All ${files.length} reference pages in ${outDir}/ are up to date.`);
    else console.log(`Out of date in ${outDir}/:\n${stale.map(file => `  ${file.path}`).join('\n')}\nRun "bun run docs" to write them again.`);
    return stale.length === 0 ? 0 : 1;
  }
  mkdirSync(outDir, { recursive: true });
  for (const file of files) writeFileSync(join(outDir, file.path), file.content);
  console.log(`Wrote ${files.length} reference pages to ${outDir}/`);
  for (const file of files) console.log(`  ${file.path}`);
  return 0;
}

if (import.meta.main) {
  try {
    process.exit(runDocs(process.argv.slice(2)));
  } catch (problem) {
    console.error(problem instanceof Error ? problem.message : String(problem));
    console.error(`Usage: bun run ${DOCS_USAGE}`);
    process.exit(2);
  }
}
