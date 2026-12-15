import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = join(import.meta.dir, '..', 'src');

describe('the npm package runs on plain Node', () => {
  test('no source file of migrate calls a Bun-only API', () => {
    const files = (readdirSync(src, { recursive: true }) as string[]).filter((one) => one.endsWith('.ts'));
    const bunOnly = files.filter((one) => /\bBun\./.test(readFileSync(join(src, one), 'utf8')));
    expect(bunOnly).toEqual([]);
  });
});
