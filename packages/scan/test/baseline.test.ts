import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BaselineError, compare, makeBaseline, readBaseline } from '../src/baseline.ts';
import type { KeyedFinding } from '../src/keys.ts';
import type { FindingKind } from '../src/types.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function f(key: string, folder = 'src', kind: FindingKind = 'hand-rolled-control'): KeyedFinding {
  return { kind, file: `${folder}/A.tsx`, line: 1, what: 'what', instead: 'instead', key, folder };
}

describe('makeBaseline', () => {
  test('counts by folder and kind, leaves out empty ones, and sorts keys', () => {
    const baseline = makeBaseline([f('b'), f('a'), f('c', 'ui', 'typed-in-colour')], '1');
    expect(baseline).toEqual({
      version: 1,
      groupBy: '1',
      counts: { src: { 'hand-rolled-control': 2 }, ui: { 'typed-in-colour': 1 } },
      keys: ['a', 'b', 'c'],
    });
  });
});

describe('compare', () => {
  const base = makeBaseline([f('a'), f('b')], '1');
  test('the same findings pass', () => {
    const result = compare(base, [f('a'), f('b')]);
    expect(result).toMatchObject({ passed: true, newFindings: [], risen: [], fewer: 0 });
  });
  test('one added finding fails with exactly that finding and its folder and kind', () => {
    const added = f('c');
    const result = compare(base, [f('a'), f('b'), added]);
    expect(result.passed).toBe(false);
    expect(result.newFindings).toEqual([added]);
    expect(result.risen).toEqual([{ folder: 'src', kind: 'hand-rolled-control', was: 2, now: 3 }]);
  });
  test('a changed key with the same counts fails as a new finding', () => {
    const result = compare(base, [f('a'), f('z')]);
    expect(result.passed).toBe(false);
    expect(result.newFindings.map(x => x.key)).toEqual(['z']);
    expect(result.risen).toEqual([]);
  });
  test('a removed finding passes and says how many fewer', () => {
    expect(compare(base, [f('a')])).toMatchObject({ passed: true, fewer: 1 });
  });
});

describe('readBaseline', () => {
  function file(text: string): string {
    const folder = mkdtempSync(join(tmpdir(), 'inregister-baseline-'));
    made.push(folder);
    const path = join(folder, 'drift-baseline.json');
    writeFileSync(path, text);
    return path;
  }
  test('reads what makeBaseline wrote', () => {
    const baseline = makeBaseline([f('a')], '2');
    expect(readBaseline(file(JSON.stringify(baseline)))).toEqual(baseline);
  });
  test('a missing file, bad JSON and a wrong shape each throw BaselineError naming the file', () => {
    const missing = join(tmpdir(), 'inregister-no-such-baseline.json');
    expect(() => readBaseline(missing)).toThrow(BaselineError);
    expect(() => readBaseline(missing)).toThrow('inregister-no-such-baseline.json');
    for (const text of ['{', '{ "version": 2 }', '[]', '{ "version": 1, "groupBy": "1", "counts": { "src": { "nonsense": 1 } }, "keys": [] }']) {
      const path = file(text);
      expect(() => readBaseline(path)).toThrow(BaselineError);
      expect(() => readBaseline(path)).toThrow('drift-baseline.json');
    }
  });
});
