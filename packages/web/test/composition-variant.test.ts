import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = { gaps: (string | null)[]; wash: string | null; errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'composition-variant.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('a variant on a composition draws (0063, issue 267)', () => {
  test('the variant sets the composition its own settings, and its parts read them; what the use sets itself wins', () => {
    // Plain, the variant, the variant with the use's own gap, and a name the composition has no variant for.
    expect(seen.gaps).toEqual(['2', '6', '1', '2']);
  });

  test('a coded atom still takes its variant as before', () => {
    expect(seen.wash).toBe('muted');
    expect(seen.errors).toEqual([]);
  });
});
