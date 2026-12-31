import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, unknown> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'notices.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('notes any part raises (0187)', () => {
  test('nothing is said on the console', () => {
    // The bare layer of a test has no plan, and says so.
    expect(seen.errors.filter(said => !said.includes('given no plan'))).toEqual([]);
  });
  test('the region is a polite live region, there before any note', () => {
    expect([seen['live'], seen['before']]).toEqual(['polite', []]);
  });
  test('the first few show and the rest wait', () => {
    expect(seen['limited']).toEqual(['First note', 'Second note']);
  });
  test('a note is changed in place, and a change of one that has gone adds nothing', () => {
    expect(seen['late']).toBe(3);
    expect(seen['changed']).toEqual(['First note', 'Second, changed']);
  });
  test('a note goes after its time and the next takes its place', () => {
    expect(seen['timed']).toEqual(['Second, changed', 'Third note']);
  });
  test('its close button and its own button take it out of the list', () => {
    expect(seen['closed']).toEqual(['Third note']);
    expect(seen['acted']).toEqual([]);
  });
});
