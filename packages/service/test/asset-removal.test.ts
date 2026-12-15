import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { Registry } from '../src/registry.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

/**
 * A copy of the sample inside the repository (the git-ignored `generated/`), built on a small library that brings one
 * icon set and one stored file. `where` is the library folder relative to the definition: inside it or beside it.
 */
function withLibrary(where: string): { root: string; registry: Registry; libraryHash: string } {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-asset-removal-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  for (const [folder, from, to] of [
    [join(tmp, 'definition', 'blocks'), '"../../packages/', '"../../../../packages/'],
    [join(tmp, 'registered'), "'../../packages/", "'../../../../packages/"],
  ] as const) {
    for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
      const path = join(folder, file);
      const text = readFileSync(path, 'utf8');
      if (text.includes(from)) writeFileSync(path, text.replaceAll(from, to));
    }
  }
  const root = realpathSync(join(tmp, 'definition'));
  const library = join(root, where);
  mkdirSync(join(library, 'blocks'), { recursive: true });
  mkdirSync(join(library, 'assets', 'files'), { recursive: true });
  writeFileSync(join(library, 'library.json'), JSON.stringify({ name: 'test-library', version: '1.0.0', package: '@test/library' }));
  const material = JSON.parse(readFileSync(join(root, 'assets', 'material.json'), 'utf8')) as Record<string, unknown>;
  writeFileSync(join(library, 'assets', 'libset.json'), JSON.stringify({ ...material, name: 'libset' }));
  // A copy of a sample file under a hash the definition does not have, so it is the library's alone.
  const libraryHash = 'c'.repeat(64);
  const logo = readdirSync(join(root, 'assets', 'files')).find(name => name.endsWith('.svg')) as string;
  cpSync(join(root, 'assets', 'files', logo), join(library, 'assets', 'files', `${libraryHash}.svg`));
  const manifest = JSON.parse(readFileSync(join(root, 'inregister.json'), 'utf8')) as Record<string, unknown>;
  writeFileSync(join(root, 'inregister.json'), JSON.stringify({ ...manifest, library: where }, null, 2));
  return { root, registry: new Registry(root), libraryHash };
}

describe('removing assets is held to the definition\'s own (#84)', () => {
  for (const [label, where] of [
    ['a library inside the assets folder, whose paths do not start with ..', join('assets', 'vendor-lib')],
    ['a library beside the definition, whose paths start with ..', join('..', 'lib')],
  ] as const) {
    test(`${label}: its asset and its file are refused by name and by hash`, () => {
      const { root, registry, libraryHash } = withLibrary(where);
      expect(loadDefinition(root).lockedAssets).toContain('libset');
      const byName = registry.register({ remove: { assets: ['libset'] } });
      expect(byName.accepted).toBe(false);
      expect(byName.problems[0]?.message).toContain('not this definition\'s own');
      const byHash = registry.register({ remove: { files: [libraryHash] } });
      expect(byHash.accepted).toBe(false);
      expect(byHash.problems[0]?.message).toContain('not this definition\'s own');
      expect(existsSync(join(root, where, 'assets', 'libset.json'))).toBe(true);
      expect(existsSync(join(root, where, 'assets', 'files', `${libraryHash}.svg`))).toBe(true);
    });
  }

  test('an owned asset nothing uses is removed, beside a library', () => {
    const { root, registry } = withLibrary(join('..', 'lib'));
    const set = JSON.parse(readFileSync(join(root, 'assets', 'material.json'), 'utf8')) as Record<string, unknown>;
    writeFileSync(join(root, 'assets', 'spare.json'), JSON.stringify({ ...set, name: 'spare' }));
    registry.reload();
    const answer = registry.register({ remove: { assets: ['spare'] } });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toContain('assets/spare.json');
    expect(existsSync(join(root, 'assets', 'spare.json'))).toBe(false);
  });
});
