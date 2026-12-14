import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import type { DrawReport } from './draw-expected.ts';
import { DRAW_EXPECTED, judgeDraw } from './draw-expected.ts';

let report: DrawReport;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'adopt.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  report = JSON.parse(lines[lines.length - 1] ?? '{}') as DrawReport;
  if (report.errors === undefined) throw new Error(run.stderr.toString());
}, 120_000);

describe('a page is drawn once, and HTML a server drew is adopted (issue 184)', () => {
  test('nothing is said on the console', () => {
    expect(report.errors).toEqual([]);
  });

  test('every page of the sample is drawn', () => {
    expect(Object.keys(report.firstDraw).length).toBeGreaterThan(5);
    expect(Object.keys(report.takeover).sort()).toEqual(Object.keys(report.firstDraw).sort());
  });

  for (const [kind, says] of Object.entries(DRAW_EXPECTED)) {
    test(says, () => {
      expect(judgeDraw(report, kind as keyof typeof DRAW_EXPECTED)).toEqual([]);
    });
  }
});
