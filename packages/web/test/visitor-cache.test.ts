/** Once a visitor has gone, nothing held for them is left for the next person (records 0060, 0075, 0092). */
import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: { kept: Record<string, unknown>; used: Record<string, Record<string, unknown>> };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'visitor-cache.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.kept === undefined) throw new Error(run.stderr.toString());
}, 60_000);

test('a kept slice of a page closed while signed in is there for the same visitor only', () => {
  expect(seen.kept).toEqual({
    ana: { held: ['anas-town', 'anas-street'], anaStored: true },
    ben: { held: ['', ''], anaStored: false },
    out: { held: ['', ''], anaStored: false },
  });
});

describe.each(['out', 'ben'])('useQuery with a value from a visitor\'s slice, then %s', next => {
  test('nothing asked with their value is shown, held or asked again', () => {
    const one = seen.used[next] ?? {};
    expect(one['before']).toBe('near.list anas-town | all.list');
    expect(one['after']).toBe('near.list | all.list');
    expect(one['held']).toEqual([null, null]);
    expect((one['askedAfter'] as string[]).filter(text => text.includes('anas'))).toEqual([]);
  });

  test('a public answer asked with no input stays', () => {
    expect(seen.used[next]?.['publicKept']).toBe('ready');
    expect((seen.used[next]?.['askedAfter'] as string[]).filter(text => text.startsWith('all.'))).toEqual([]);
  });
});
