/** The npm package as the maintainer publishes it, packed and installed the way a site installs it (by the alias). */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { RELEASE_VERSION } from '../../web/src/release.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made = realpathSync(mkdtempSync(join(tmpdir(), 'release package ')));
const out = join(made, 'package');
const site = join(made, 'site');
let said = '';
const run = (command: string[], cwd: string = ROOT): string => {
  const done = Bun.spawnSync(command, { cwd, stdout: 'pipe', stderr: 'pipe' });
  if (!done.success) throw new Error(`${command.join(' ')}\n${done.stdout.toString()}${done.stderr.toString()}`);
  return done.stdout.toString();
};
const files = (folder: string): string[] => [...new Bun.Glob('**/*').scanSync({ cwd: folder, dot: true })].sort();
const text = (file: string): string => readFileSync(join(out, file), 'utf8');

beforeAll(() => {
  said = run([process.execPath, 'packages/release/build.ts', out]);
  const packed = run(['npm', 'pack', '--json', '--pack-destination', made], out);
  const tarball = join(made, (JSON.parse(packed) as { filename: string }[])[0]!.filename);
  Bun.spawnSync(['mkdir', site]);
  writeFileSync(join(site, 'package.json'), '{ "name": "a-site", "type": "module" }\n');
  run(['npm', 'install', '--offline', '--no-audit', '--no-fund', '--save-exact', `@inregister/release@file:${tarball}`], site);
}, 300_000);
afterAll(() => rmSync(made, { recursive: true, force: true }));

type Pack = { name: string; version: string; private?: boolean; files: string[]; license: string; dependencies?: object; publishConfig: { access: string }; exports: Record<string, unknown>; bin: Record<string, string> };
const pack = (): Pack => JSON.parse(text('package.json')) as Pack;

describe('@inregisterai/release', () => {
  test('is named, versioned and open to publish', () => {
    expect(pack()).toMatchObject({ name: '@inregisterai/release', version: RELEASE_VERSION, license: 'Apache-2.0', publishConfig: { access: 'public' }, bin: { inregister: 'cli.mjs' } });
    expect(pack().private).toBeUndefined();
    expect(pack().dependencies).toBeUndefined();
    expect(JSON.parse(text('library/library.json'))).toMatchObject({ version: RELEASE_VERSION, package: '@inregister/release' });
  });

  test('carries the licence, the notice and the notice of everything bundled into it', () => {
    expect(text('LICENSE')).toContain('Apache License');
    expect(text('NOTICE')).toContain('InRegisterAi');
    const notices = text('THIRD-PARTY-NOTICES.txt');
    for (const name of ['happy-dom', 'tailwindcss', '@modelcontextprotocol/server', 'mongodb', 'postgres', 'zod', 'hono', 'ws']) expect(notices).toContain(`\n${name} `);
    expect(notices).toContain('Permission is hereby granted');
  });

  test('holds no product source, no test, no map and no path of the machine it was built on', () => {
    const all = files(out);
    // A recipe's connector is what a site registers, so it is the one TypeScript a release carries.
    expect(all.filter(file => /\.tsx?$/.test(file) && !/\.d\.c?ts$/.test(file) && !file.startsWith('recipes/'))).toEqual([]);
    expect(all.filter(file => /(^|\/)(test|node_modules)\/|\.test\.|\.map$|(^|\/)\.env/.test(file))).toEqual([]);
    expect(all.filter(file => readFileSync(join(out, file), 'utf8').includes(ROOT))).toEqual([]);
  });

  test('says how to install it under the name sites import, and reports its size', () => {
    expect(text('README.md')).toContain(`"@inregister/release": "npm:@inregisterai/release@${RELEASE_VERSION}"`);
    expect(said).toMatch(/web\/\s+\d+ files\s+[\d,]+ KB/);
    expect(said).toMatch(/total\s+\d+ files\s+[\d,]+ KB unpacked, [\d,]+ KB packed/);
  });

  test('installs from its tarball under the alias, and every export resolves', () => {
    const installed = join(site, 'node_modules', '@inregister', 'release');
    expect((JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8')) as Pack).name).toBe('@inregisterai/release');
    const names = Object.keys(pack().exports).map(key => key.replace('./blocks/*', './blocks/button').replace(/^\./, '@inregister/release'));
    writeFileSync(
      join(site, 'probe.mjs'),
      [
        "import { createRequire } from 'node:module';",
        'const require = createRequire(import.meta.url);',
        `for (const name of ${JSON.stringify(names.filter(name => !name.endsWith('/gateway')))}) import.meta.resolve(name);`,
        "await import('@inregister/release/server');",
        "require('@inregister/release/server');",
        "await import('@inregister/release/gateway');",
        "console.log('ok');",
      ].join('\n'),
    );
    expect(run(['node', 'probe.mjs'], site).trim()).toBe('ok');
  });

  test('its command line checks a definition under plain Node', () => {
    const done = Bun.spawnSync(['node', join(site, 'node_modules', '@inregister', 'release', 'cli.mjs'), 'find', 'button'], { cwd: site, stdout: 'pipe', stderr: 'pipe' });
    expect(done.success).toBe(true);
    expect(done.stdout.toString()).toContain('button');
    expect(existsSync(join(site, 'node_modules', '.bin', 'inregister'))).toBe(true);
  });
});
