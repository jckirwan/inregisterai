import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

/** A site's own atom (#375): what it is handed that no attribute can hold, and a change of brand. */
let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'own-atoms.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  expect(run.stderr.toString()).toBe('');
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as Record<string, unknown>;
}, 60_000);

describe('a list handed to an atom', () => {
  test('reaches it as a list, set before or after the element is defined', () => {
    expect([seen['early'], seen['again']]).toEqual(['a,b', 'c']);
  });

  test('is never turned into text by the atom, and the newer of a list and an attribute wins', () => {
    expect([seen['object'], seen['attribute'], seen['back'], seen['cleared']]).toEqual(['text:[object Object]', 'text:plain', ['d', false], 'text:']);
  });
});

describe('a new brand', () => {
  test('draws again an atom that reads it in script: on the event, on data-brand and from a followed registry', () => {
    expect([seen['event'], seen['dataBrand'], seen['followed']]).toEqual([1, 1, 1]);
  });

  test('draws nothing for another key, or for an atom that left the page', () => {
    expect([seen['otherKey'], seen['removed']]).toEqual([0, 0]);
  });
});
