import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('nothing a page drew for one visitor stays for the next, or for no one', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'visitor-page.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const last = run.stdout.toString().trim().split('\n').at(-1) ?? '';
  if (last === '') throw new Error(run.stderr.toString());
  const seen = JSON.parse(last) as Record<string, unknown>;
  const start = { data: 'data of ana', typed: 'ana private words', open: 2, marked: true };
  const nothing = { data: null, typed: '', open: 0, marked: false };
  const ben = { ...nothing, data: 'data of ben' };
  // Send with an empty note is not sent: the field is required.
  const changed = (end: unknown) => ({ start, end, sent: [] });
  const { 'typed again': again, ...changes } = seen;
  expect(again).toEqual({ untouched: 'older words', newer: 'newer words', erased: '' });
  expect(changes).toEqual(
    Object.fromEntries(
      ['needs', 'open'].flatMap(page => [
        ...['routine', 'site', 'message', 'sign out, then another'].map(how => [`${page}: ${how}`, changed(ben)]),
        [`${page}: sign out`, changed(nothing)],
      ]),
    ),
  );
}, 60_000);
