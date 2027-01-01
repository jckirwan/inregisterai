import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> & { errors: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'pictures.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('slides, avatars, pictures, frames and saved files (0209)', () => {
  test('initials come from the first and last words of a name', () => {
    expect(seen['initials']).toEqual(['AL', 'P', 'GH']);
  });

  test('an avatar shows its initials while the picture loads, and the picture alone once it has', () => {
    expect(seen['loading']).toEqual({ letters: 'AL', picture: true });
    expect(seen['loaded']).toEqual({ letters: '', picture: true });
  });

  test('a picture may be stretched, turned and faded', () => {
    expect(seen['stretched']).toEqual([true, true, true]);
  });

  test('a frame is drawn only for an https address on a listed host that is not the page itself', () => {
    expect(seen['refused']).toBe(true);
    expect(seen['frames']).toEqual([null, true, true, true]);
  });

  test('a CSV cell is never read as a formula, and a file name has no folder', () => {
    expect(seen['csv']).toBe("First,b\r\n'=1+1,\"x,y\"\r\n-2,");
    expect(seen['file']).toEqual(['etc passwd.csv', 'report.csv', 'download.txt']);
  });

  test('nothing is thrown', () => {
    expect(seen.errors).toEqual([]);
  });
});

test('slides shows several, stops at its ends without loop and waits for a play button; reveal clips by the value', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'slides.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const said = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as Record<string, unknown>;
  // "b" is the last place a window of two may start, so next goes nowhere.
  expect(said).toEqual({ hidden: [true, false, false], moved: ['a'], clip: 'inset(0 75% 0 0)' });
}, 60_000);
