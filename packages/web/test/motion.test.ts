import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

import { expandNode } from '../../definition/src/shorthand.ts';
import { nodeTogetherProblems } from '../../check/src/together.ts';

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'motion.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen['held'] === undefined) throw new Error(spawned.stderr.toString());
}, 60_000);

describe('motion, focus and timing (0201)', () => {
  test('hold-focus: a press by pointer leaves focus in the field, a press by key leaves it on the button', () => {
    expect([seen['held'], seen['byKey'], seen['byPointer']]).toEqual([true, 'eye', 'field']);
  });

  test('revert-after: done comes after the named moment, not before', () => {
    expect(seen['early']).toEqual([]);
    expect(seen['late']).toEqual(['done {}']);
  });

  test('advance-value: it moves on, fills when the work ends, then is done', () => {
    expect(seen['advance']).toEqual(['advance {"value":8}', 'advance {"value":100}', 'done {}']);
  });

  test('tell-arrival: for less motion each pair is raised at once', () => {
    expect(seen['arrival']).toEqual(['arriving', 'arrived', 'leaving', 'left']);
  });

  test('live-region: newonly is not atomic, and without it nothing is said about it', () => {
    expect([seen['newest'], seen['whole']]).toEqual(['false', null]);
  });

  test('focus-restore: a press that closes the atom gets focus back to what had it', () => {
    expect(seen['restored']).toBe('opener');
  });

  test("a node's motion fields are read, and each needs what it works on", () => {
    const problems: string[] = [];
    const node = expandNode({ stack: { when: '@props.on', enter: 'scale', pace: 'slow', delay: 'short', keepmounted: true, children: [] } }, {}, problems);
    expect([node.enter, node.pace, node.delay, node.keepmounted]).toEqual(['scale', 'slow', 'short', true]);
    expect(nodeTogetherProblems(node, 'composition[0]', 'test')).toEqual([]);
    const bare = expandNode({ stack: { pace: 'slow', keepmounted: true, children: [] } }, {}, []);
    expect(nodeTogetherProblems(bare, 'composition[0]', 'test').map(one => one.code)).toEqual(['IR136', 'IR136']);
  });
});
