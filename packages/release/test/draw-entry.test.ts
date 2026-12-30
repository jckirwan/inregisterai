import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** `inregister draw` as a site gets it (0085): from the release alone, under plain Node. The service itself is tested in packages/service. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-draw-entry-'));
const release = join(out, 'release');
const definition = join(ROOT, 'generated', 'web', 'definition.json');
const KEY = 'a-key-made-up-for-this-test-only-0123456789';

beforeAll(() => {
  const built = Bun.spawnSync(['bun', 'packages/release/src/cli.ts', release], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

test('draws from the release alone, the same HTML as its own server.js, and stops when it is told to', async () => {
  const running = Bun.spawn(['node', join(release, 'cli.mjs'), 'draw', definition, '--port', '0'], { cwd: out, env: { ...process.env, INREGISTER_DRAW_KEY: KEY }, stdout: 'pipe', stderr: 'pipe' });
  try {
    let said = '';
    let address: string | undefined;
    const reader = running.stderr.getReader();
    while (address === undefined) {
      const { done, value } = await reader.read();
      if (done) throw new Error(`It stopped: ${said}`);
      said += new TextDecoder().decode(value);
      address = /(http:\/\/127\.0\.0\.1:\d+\/draw)/.exec(said)?.[1];
    }
    const options = { page: 'pricing-page', language: 'fr' };
    const ask = (key: string): Promise<Response> => fetch(address, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(options) });
    const drawn = await ask(KEY);
    expect(drawn.status).toBe(200);
    const script = join(out, 'direct.mjs');
    writeFileSync(script, `import { readFileSync } from 'node:fs';\nimport { renderPageToHtml } from ${JSON.stringify(join(release, 'web', 'server.js'))};\nprocess.stdout.write(renderPageToHtml({ definition: JSON.parse(readFileSync(${JSON.stringify(definition)}, 'utf8')), ...${JSON.stringify(options)} }));\n`);
    const direct = Bun.spawnSync(['node', script], { stdout: 'pipe', stderr: 'pipe' }).stdout.toString();
    expect(direct.length).toBeGreaterThan(1000);
    expect((await drawn.text()) === direct).toBe(true);
    expect((await ask('wrong')).status).toBe(401);
    // One composition too, for a post of the site's own (0149).
    const block = await fetch(address, { method: 'POST', headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ block: 'plan-card', id: 'post-1', props: { plan: { id: 'a', name: 'Solo', features: [] } }, text: { chooseLabel: 'Choose' } }) });
    expect(block.status).toBe(200);
    expect(await block.text()).toContain('data-ir-block="post-1"');
    // The process that draws may fill only so much memory: one large body took it to 900 MB.
    const processes = Bun.spawnSync(['ps', '-axo', 'ppid=,args='], { stdout: 'pipe' }).stdout.toString().split('\n');
    expect(processes.filter(line => line.trim().startsWith(`${running.pid} `)).join('\n')).toContain('--max-old-space-size=512');
  } finally {
    running.kill('SIGTERM');
  }
  expect(await running.exited).toBe(0);
}, 60_000);

test('does not start without a key', () => {
  const ran = Bun.spawnSync(['node', join(release, 'cli.mjs'), 'draw', definition, '--port', '0'], { env: { PATH: process.env['PATH'] ?? '' }, stdout: 'pipe', stderr: 'pipe' });
  expect(ran.exitCode).toBe(2);
  expect(ran.stderr.toString()).toContain('INREGISTER_DRAW_KEY');
});
