import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { EXPECTED } from '../../../apps/react-demo/test/expected.ts';
import type { Report } from '../../../apps/react-demo/test/scenario.ts';

let report: Report;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'react.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error:');
  report = JSON.parse(lines[lines.length - 1] ?? '{}') as Report;
}, 60_000);

describe('blocks whose children React owns (a fake DOM; the real browser runs the same scenario with `bun run frameworks`)', () => {
  test('React and the blocks throw nothing while children are added, removed, reordered and re-rendered', () => {
    expect(report.errors).toEqual([]);
  });

  for (const [name, expected] of Object.entries(EXPECTED)) {
    test(name, () => {
      expect(report.checks[name]).toEqual(expected);
    });
  }

  test('a stable block says once, naming itself, that it cannot place a child added later', () => {
    expect(report.warnings).toHaveLength(1);
    expect(report.warnings[0]).toContain('<ir-region>');
  });
});
