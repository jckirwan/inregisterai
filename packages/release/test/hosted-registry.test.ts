import { afterAll, beforeAll, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The registry's host runs the built release, not the source. A definition that passes from source must pass there too:
// when it does not, `/health` says no and the host keeps the old release.
const ROOT = join(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-hosted-'));

beforeAll(() => {
  const built = Bun.spawnSync(['bun', 'packages/release/src/cli.ts', join(out, 'dist', 'release')], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  // The folders `deploy/Dockerfile` puts in the image, laid out as it lays them out.
  for (const folder of ['definition', 'registered', 'recipes', 'packages']) cpSync(join(ROOT, folder), join(out, folder), { recursive: true, filter: from => !/\/(node_modules|dist|test)$/.test(from) });
}, 120_000);

afterAll(() => {
  rmSync(out, { recursive: true, force: true });
});

test("the built release serves the product's own definition, and says it is well", async () => {
  const { DATABASE_URL: _database, MONGODB_URI: _mongo, INREGISTER_STORE_MODULE: _store, INREGISTER_PROJECTS: _projects, ...env } = process.env;
  const port = String(20_000 + Math.floor(Math.random() * 20_000));
  const running = Bun.spawn(['node', 'dist/release/cli.mjs', 'serve', 'definition', '--public'], { cwd: out, env: { ...env, PORT: port }, stdout: 'ignore', stderr: 'ignore' });
  try {
    let answer: Response | undefined;
    for (let tries = 0; answer === undefined && tries < 150; tries += 1) {
      answer = await fetch(`http://127.0.0.1:${port}/health`).catch(() => undefined);
      if (answer === undefined) await Bun.sleep(100);
    }
    const said = (await answer?.json()) as { ok?: boolean; reason?: string } | undefined;
    expect({ ok: said?.ok, reason: said?.reason, status: answer?.status }).toEqual({ ok: true, reason: undefined, status: 200 });
  } finally {
    running.kill();
    await running.exited;
  }
}, 60_000);
