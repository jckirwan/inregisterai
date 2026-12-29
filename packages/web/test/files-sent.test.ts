import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a chosen file goes to the call that takes it and nowhere else (0158)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'files-sent.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const seen: unknown = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || '{}');
  expect(seen, run.stderr.toString()).toEqual({
    // A file field the call does not name is not sent, and one with nothing chosen is left out.
    one: { status: 'done', sent: { note: 'hi', cv: 'cv.pdf' } },
    several: { status: 'done', sent: { note: 'hi', cv: 'cv.pdf', more: ['cv.pdf', 'cv.doc'] } },
    wrong: { status: 'invalid', sent: {} },
    given: { status: 'done', sent: { note: 'hi', cv: 'cv.pdf', more: ['cv.pdf', 'cv.doc'] } },
    givenWrong: { status: 'invalid', sent: {} },
    state: { form: { done: true } },
  });
}, 60_000);
