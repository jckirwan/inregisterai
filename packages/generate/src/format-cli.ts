import { FORMAT_USAGE, runFormat } from './run.ts';

try {
  process.exit(runFormat(process.argv.slice(2)));
} catch (problem) {
  console.error(problem instanceof Error ? problem.message : String(problem));
  console.error(`Usage: bun run ${FORMAT_USAGE}`);
  process.exit(2);
}
