import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { share, testFiles } from './test.ts';

describe('test shards', () => {
  test('every file goes to exactly one shard', () => {
    const files = testFiles();
    const shards = share(files, {}, 6);
    expect(shards.flat().sort()).toEqual(files);
    expect(shards.every(shard => shard.length > 0)).toBe(true);
  });

  test('the longest files are spread out, so the shards end together', () => {
    const shards = share(['a', 'b', 'c', 'd', 'e'], { a: 10, b: 9, c: 2, d: 1, e: 1 }, 2);
    expect(shards).toEqual([['a', 'd', 'e'], ['b', 'c']]);
  });

  test('a file with no time yet counts as the middle time', () => {
    const shards = share(['new', 'x', 'y', 'z'], { x: 5, y: 1, z: 1 }, 2);
    expect(shards.flat().sort()).toEqual(['new', 'x', 'y', 'z']);
    expect(shards.find(shard => shard.includes('x'))).not.toContain('new');
  });

  test('CI runs as many shards as its matrix lists', () => {
    const workflow = readFileSync(join(import.meta.dir, '..', '..', '.github', 'workflows', 'checks.yml'), 'utf8');
    const listed = workflow.match(/^\s*shard: \[([^\]]+)\]/m)?.[1]?.split(',').map(one => Number(one.trim()));
    const count = Number(workflow.match(/--shards (\d+)/)?.[1]);
    expect(listed).toEqual(Array.from({ length: count }, (_, at) => at + 1));
  });
});
