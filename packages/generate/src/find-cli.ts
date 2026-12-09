import { FIND_USAGE, runFind } from './run.ts';

try {
  process.exit(runFind(process.argv.slice(2)));
} catch (problem) {
  console.error(problem instanceof Error ? problem.message : String(problem));
  console.error(`Usage: bun run ${FIND_USAGE}`);
  process.exit(2);
}
