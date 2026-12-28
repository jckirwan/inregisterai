import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';

describe('drawing a page on a server', () => {
  // The server's document is set up in a process of its own, so the other tests keep their light stand-ins.
  test('gives the words, the container, and CSS for columns only the browser could measure', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'server.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
    expect(run.exitCode).toBe(0);
    expect(seen).toEqual({ secretsLeft: [], secretFields: 11, fieldsWithValue: ['plain'], plainInputKept: true, insideLabelRaised: true, columnsLeftToCss: true, columnsQuiet: true, addressDrawn: true, iconDrawn: true, hasTitle: true, words: true, container: true, baseRule: true, twoColumns: true, threeColumns: true, inTurn: true, noPlacement: true, partInLightDom: true, partAsDeclarativeShadow: true });
  });
  // The browser adopts a server's elements as they are and watches none of them, so one left waiting would never be seen.
  test('leaves nothing waiting to come into view, even where the process can tell what is in view', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'server-wait.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    expect(run.stderr.toString()).toBe('');
    expect(JSON.parse(lines[lines.length - 1] ?? '{}')).toEqual({ entering: true, waiting: 0 });
  });
});
