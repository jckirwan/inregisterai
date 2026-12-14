import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';

describe('handles on a drawn page (0053)', () => {
  // The server's document is set up in a process of its own, so the other tests keep their light stand-ins.
  test('one composition drawn twice gets two sets of ids, the same on the server and in the browser, and a taken id is refused', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'handles.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, boolean>;
    if (run.exitCode !== 0) console.error(run.stderr.toString());
    expect(run.exitCode).toBe(0);
    expect(seen).toEqual({
      twoSelects: true,
      distinctSelectIds: true,
      labelsPointAtTheirOwn: true,
      headingsNamed: true,
      repeatedPartsNamedApart: true,
      noIdTwice: true,
      serverMatchesBrowser: true,
      refusedInDevelopment: true,
      warnedInProduction: true,
      redrawIsNoClash: true,
    });
  });
});
