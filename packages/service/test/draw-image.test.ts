/** The image and the host files of the drawing service alone (deploy/draw): what must be in them, and what they start. */
import { afterAll, describe, expect, test } from 'bun:test';
import { chmodSync, copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HOSTED_LIMITS } from '../src/draw-service.ts';

const root = join(import.meta.dir, '..', '..', '..');
const at = join(root, 'deploy', 'draw');
const read = (name: string): string => readFileSync(join(at, name), 'utf8');
const folder = mkdtempSync(join(tmpdir(), 'inregister-draw-image-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe('the image of the drawing service', () => {
  const file = read('Dockerfile');
  const last = file.slice(file.lastIndexOf('\nFROM '));

  test('holds each file the command and its drawing process need, and nothing of a registry', () => {
    const copied = [...last.matchAll(/^COPY (.+)$/gm)].flatMap(([, words]) => (words ?? '').split(' ').filter(word => !word.startsWith('--')).slice(0, -1));
    expect(copied.sort()).toEqual(['/src/dist/release/cli.mjs', '/src/dist/release/package.json', '/src/dist/release/web/draw-worker.js', 'deploy/draw/start.sh']);
    // Where the command looks for its drawing process.
    expect(readFileSync(join(root, 'packages', 'release', 'src', 'node-cli.ts'), 'utf8')).toContain("runDraw(args, { drawerFile: join(HERE, 'web', 'draw-worker.js')");
    expect(last).toContain(' ./web/draw-worker.js');
    for (const name of ['start.sh', 'setup.sh']) expect([name, statSync(join(at, name)).mode & 0o111]).toEqual([name, 0o111]);
  });

  test('leaves out of the build only what the image of the registry leaves out, so no folder the release is made from is missing', () => {
    expect(read('Dockerfile.dockerignore')).toBe(readFileSync(join(root, 'deploy', 'Dockerfile.dockerignore'), 'utf8'));
    expect(file).toContain('COPY . .\nRUN bun install --frozen-lockfile && bun run release');
  });

  test('runs as a user that is not root, is asked for its health, and may have a file system it cannot write', () => {
    expect(last).toMatch(/^USER node$/m);
    expect(last.indexOf('\nUSER node')).toBeGreaterThan(last.lastIndexOf('\nCOPY'));
    expect(last).not.toContain('--chown=node');
    expect(last).toMatch(/HEALTHCHECK [^]*\/health/);
    expect(read('docker-compose.yml')).toMatch(/read_only: true\n {4}cap_drop: \[ALL\]/);
  });
});

describe('starting it from what a host gives', () => {
  copyFileSync(join(at, 'start.sh'), join(folder, 'start.sh'));
  /** A `node` that says what it was asked, and ends the check as it is told to. */
  writeFileSync(join(folder, 'node'), '#!/bin/sh\necho "$*"\ncase "$*" in *--check) exit "${CHECK:-0}";; esac\n');
  chmodSync(join(folder, 'node'), 0o755);
  const start = (env: Record<string, string>): { lines: string[]; code: number } => {
    const run = Bun.spawnSync(['sh', join(folder, 'start.sh')], { env: { PATH: `${folder}:/usr/bin:/bin`, ...env }, stdout: 'pipe', stderr: 'pipe' });
    return { lines: run.stdout.toString().trim().split('\n'), code: run.exitCode };
  };

  test("takes the host's own name for it, checks first, and then runs hosted", () => {
    const render = start({ PORT: '10000', RENDER_EXTERNAL_HOSTNAME: 'a.onrender.example', INREGISTER_URL: 'https://registry.example.com' });
    const asked = 'cli.mjs draw --follow https://registry.example.com --port 10000 --hosted a.onrender.example --listen 0.0.0.0';
    expect(render).toEqual({ lines: [`${asked} --check`, asked], code: 0 });
    expect(start({ FLY_APP_NAME: 'shop-draw' }).lines[1]).toBe('cli.mjs draw --port 8080 --hosted shop-draw.fly.dev --listen 0.0.0.0');
    expect(start({ FLY_APP_NAME: 'shop-draw', INREGISTER_DRAW_HOST: 'draw.example.com', INREGISTER_DEFINITION: '/definition.json' }).lines[1]).toBe('cli.mjs draw /definition.json --port 8080 --hosted draw.example.com --listen 0.0.0.0');
  });

  test('never starts when the settings are not safe', () => {
    const run = start({ CHECK: '1', INREGISTER_DRAW_HOST: 'draw.example.com' });
    expect([run.lines.length, run.code]).toEqual([1, 1]);
  });
});

describe('the files for a host', () => {
  test('Render makes the key, and is told only where the design comes from', () => {
    const { services } = Bun.YAML.parse(read('render.yaml')) as { services: { runtime: string; dockerfilePath: string; dockerContext: string; healthCheckPath: string; envVars: { key: string; generateValue?: boolean; sync?: boolean; value?: unknown }[] }[] };
    const [service] = services;
    expect([services.length, service?.runtime, service?.dockerContext, service?.healthCheckPath]).toEqual([1, 'docker', '.', '/health']);
    expect(existsSync(join(root, service?.dockerfilePath ?? 'none'))).toBe(true);
    expect(service?.envVars.map(({ key, generateValue, sync }) => [key, generateValue === true ? 'made' : sync === false ? 'asked' : 'typed'])).toEqual([['INREGISTER_DRAW_KEY', 'made'], ['INREGISTER_URL', 'asked'], ['INREGISTER_PROJECT_KEY', 'asked'], ['INREGISTER_DRAW_HOST', 'asked']]);
  });

  test('Fly.io sends every ask to https, and to the port the image listens on', () => {
    const toml = Bun.TOML.parse(read('fly.toml')) as { env: { PORT: string }; http_service: { internal_port: number; force_https: boolean; checks: { path: string }[]; concurrency: { type: string; hard_limit: number } } };
    expect([toml.http_service.force_https, String(toml.http_service.internal_port), toml.http_service.checks[0]?.path]).toEqual([true, toml.env.PORT, '/health']);
    expect(toml.http_service.concurrency).toMatchObject({ type: 'connections', hard_limit: HOSTED_LIMITS.connections });
  });

  test('Compose shows only the proxy, and the setup makes a key and never writes over one', () => {
    const { services } = Bun.YAML.parse(read('docker-compose.yml')) as { services: Record<string, { ports?: string[] }> };
    expect(Object.entries(services).filter(([, { ports }]) => ports !== undefined).map(([name]) => name)).toEqual(['caddy']);
    copyFileSync(join(at, 'setup.sh'), join(folder, 'setup.sh'));
    const setup = (): number => Bun.spawnSync(['sh', join(folder, 'setup.sh'), 'draw.example.com', 'https://registry.example.com'], { stdout: 'pipe', stderr: 'pipe' }).exitCode;
    expect(setup()).toBe(0);
    const made = readFileSync(join(folder, '.env'), 'utf8');
    expect(made).toMatch(/^DOMAIN=draw\.example\.com\nINREGISTER_URL=https:\/\/registry\.example\.com\nINREGISTER_DRAW_KEY=[0-9a-f]{64}\n/);
    expect(statSync(join(folder, '.env')).mode & 0o077).toBe(0);
    expect(setup()).toBe(1);
    expect(readFileSync(join(folder, '.env'), 'utf8')).toBe(made);
  });
});
