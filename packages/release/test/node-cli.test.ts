import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE = readFileSync(join(import.meta.dir, '..', 'src', 'node-cli.ts'), 'utf8');

describe("the release's tool", () => {
  // A site's build runs check and generate, often on an older Node than the service needs. Loading the service at the
  // top of the tool once broke every command on Node 18, and with it a site's build.
  test('loads the service only when serve is asked for', () => {
    const staticImports = [...SOURCE.matchAll(/^import .* from '([^']+)';$/gm)].map(match => match[1] ?? '');
    expect(staticImports.filter(path => path.includes('/service/') && !path.endsWith('/usage.ts'))).toEqual([]);
    expect(SOURCE).toContain("await import('../../service/src/serve.ts')");
  });

  test('says which Node serve needs', () => {
    expect(SOURCE).toContain('serve needs Node 20 or later');
  });
});
