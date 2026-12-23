/** Where the recipes are when none are named: inside the npm package, or `recipes/` of this repository. */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function bundledRecipes(): string | undefined {
  const here = dirname(fileURLToPath(import.meta.url));
  return [resolve(here, '..', 'recipes'), resolve(here, '..', '..', '..', 'recipes')].find(folder => existsSync(folder));
}
