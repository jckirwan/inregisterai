/** Suggesting the closest name is limited for a whole check, however many unknown names a definition holds. */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Constraint } from '@inregister/definition';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

describe('the closest names', () => {
  test.each([
    ['many short names', (at: number) => `rule-${at}`, 4000],
    ['many long names', (at: number) => `rule-${'abcdefgh'.repeat(20)}-${at}`, 1500],
  ])('%s: many unknown constraints are answered in time', (_what, name, count) => {
    const from = performance.now();
    const problems = checkWith(d => {
      const owner = d.owners['signup']!;
      const declared = Object.fromEntries(Array.from({ length: count }, (_, at) => [name(at), { rule: 'required' } as Constraint]));
      owner.constraints = declared;
      d.contract.constraints = declared;
      const action = owner.actions['signup.start']!;
      action.must = { email: Array.from({ length: count }, (_, at) => `${name(at)}x`) };
      d.contract.actions['signup.start'] = action;
    });
    expect(performance.now() - from).toBeLessThan(15_000);
    expect(codes(problems)).toContain('IR677');
  });

  test('every rule asks through closestIn, which holds the limit', () => {
    const src = join(import.meta.dir, '..', 'src');
    const direct = readdirSync(src).filter(file => file.endsWith('.ts') && file !== 'lookup.ts' && /\bclosestNames\b[^\n]*from '\.\/suggest\.ts'|from '\.\/suggest\.ts'[^\n]*closestNames/.test(readFileSync(join(src, file), 'utf8')));
    expect(direct).toEqual([]);
  });
});
