import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';

describe('a setting on a handle of a composition, drawn (0053)', () => {
  // The server's document is set up in a process of its own, so the other tests keep their light stand-ins.
  test('the part takes the use\'s value in place of the composition\'s, read in the page, and the page\'s own parts are untouched', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'reach.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, boolean>;
    if (run.exitCode !== 0) console.error(run.stderr.toString());
    expect(run.exitCode).toBe(0);
    expect(seen).toEqual({ setOnTheHandle: true, keptWhenNotSet: true, readFromThePage: true, pagePartUntouched: true, serverMatchesBrowser: true });
  });

  test('a part waits for a call whose data only a handle setting reads, then draws with the value (#187)', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'reach-wait.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, boolean>;
    if (run.exitCode !== 0) console.error(run.stderr.toString());
    expect(run.exitCode).toBe(0);
    expect(seen).toEqual({ notDrawnWhileWaiting: true, drawnWithTheValue: true });
  });
});
