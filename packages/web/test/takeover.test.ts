import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Watched {
  sameNodes: boolean;
  elements: number;
  added: number;
  removed: number;
  attributes: string[];
}
let report: Record<string, Watched> & { errors: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'takeover.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  report = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof report;
  if (report.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

/** The page kept every element it had, and nothing in it changed at all. */
const untouched = (seen: Watched | undefined): void => {
  expect(seen?.elements ?? 0).toBeGreaterThan(100);
  expect(seen).toMatchObject({ sameNodes: true, added: 0, removed: 0, attributes: [] });
};

describe('the runtime adopts the page it drew first, and never draws it again (0053)', () => {
  test('nothing is said on the console', () => {
    expect(report.errors).toEqual([]);
  });

  test('a host that hands over the same page again changes nothing', () => {
    untouched(report['drawnAgain']);
  });

  test('a registry message equal to the definition drawn changes nothing', () => {
    untouched(report['equalMessage']);
  });

  test("a hosted registry's copy, with absolute font and picture addresses, keeps every element (the live site's double draw on load)", () => {
    untouched(report['hostedMessage']);
  });

  test('ir-page given an equal definition, then the hosted copy, keeps every element and changes nothing', () => {
    untouched(report['irPageEqual']);
    untouched(report['irPageHosted']);
  });
});
