/**
 * `bun run test:shards [--shards N] [--jobs N] [--only I] [--save-times]`: `bun test`, split by file into shards that run
 * side by side. `bun test` on its own still runs everything in one process, as before.
 *
 * The files are shared out by how long each took (`test-times.json`), longest first, each to the shard with the least so
 * far, so the shards end at about the same time. A file with no time yet counts as the middle time.
 *
 * - `--shards N`: how many shards (default: the number that run at once).
 * - `--jobs N` (or `SHARD_JOBS`): how many run at once (default: about half the CPU cores).
 * - `--only I`: run shard I of N alone, with its output printed as it comes. CI runs each shard on its own machine this way.
 * - `--save-times`: run every file on its own, still at most `--jobs` at once, and write how long each took into
 *   `test-times.json`, for later runs to share out by. Run it when files have been added or have grown a lot.
 *
 * Every shard writes its output to `tools/shards/out/test-<i>-of-<n>.log`. The summary names any shard that failed, and
 * adds up the tests, so the count can be held against plain `bun test`. Exits 1 when any shard fails.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { flag, jobsFrom, runShards, type Shard } from './pool.ts';

const root = resolve(import.meta.dir, '..', '..');
const out = join(import.meta.dir, 'out');
const timesFile = join(import.meta.dir, 'test-times.json');
const args = process.argv.slice(2);

/** Every test file of this repository: `*.test.ts`, outside node_modules, what a tool wrote to its `out` and folders whose name starts with a dot. */
export function testFiles(): string[] {
  const files: string[] = [];
  for (const path of new Bun.Glob('**/*.test.ts').scanSync({ cwd: root, dot: false })) {
    if (path.split('/').some(folder => folder === 'node_modules' || folder === 'out')) continue;
    files.push(path);
  }
  return files.sort();
}

/** Shares the files out into `count` shards, longest first, each to the shard with the least time so far. */
export function share(files: readonly string[], times: Readonly<Record<string, number>>, count: number): string[][] {
  const known = files.map(file => times[file]).filter((time): time is number => time !== undefined).sort((a, b) => a - b);
  const middle = known.length > 0 ? known[Math.floor(known.length / 2)]! : 1;
  const timed = files.map(file => ({ file, time: times[file] ?? middle })).sort((a, b) => b.time - a.time || a.file.localeCompare(b.file));
  const shards = Array.from({ length: count }, () => ({ files: [] as string[], time: 0 }));
  for (const { file, time } of timed) {
    const least = shards.reduce((best, shard) => (shard.time < best.time ? shard : best));
    least.files.push(file);
    least.time += time;
  }
  return shards.map(shard => shard.files.sort());
}

/** Runs every file on its own and writes how long each took, start to end, to `test-times.json`. */
async function saveTimes(files: readonly string[], jobs: number): Promise<number> {
  const shards = files.map(file => ({ name: `time-${file.replaceAll('/', '_')}`, command: ['bun', 'test', `./${file}`] }));
  const results = await runShards(shards, { cwd: root, folder: join(out, 'times'), jobs, what: 'Timing every test file' });
  const times = Object.fromEntries(files.map((file, at) => [file, Math.round(results[at]!.seconds * 100) / 100]));
  writeFileSync(timesFile, `${JSON.stringify(times, null, 1)}\n`);
  console.log(`Wrote the time of ${files.length} files to ${timesFile}.`);
  return results.some(result => result.code !== 0) ? 1 : 0;
}

async function main(): Promise<number> {
  const jobs = jobsFrom(args);
  const count = Number(flag(args, '--shards') ?? jobs);
  const only = flag(args, '--only');
  if (!Number.isInteger(count) || count < 1) throw new Error('--shards needs a whole number above 0.');
  const files = testFiles();
  if (args.includes('--save-times')) return await saveTimes(files, jobs);
  const times: Record<string, number> = existsSync(timesFile) ? JSON.parse(readFileSync(timesFile, 'utf8')) : {};
  const shared = share(files, times, Math.min(count, files.length));
  // A path that starts with ./ is that file, not a filter that matches any path containing it.
  const shards: Shard[] = shared.map((list, at) => ({ name: `test-${at + 1}-of-${shared.length}`, command: ['bun', 'test', ...list.map(file => `./${file}`)] }));
  let chosen = shards;
  if (only !== undefined) {
    const index = Number(only);
    if (!Number.isInteger(index) || index < 1 || index > shards.length) throw new Error(`--only needs a shard from 1 to ${shards.length}.`);
    chosen = [shards[index - 1]!];
  }
  const results = await runShards(chosen, { cwd: root, folder: out, jobs, stream: true, what: 'bun test' });

  let tests = 0;
  let ran = 0;
  for (const result of results) {
    const said = readFileSync(result.log, 'utf8').match(/Ran (\d+) tests? across (\d+) files?/);
    if (said === null) continue;
    tests += Number(said[1]);
    ran += Number(said[2]);
  }
  const given = chosen.reduce((sum, shard) => sum + shared[shards.indexOf(shard)]!.length, 0);
  console.log(`${tests} tests across ${ran} files (${given} files given to ${chosen.length === 1 ? 'this shard' : 'the shards'}).`);
  if (ran !== given) console.log(`FAILED: ${given} files were given out but ${ran} ran.`);
  return results.some(result => result.code !== 0) || ran !== given ? 1 : 0;
}

if (import.meta.main) process.exit(await main());
