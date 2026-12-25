import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = { status: string; field: string | null; sent: unknown[]; said: string[] };
let seen: Record<'given' | 'none' | 'empty' | 'broken' | 'unknown', Seen>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'action-said.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen.given === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('an action never stops in silence (#375)', () => {
  test('an empty string or a null that the args give is sent, though a field of that name on the page is empty', () => {
    expect([seen.given, seen.none]).toEqual([
      { status: 'done', field: null, sent: [['save', { email: '' }]], said: [] },
      { status: 'done', field: null, sent: [['save', { email: null }]], said: [] },
    ]);
  });

  test('an empty field the call needs sends nothing, and says which field', () => {
    expect([seen.empty.status, seen.empty.field, seen.empty.sent]).toEqual(['invalid', 'email', []]);
    expect(seen.empty.said).toHaveLength(1);
    expect(seen.empty.said[0]).toContain('the action "save" was not done: the field "email" is not valid');
  });

  test('a call that throws and a name that is not there are said too', () => {
    expect([seen.broken.status, seen.unknown.status]).toEqual(['failed', 'unknown']);
    expect(seen.broken.said).toEqual(['InRegisterAi: the action "broken" was not done: The connector threw.']);
    expect(seen.unknown.said[0]).toContain('"nothing" was not done');
  });
});
