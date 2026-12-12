/**
 * `bun run a11y [section] [--skip-build]`: the WCAG 2.2 AA gate.
 *
 * It builds the React demo, serves the build with the preview server on a free port, and runs the audit in a headless
 * browser (axe on every route, brand, language and width; every open state; scripted checks of focus, target size and
 * non-text contrast; every block inside the strong and inverse tones of a band). It exits 1 on any failure.
 *
 * Every process it starts (the server, the audit and its browser) is stopped when it finishes, on success, on failure and on Ctrl-C.
 *
 * `section` is one of `axe`, `states`, `checks`, `controls`, `bands`, `layout` or `all` (the default).
 */
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '..', '..');
const args = process.argv.slice(2);
const skipBuild = args.includes('--skip-build');
const section = args.find(arg => !arg.startsWith('--')) ?? 'all';

const started: Bun.Subprocess[] = [];

function stopAll(): void {
  for (const child of started) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    stopAll();
    process.exit(130);
  });
}
process.on('exit', stopAll);

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, fetch: () => new Response('') });
  const port = probe.port;
  await probe.stop(true);
  if (port === undefined) throw new Error('No free port found.');
  return port;
}

async function waitFor(address: string): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      if ((await fetch(address)).ok) return;
    } catch {
      // The server is not up yet.
    }
    await Bun.sleep(100);
  }
  throw new Error(`The preview server did not answer at ${address}.`);
}

async function main(): Promise<number> {
  if (!skipBuild) {
    const build = Bun.spawn(['bun', 'run', '--cwd', 'apps/react-demo', 'build'], { cwd: root, stdout: 'ignore', stderr: 'inherit' });
    started.push(build);
    if ((await build.exited) !== 0) {
      console.error('The site did not build.');
      return 1;
    }
  }
  const port = await freePort();
  const server = Bun.spawn(['bun', 'packages/web/mock/serve.ts', 'apps/react-demo/dist', String(port)], { cwd: root, stdout: 'ignore', stderr: 'inherit' });
  started.push(server);
  const base = `http://localhost:${port}`;
  await waitFor(base);
  console.log(`Auditing ${base} (${section})`);
  const audit = Bun.spawn(['node', 'tools/a11y/a11y.mjs', section], {
    cwd: root,
    stdout: 'inherit',
    stderr: 'inherit',
    env: { ...process.env, BASE: base, OUT: resolve(root, 'tools/a11y/out') },
  });
  started.push(audit);
  return await audit.exited;
}

let code = 1;
try {
  code = await main();
} catch (problem) {
  console.error(problem instanceof Error ? problem.message : String(problem));
} finally {
  stopAll();
}
process.exit(code);
