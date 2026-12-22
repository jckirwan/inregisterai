/** Rows kept while a newer answer loads never outlive the visitor they belong to (records 0088, 0060, 0075). */
import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: { report: Record<string, Record<string, unknown>>; primed: unknown; cached: Record<string, unknown> };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'kept-visitor-rows.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.report === undefined) throw new Error(run.stderr.toString());
}, 90_000);

const mine = 'ana 1 | public 1 | near anywhere';
const gone = '- | public 1 | -';
const expected: Readonly<Record<string, { before: string; waiting: string; after: string }>> = {
  'signed out while page 2 is pending': { before: mine, waiting: mine, after: gone },
  'signed out after page 2 failed': { before: mine, waiting: mine, after: gone },
  'signed out while the input has no value': { before: mine, waiting: mine, after: gone },
  'another visitor while page 2 is pending': { before: mine, waiting: mine, after: gone },
  // The name now asks a public call: the visitor's answer to the old one is not carried to it.
  'moved to a public call, then signed out': { before: mine, waiting: '- | public 1 | near anywhere', after: '- | public 1 | -' },
  'moved to a public call, then another visitor': { before: mine, waiting: '- | public 1 | near anywhere', after: '- | public 1 | -' },
  // A public call asked with a visitor's value answers about them.
  'asked with a visitor\'s value, then signed out': { before: 'ana 1 | public 1 | near ana', waiting: 'ana 1 | public 1 | near ana', after: gone },
  'asked with a visitor\'s value, then another visitor': { before: 'ana 1 | public 1 | near ana', waiting: 'ana 1 | public 1 | near ana', after: gone },
  'asked with a copy of a visitor\'s value, then signed out': { before: 'ana 1 | public 1 | near ana', waiting: 'ana 1 | public 1 | near ana', after: gone },
  'asked with a copy of a visitor\'s value, then another visitor': { before: 'ana 1 | public 1 | near ana', waiting: 'ana 1 | public 1 | near ana', after: gone },
};

describe.each(['element', 'vue', 'react'])('%s', kind => {
  test.each(Object.keys(expected))('%s: what was theirs goes at once, and public rows stay', how => {
    expect(seen.report[kind]?.[how]).toEqual(expected[how]);
  });
});

test('a visitor\'s answer from a server is not kept: nothing says who it was drawn for', () => {
  expect(seen.primed).toEqual({ mine: false, public: true });
});

test('the cache keeps no answer that was asked with a visitor\'s value', () => {
  expect(Object.values(seen.cached)).toEqual(Object.values(seen.cached).map(() => null));
  expect(Object.keys(seen.cached)).toHaveLength(6);
});
