/** Rows kept while a newer answer loads never outlive the visitor they belong to (records 0088, 0060, 0075). */
import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: { report: Record<string, Record<string, unknown>>; primed: unknown };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'kept-visitor-rows.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.report === undefined) throw new Error(run.stderr.toString());
}, 60_000);

const gone = { before: 'ana 1 | public 1', waiting: 'ana 1 | public 1', after: '- | public 1' };

describe.each(['element', 'vue', 'react'])('%s', kind => {
  test.each(['signed out while page 2 is pending', 'signed out after page 2 failed', 'signed out while the input has no value', 'another visitor while page 2 is pending'])('%s: their rows go at once, and the public rows stay', how => {
    expect(seen.report[kind]?.[how]).toEqual(gone);
  });
});

test('a visitor\'s answer from a server is not kept: nothing says who it was drawn for', () => {
  expect(seen.primed).toEqual({ mine: false, public: true });
});
