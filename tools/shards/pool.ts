/**
 * Runs shards side by side, a few at a time, and says which failed.
 *
 * Each shard is one command. Its output goes to its own file (`<folder>/<name>.log`), never mixed with another's, and the
 * summary at the end names every shard that failed with the file to read. With one shard and `stream`, the output is also
 * printed as it comes, which is what CI wants.
 *
 * How many run at once is capped: by default about half the CPU cores, or `SHARD_JOBS`, or `--jobs`. A busy machine made the
 * gates flaky before (#104), so the cap keeps a run from starving its own browsers.
 */
import { availableParallelism } from 'node:os';
import { mkdirSync, openSync, closeSync, writeSync } from 'node:fs';
import { join } from 'node:path';

export type Shard = {
  /** A short name, used for the log file and in the summary. */
  name: string;
  command: string[];
  env?: Record<string, string>;
};

export type ShardResult = { name: string; code: number; seconds: number; log: string };

/** The cap: `--jobs N`, then `SHARD_JOBS`, then about half the CPU cores, never less than one. */
export function jobsFrom(args: readonly string[]): number {
  const at = args.indexOf('--jobs');
  const asked = at >= 0 ? args[at + 1] : process.env.SHARD_JOBS;
  const n = Number(asked);
  if (asked !== undefined && Number.isInteger(n) && n > 0) return n;
  return Math.max(1, Math.floor(availableParallelism() / 2));
}

/** The value after a flag, or undefined. */
export function flag(args: readonly string[], name: string): string | undefined {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
}

const running = new Set<Bun.Subprocess>();
let stopping = false;

function stopAll(): void {
  stopping = true;
  for (const child of running) if (child.exitCode === null) child.kill('SIGTERM');
}

let watching = false;

/** Stops every shard still running when this process ends, however it ends. */
function watchExit(): void {
  if (watching) return;
  watching = true;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.on(signal, () => {
      stopAll();
      process.exit(130);
    });
  }
  process.on('exit', stopAll);
}

async function runOne(shard: Shard, cwd: string, folder: string, stream: boolean): Promise<ShardResult> {
  const log = join(folder, `${shard.name}.log`);
  const file = openSync(log, 'w');
  const started = performance.now();
  const child = Bun.spawn(shard.command, { cwd, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', env: { ...process.env, ...shard.env } });
  running.add(child);
  const pump = async (from: ReadableStream<Uint8Array>, to: NodeJS.WriteStream): Promise<void> => {
    const reader = from.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      writeSync(file, value);
      if (stream) to.write(value);
    }
  };
  await Promise.all([pump(child.stdout, process.stdout), pump(child.stderr, process.stderr)]);
  const code = await child.exited;
  running.delete(child);
  closeSync(file);
  return { name: shard.name, code: stopping ? 130 : code, seconds: (performance.now() - started) / 1000, log };
}

/**
 * Runs every shard, at most `jobs` at once, longest first as given. Prints a line as each ends and a summary at the end.
 * Returns the results in the order given.
 */
export async function runShards(shards: readonly Shard[], options: { cwd: string; folder: string; jobs: number; stream?: boolean; what: string }): Promise<ShardResult[]> {
  watchExit();
  mkdirSync(options.folder, { recursive: true });
  const stream = options.stream === true && shards.length === 1;
  const jobs = Math.min(options.jobs, shards.length);
  console.log(`${options.what}: ${shards.length} shard${shards.length === 1 ? '' : 's'}, ${jobs} at a time. Each shard's output: ${options.folder}/<shard>.log`);
  const started = performance.now();
  const results: ShardResult[] = new Array(shards.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < shards.length && !stopping) {
      const at = next++;
      const shard = shards[at]!;
      const result = await runOne(shard, options.cwd, options.folder, stream);
      results[at] = result;
      console.log(`  ${result.code === 0 ? 'passed' : 'FAILED'}  ${shard.name}  (${result.seconds.toFixed(0)}s)`);
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  const failed = results.filter(result => result.code !== 0);
  const wall = (performance.now() - started) / 1000;
  console.log(`\n${options.what}: ${shards.length - failed.length} of ${shards.length} shards passed in ${wall.toFixed(0)}s.`);
  for (const result of failed) console.log(`  FAILED ${result.name}: see ${result.log}`);
  return results;
}
