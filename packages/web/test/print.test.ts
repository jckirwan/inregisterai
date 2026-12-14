import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';

describe('print marks (0032)', () => {
  // The server's document is set up in a process of its own, so the other tests keep their light stand-ins.
  test('a use writes its print value on what it draws, and a composition hidden in print is marked hide', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'print.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as { marks: string[]; phoneDrawn: boolean; plainDividerUnmarked: boolean };
    expect(run.exitCode).toBe(0);
    // The page's own order: the hidden words, the print-only phone number, the drawer shown on paper (its overlay, as the drawer is a composition), then the two notes.
    expect(seen.marks).toEqual(['ir-text:hide', 'ir-text:only', 'ir-overlay:show', 'ir-divider:hide', 'ir-divider:show']);
    // A print-only part is in the page, so it is on paper; the print rules keep it off the screen.
    expect(seen.phoneDrawn).toBe(true);
    expect(seen.plainDividerUnmarked).toBe(true);
  });
});
