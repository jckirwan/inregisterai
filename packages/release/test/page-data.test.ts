import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A page's data is read from its own `script[id="..."]`. `getElementById` gives the first element with that id, and a
 * writer's words can give one to another element, so no guide, example or recipe shows it for data.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const BY_ID = /JSON\.parse\(\s*document\.getElementById\(/;

describe('the page data a guide reads', () => {
  test('is never found by id alone', () => {
    const found = ['docs', 'recipes', 'examples', 'packages/release/src', 'packages/web/src', 'packages/gateway/src', 'apps']
      .flatMap(folder => [...new Bun.Glob('**/*.{md,ts,tsx,js,mjs,php,cshtml,rb,html}').scanSync(join(ROOT, folder))].map(path => join(folder, path)))
      .filter(path => !path.includes('node_modules') && BY_ID.test(readFileSync(join(ROOT, path), 'utf8')));
    expect(found).toEqual([]);
  });

  test('is read from a script in the WordPress guide', () => {
    expect(readFileSync(join(ROOT, 'docs', 'wordpress.md'), 'utf8')).toContain(`document.querySelector('script[id="inregister-blocks"]')`);
  });
});
