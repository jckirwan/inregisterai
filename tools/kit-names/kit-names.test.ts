/**
 * Holds the written exception in AGENTS.md (Writing): the definition and the product's code name another component kit
 * only where matching that kit is the job. Docs and decision records may discuss kits and are not searched.
 */
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '../..');
const KIT = /shadcn|\bmui\b|material[ -]ui\b|@mui\/|\bchakra\b|\bmantine\b|\bradix[ -]ui\b|@radix-ui|headless ?ui/i;

/** Where kit names are allowed, and why. A folder ends with a slash. */
const ALLOWED = [
  'packages/migrate/', // the migrate tool
  'packages/web/src/mui-brand.ts', // the bridge migrate writes into a site (0099)
  'packages/release/src/cli.ts', // builds that bridge into the release
  'packages/release/src/readme.ts', // lists that bridge's file among the release's files
  'packages/service/src/recipes.ts', // says what each recipe matches, from its recipe.json
  'packages/service/src/mcp.ts', // the `find` description, kept by the maintainer's decision
];

/** A recipe's own folder name, such as `shadcn-card-variants`, may be written anywhere it is pointed at. */
const recipeNames = readdirSync(join(root, 'recipes')).filter(name => KIT.test(name));

export function namesAKit(line: string): boolean {
  return KIT.test(recipeNames.reduce((rest, name) => rest.replaceAll(name, ''), line));
}

const files = ['definition/**/*', 'registered/**/*', 'packages/*/src/**/*']
  .flatMap(pattern => [...new Bun.Glob(pattern).scanSync({ cwd: root, onlyFiles: true })])
  .filter(path => /\.(json|ts|tsx|css|md|html|svg)$/.test(path) && !path.includes('node_modules'))
  .filter(path => !ALLOWED.some(allowed => (allowed.endsWith('/') ? path.startsWith(allowed) : path === allowed)))
  .sort();

describe('names from other kits', () => {
  test('stay in the places AGENTS.md allows', () => {
    const found = files.flatMap(path =>
      readFileSync(join(root, path), 'utf8')
        .split('\n')
        .flatMap((line, at) => (namesAKit(line) ? [`${path}:${at + 1}`] : [])),
    );
    expect(found).toEqual([]);
  });

  test('the search reads the files and sees a name', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(namesAKit('as a menu in shadcn/ui or MUI does')).toBe(true);
    expect(namesAKit('"../recipes/shadcn-card-variants/blocks",')).toBe(false);
  });
});
