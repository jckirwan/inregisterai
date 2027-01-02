import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readMatches } from '../src/recipe-matches.ts';
import { planSwaps } from '../src/swap.ts';

test('a file with very many uses of one component is planned quickly', () => {
  const site = mkdtempSync(join(tmpdir(), 'ir-large-'));
  mkdirSync(join(site, 'src'));
  writeFileSync(join(site, 'package.json'), '{"dependencies":{"react":"19.0.0"}}');
  writeFileSync(join(site, 'src', 'a.tsx'), `import { Card } from '@/components/ui/card';\nexport const A = () => (\n<div>\n${'<Card><div/></Card>\n'.repeat(16_000)}</div>\n);\n`);
  const matches = readMatches(join(import.meta.dir, '..', '..', '..', 'recipes'));
  const start = performance.now();
  const plan = planSwaps(site, matches);
  // Over 10 seconds when each use was looked for among all the others.
  expect(performance.now() - start).toBeLessThan(5000);
  expect(plan.changes[0]?.edits.length).toBe(16_001);
  expect(plan.leftUses).toEqual([]);
  rmSync(site, { recursive: true, force: true });
}, 60_000);
