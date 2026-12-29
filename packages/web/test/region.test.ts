import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen { none: string; unmarked: string | null; standard: string; sameElement: boolean; readers: string; unlisted: string; back: string; spanish: string }

let seen: Seen;
beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'region.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('a page is written for a region (0164)', () => {
  test('with no region anywhere the language alone decides, and the page is not marked', () => {
    expect(seen.none).toBe('February 3, 2026');
    expect(seen.unmarked).toBeNull();
  });

  test('a default region from the registry reaches a date an atom wrote on an open page, in place', () => {
    expect(seen.standard).toBe('3 February 2026');
    expect(seen.sameElement).toBe(true);
  });

  test("the reader's region wins over the default, listed or not, and taking it away gives the default back", () => {
    expect(seen.readers).toBe('February 3, 2026');
    expect(seen.unlisted).toBe('3 February 2026');
    expect(seen.back).toBe('3 February 2026');
  });

  test('a change of language alone reaches the atom', () => {
    expect(seen.spanish).toBe('3 de febrero de 2026');
  });
});
