/**
 * `bun run a11y [section] [--skip-build]`: the WCAG 2.2 AA gate.
 *
 * It builds the React demo, serves the build with the preview server on a free port, and runs the audit in a headless
 * browser (axe on every route, brand, language and width; every open state; scripted checks of focus, target size and
 * non-text contrast; every block inside the strong and inverse tones of a band). It exits 1 on any failure.
 *
 * Every process it starts (the server, the audit and its browser) is stopped when it finishes, on success, on failure and on Ctrl-C.
 *
 * `section` is one of `axe`, `states`, `checks`, `controls`, `bands`, `layout`, `motion`, `panels`, `brand`, `print`, `part` or `all`
 * (the default). `part` audits every sample page drawn inside a shadow-root part (record 0051), from the page `partPage` builds.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { blockElementNames, blocksStylesheet } from '../../packages/release/src/css.ts';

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

/**
 * Waits for the server to say it is listening, on its first line of output. That is the signal: once Bun.serve has
 * returned, the port is taken and answers. If the server stops first, it never will. The minute is only there to end a
 * run that has stuck; it is not how long the server is expected to take.
 */
async function listening(server: Bun.Subprocess<'ignore', 'pipe', 'inherit'>, address: string): Promise<void> {
  const reader = server.stdout.getReader();
  const said = (async (): Promise<boolean> => {
    const text = new TextDecoder();
    let heard = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return false;
      heard += text.decode(value, { stream: true });
      if (heard.includes(address)) return true;
    }
  })();
  const stuck = Bun.sleep(60_000).then(() => false);
  const up = await Promise.race([said, server.exited.then(() => false), stuck]);
  if (!up) throw new Error(`The preview server did not start at ${address}.`);
  reader.releaseLock();
  // Nobody reads the rest, so let it go rather than fill the pipe.
  void server.stdout.pipeTo(new WritableStream());
}

/**
 * The page the `part` section audits (record 0051): `dist/part/`, with the runtime, the release's blocks stylesheet and the
 * sample's brand stylesheet. Each sample page is drawn inside a shadow-root part, with nothing on the page itself.
 */
async function partPage(dist: string): Promise<void> {
  const at = join(dist, 'part');
  mkdirSync(at, { recursive: true });
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'part-entry.ts')], outdir: at, target: 'browser', naming: 'part.js', define: { 'process.env.NODE_ENV': '"development"' } });
  if (!built.success) throw new AggregateError(built.logs, 'The part page did not build.');
  const definition = loadDefinition(join(root, 'definition'));
  writeFileSync(join(at, 'blocks.css'), await blocksStylesheet(join(root, 'packages', 'web', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder))));
  writeFileSync(join(at, 'brands.css'), readFileSync(join(root, 'generated', 'web', 'brands.css'), 'utf8'));
  writeFileSync(join(at, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>A page in a shadow-root part</title></head><body><div id="part"></div><script type="module" src="part.js"></script></body></html>\n');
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
  await partPage(resolve(root, 'apps/react-demo/dist'));
  const port = await freePort();
  const server = Bun.spawn(['bun', 'packages/web/mock/serve.ts', 'apps/react-demo/dist', String(port)], { cwd: root, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' });
  started.push(server);
  const base = `http://localhost:${port}`;
  await listening(server, base);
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
