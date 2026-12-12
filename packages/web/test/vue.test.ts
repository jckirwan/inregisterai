import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import type { Report } from '../../../apps/react-demo/test/scenario.ts';
import { VUE_EXPECTED } from '../../../tools/frameworks/vue-scenario.ts';

let report: Report;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'vue.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error:');
  report = JSON.parse(lines[lines.length - 1] ?? '{}') as Report;
}, 60_000);

describe('the sortable list whose children Vue owns (a fake DOM; the real browser runs the same scenario with `bun run frameworks`)', () => {
  test('Vue and the block throw and warn nothing while items are added, removed, reordered and moved', () => {
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
  });

  for (const [name, expected] of Object.entries(VUE_EXPECTED)) {
    test(name, () => {
      expect(report.checks[name]).toEqual(expected);
    });
  }
});
