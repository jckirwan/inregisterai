import { CHECK_USAGE, runCheck } from './run.ts';

try {
  process.exit(runCheck(process.argv.slice(2)));
} catch (problem) {
  console.error(problem instanceof Error ? problem.message : String(problem));
  console.error(`Usage: bun packages/check/src/cli.ts ${CHECK_USAGE.replace(/^check /, '')}`);
  process.exit(2);
}
