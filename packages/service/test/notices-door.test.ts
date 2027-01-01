/** A tool with only `get` and `register` gets notices any part of the site can raise: the card and the state it is drawn from. */
import { afterAll, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const tmp = mkdtempSync(join(tmpdir(), 'inregister-notices-'));
for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

test('the notices recipe registers with its wiring', async () => {
  const registry = new Registry(join(tmp, 'definition'));
  const recipe = registry.recipe('notices')!;
  const result = await registry.register({ ...(recipe.wiring as object), cards: [...recipe.parts, recipe.card] } as never);
  expect(result).toMatchObject({ accepted: true });
});
