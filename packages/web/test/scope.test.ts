import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..');
const definition = join(ROOT, 'generated', 'web', 'definition.json');

/** Runs the probe in a fresh process, so nothing another test installed is there to hide a leak. */
export function probe(runtime: string, module: string): Record<string, unknown> {
  const run = Bun.spawnSync([runtime, join(import.meta.dir, 'dom', 'scoped-probe.mjs'), module, definition], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  if (!run.success) throw new Error(`${run.stdout.toString()}${run.stderr.toString()}`);
  return JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
}

describe('the server renderer leaves globalThis alone (#255)', () => {
  // It starts a process, which can take over the usual five seconds on a busy machine.
  test('importing it, registering blocks and drawing leave the globals as they were; drawing is repeatable and nests', () => {
    const seen = probe('bun', join(import.meta.dir, 'dom', 'scoped-entry.ts'));
    expect(seen).toEqual({
      errors: [],
      drawnPages: true,
      afterTurns: true,
      thrown: { restored: true, nextDraws: true },
      hadWindow: 'undefined',
      afterImport: true,
      afterRegister: true,
      afterRender: true,
      windowAfter: 'undefined',
      drewFields: true,
      repeatable: true,
      otherDiffers: true,
      nested: { outerSame: true, innerSame: true, outerKeepsCount: true, restored: true },
    });
  }, 60_000);
});
