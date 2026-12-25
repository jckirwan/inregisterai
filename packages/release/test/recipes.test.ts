import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { copyRecipes } from '../src/recipes.ts';

// A parent folder called "test" must not leave the whole copy empty, so the scratch folder has one.
const scratch = mkdtempSync(join(tmpdir(), 'inregister-release-recipes-'));
const from = join(scratch, 'test', 'recipes');
const to = join(scratch, 'out', 'recipes');
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe('the recipes a release carries', () => {
  const kept = ['api-x/recipe.json', 'api-x/README.md', 'api-x/connector.ts', 'sign-in-x/adapter/oidc.ts', 'dialog/blocks/dialog.json'];
  const left = ['api-x/connector.test.ts', 'api-x/test/server.ts', 'api-x/__tests__/a.ts', 'dialog/shots/mui.png', 'dialog/shots/note.txt', 'api-x/picture.webp', 'api-x/node_modules/a/index.js'];
  for (const path of [...kept, ...left]) {
    mkdirSync(dirname(join(from, path)), { recursive: true });
    writeFileSync(join(from, path), 'x');
  }
  copyRecipes(from, to);

  test('code, cards and notes go', () => {
    expect(kept.filter(path => !existsSync(join(to, path)))).toEqual([]);
  });

  test('tests and pictures stay behind', () => {
    expect(left.filter(path => existsSync(join(to, path)))).toEqual([]);
  });
});
