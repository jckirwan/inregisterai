import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { webRegistrations } from '../src/web.ts';

/**
 * Issue 34. A site's own coded blocks must still be defined after a production build, in a package that says
 * `"sideEffects": false`. The build is real: Bun bundles and minifies a small app that uses the generated file.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const HERE = join(ROOT, 'generated', `test-production-${crypto.randomUUID().slice(0, 8)}`);
const CODED = Object.values(SAMPLE.entries)
  .filter(card => card.kind === 'coded')
  .map(card => `ir-${card.name}`)
  .sort();

interface Built {
  defineAll: (registry: unknown) => void;
}

/**
 * Bundles and minifies in a process of its own: inside the test runner, the bundler cannot resolve the workspace
 * packages' subpath exports, which a site's build can.
 */
async function build(entry: string, name: string): Promise<Built> {
  const out = join(HERE, 'dist', `${name}.js`);
  const run = Bun.spawnSync(['bun', 'build', join(HERE, entry), '--outfile', out, '--target', 'browser', '--format', 'esm', '--minify', '--define', 'process.env.NODE_ENV="production"'], { cwd: ROOT });
  expect(run.exitCode, `${run.stdout.toString()}${run.stderr.toString()}`).toBe(0);
  return (await import(out)) as Built;
}

/** Runs what an app runs when the page loads, against a stand-in for `customElements`, and says which tags it defined. */
function definedBy(built: Built): string[] {
  const seen = new Map<string, unknown>();
  built.defineAll({ get: (tag: string) => seen.get(tag), define: (tag: string, element: unknown) => void seen.set(tag, element) });
  return [...seen.keys()].sort();
}

beforeAll(() => {
  Reflect.set(globalThis, 'HTMLElement', Reflect.get(globalThis, 'HTMLElement') ?? class {});
  mkdirSync(join(HERE, 'out', 'web'), { recursive: true });
  // The app's package says nothing it imports has side effects, as many real ones do.
  writeFileSync(join(HERE, 'package.json'), JSON.stringify({ name: 'a-site', private: true, type: 'module', sideEffects: false }));
  writeFileSync(join(HERE, 'out', 'web', 'registered.ts'), webRegistrations(SAMPLE, join(HERE, 'out')));
  const register = join(ROOT, 'packages', 'web', 'src', 'blocks', 'register.ts');
  // What the generated file is for: the app calls it, then defines the blocks.
  writeFileSync(
    join(HERE, 'app.ts'),
    `import { registerOwnBlocks } from './out/web/registered';\nimport { defineRegistered } from '${register}';\nexport function defineAll(registry: CustomElementRegistry): void {\n  registerOwnBlocks();\n  defineRegistered(registry);\n}\n`,
  );
  // The way the file used to be used: imported for its side effect only.
  writeFileSync(
    join(HERE, 'old-app.ts'),
    `import './out/web/old-registered';\nimport { defineRegistered } from '${register}';\nexport function defineAll(registry: CustomElementRegistry): void {\n  defineRegistered(registry);\n}\n`,
  );
  const old = webRegistrations(SAMPLE, join(HERE, 'out'))
    .replace('export function registerOwnBlocks(): void {', '{');
  writeFileSync(join(HERE, 'out', 'web', 'old-registered.ts'), old);
});

afterAll(() => rmSync(HERE, { recursive: true, force: true }));

describe('a production build of an app with coded blocks', () => {
  test('defines every one of them, in a package with sideEffects: false, with no post-processing', async () => {
    const built = await build('app.ts', 'app');
    expect(CODED.length).toBeGreaterThan(80);
    expect(definedBy(built)).toEqual(CODED);
  });

  test('would have lost them under the old way: imported for its side effect only', async () => {
    const built = await build('old-app.ts', 'old-app');
    expect(definedBy(built).length).toBeLessThan(CODED.length);
  });

  test('imports the code without an extension, so the card beside it cannot be picked', () => {
    const file = webRegistrations(SAMPLE, join(HERE, 'out'));
    expect(file).not.toMatch(/from '[^']*\.(?:ts|js)';/);
    expect(file).toContain('export function registerOwnBlocks(): void {');
  });
});
