import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..', '..', '..');

describe('the registry image holds every folder the sample definition registers from', () => {
  test('each top folder named in registerFrom is copied into the image', () => {
    const config = JSON.parse(readFileSync(join(root, 'definition', 'inregister.json'), 'utf8')) as { registerFrom?: string[] };
    const tops = [...new Set((config.registerFrom ?? []).map((path) => path.replace(/^\.\.\//, '').split('/')[0]))];
    const dockerfile = readFileSync(join(root, 'deploy', 'Dockerfile'), 'utf8');
    const missing = tops.filter((top) => !new RegExp(`^COPY\\b[^\\n]*\\s${top}\\s+\\./${top}\\s*$`, 'm').test(dockerfile));
    expect(missing).toEqual([]);
  });
});
