import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COUNTS, judge } from './report.ts';
import type { Budget } from './report.ts';

const budget: Budget = { styleRecalcs: [5, 'quiet'], layouts: [2, 'quiet'], scriptMs: [20, 'quiet'] };

describe('judging an idle page', () => {
  test('a quiet page holds, up to the limit itself', () => {
    expect(judge({ styleRecalcs: 5, layouts: 0, scriptMs: 1.5 }, budget)).toEqual([]);
  });

  test('each count over its limit fails, with the limit and its reason', () => {
    const broken = judge({ styleRecalcs: 180, layouts: 88, scriptMs: 40 }, budget);
    expect(broken).toHaveLength(3);
    expect(broken[0]).toBe('styleRecalcs 180 while idle is over its budget of 5 (quiet)');
  });
});

describe('the budgets file', () => {
  const file = JSON.parse(readFileSync(join(import.meta.dir, 'budgets.json'), 'utf8')) as { idle: Record<string, [unknown, unknown]> };

  test('an animation left busy says why, and names the issue that ends it', () => {
    const { leftBusy } = JSON.parse(readFileSync(join(import.meta.dir, 'budgets.json'), 'utf8')) as { leftBusy: Record<string, { why: string }> };
    for (const [route, one] of Object.entries(leftBusy)) expect(one.why, route).toMatch(/#\d+/);
  });

  test('every count has a limit and a one-line reason', () => {
    expect(Object.keys(file.idle).sort()).toEqual([...COUNTS].sort());
    for (const [name, [limit, why]] of Object.entries(file.idle)) {
      expect(typeof limit, name).toBe('number');
      expect(typeof why === 'string' && why.length > 0 && !why.includes('\n'), `${name} needs a reason`).toBe(true);
    }
  });
});
