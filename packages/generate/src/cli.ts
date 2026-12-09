import { GENERATE_USAGE, runGenerate } from './run.ts';

try {
  process.exit(runGenerate(process.argv.slice(2)));
} catch (problem) {
  console.error(problem instanceof Error ? problem.message : String(problem));
  console.error(`Usage: bun packages/generate/src/cli.ts ${GENERATE_USAGE}`);
  process.exit(2);
}
