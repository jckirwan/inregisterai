/**
 * The command line tool a release carries, as `cli.mjs`. It runs under plain Node: no bun, no product source.
 *
 *   inregister check <definitionDir> [--json] [--with <mistakeFile>]...
 *   inregister generate <definitionDir> <outDir>
 *   inregister find <words> [--json] [--list <file>]
 *   inregister format <definitionDir> [--long] [--check]
 *   inregister serve <definitionDir> [--out <generatedDir>] [--files <servedDir>] [--port <number>]   the registry as a local service, speaking MCP.
 *                                                                               With --port, pages as HTML5 and a web socket too
 *   inregister draw <definition.json> --port <number> [--follow <registry>]    draws pages to HTML for a site's own server, on this
 *                                                                               machine only, following the registry live (0085).
 *                                                                               With --hosted, public blocks for another machine (0149)
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECK_USAGE, runCheck } from '../../check/src/run.ts';
import { FIND_USAGE, FORMAT_USAGE, GENERATE_USAGE, runFind, runFormat, runGenerate } from '../../generate/src/run.ts';
import { DRAW_USAGE, SERVE_USAGE } from '../../service/src/usage.ts';
import { RELEASE, STYLESHEET_FILE } from './library.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const USAGE = ['Usage:', ...[CHECK_USAGE, GENERATE_USAGE, `${FIND_USAGE}   (the list defaults to the library's own shared list)`, FORMAT_USAGE, SERVE_USAGE, DRAW_USAGE].map(line => `  inregister ${line}`)].join('\n');

/**
 * The service is loaded only when it is asked for. It brings an MCP server and a database driver, which need a newer
 * Node than the rest of the tool. `check`, `generate`, `find` and `format` must keep working where a site is built.
 */
async function serve(args: readonly string[]): Promise<number> {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 20) throw new Error(`serve needs Node 20 or later. This is Node ${process.versions.node}. The other commands work as they are.`);
  const { runServe } = await import('../../service/src/serve.ts');
  return runServe(args, RELEASE.version, {
    drawerFile: join(HERE, 'web', 'draw-worker.js'),
    library: join(HERE, 'library'),
    // A release's blocks are compiled when it is made. Their stylesheet does not change while the service runs.
    blocksCss: () => readFileSync(join(HERE, 'web', STYLESHEET_FILE), 'utf8'),
  });
}

/** Loaded only when asked for, as the service is. */
async function draw(args: readonly string[]): Promise<number> {
  const { runDraw } = await import('../../service/src/draw-service.ts');
  return runDraw(args, { drawerFile: join(HERE, 'web', 'draw-worker.js'), release: RELEASE.version });
}

function run(args: readonly string[]): number | Promise<number> {
  const [command, ...rest] = args;
  switch (command) {
    case 'check':
      return runCheck(rest);
    case 'generate':
      return runGenerate(rest);
    case 'find':
      return runFind(rest, join(HERE, 'library', 'shared-list.json'));
    case 'format':
      return runFormat(rest);
    case 'serve':
      return serve(rest);
    case 'draw':
      return draw(rest);
    default:
      throw new Error(command === undefined ? 'Say which command to run.' : `There is no command "${command}".`);
  }
}

// A pipe is written after the command ends on some systems, so an exit would cut the report short. Writes wait instead.
// Not for the commands that stay up: their reader may be slow, and a write must not stop the service.
if (!['serve', 'draw'].includes(process.argv[2] ?? '')) {
  for (const stream of [process.stdout, process.stderr]) (stream as { _handle?: { setBlocking?(on: boolean): void } })._handle?.setBlocking?.(true);
}

try {
  process.exit(await run(process.argv.slice(2)));
} catch (problem) {
  console.error(problem instanceof Error ? problem.message : String(problem));
  console.error(USAGE);
  process.exit(2);
}
