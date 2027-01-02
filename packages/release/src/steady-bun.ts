/**
 * Runs the release build in the Bun it is pinned to (`optionalDependencies`), whatever Bun started it.
 *
 * Before 1.3.8, Bun's bundler cuts shared code into different files each time once a split build has more than about 120
 * entries, counting the parts loaded on first use. Some of those files load each other, and a class is then read before it
 * is made. The release has more entries than that, so it is never built with an older one.
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import pack from '../package.json' with { type: 'json' };

const name = `@oven/bun-${process.platform === 'win32' ? 'windows' : process.platform}-${process.arch === 'arm64' ? 'aarch64' : process.arch}`;
const pinned = (pack.optionalDependencies as Readonly<Record<string, string>>)[name];

/** The pinned Bun's own file, or nothing where it has none for this machine or was not installed. */
function steady(): string | undefined {
  try {
    return join(dirname(createRequire(import.meta.url).resolve(`${name}/package.json`)), 'bin', process.platform === 'win32' ? 'bun.exe' : 'bun');
  } catch {
    return undefined;
  }
}

if (Bun.version !== pinned) {
  const file = steady();
  if (file !== undefined) {
    const done = spawnSync(file, process.argv.slice(1), { stdio: 'inherit' });
    if (done.error) console.error(`The release build could not start the Bun it is pinned to: ${done.error.message}`);
    process.exit(done.status ?? 1);
  }
  if (Bun.semver.order(Bun.version, '1.3.8') < 0) {
    console.error(`No release was made: Bun ${Bun.version} splits this many files differently each time. Run "bun install", or use Bun 1.3.8 or later.`);
    process.exit(1);
  }
}
