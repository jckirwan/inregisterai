import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { writeFixes } from '../src/fix.ts';
import { readMatches } from '../src/libraries.ts';
import { planSwaps } from '../src/swap.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const f of made) rmSync(f, { recursive: true, force: true });
});
const matches = readMatches(join(ROOT, 'recipes'));
const run = (source: string): string => {
  const project = mkdtempSync(join(tmpdir(), 'migrate-swap-hostile-'));
  made.push(project);
  mkdirSync(join(project, 'src'));
  writeFileSync(join(project, 'src/App.tsx'), source);
  writeFixes(project, planSwaps(project, matches));
  return readFileSync(join(project, 'src/App.tsx'), 'utf8');
};

// rule.attributes[name], map.values[value] and map.looks[value] are plain objects, so a prop or value named after
// Object.prototype (constructor, toString, valueOf, hasOwnProperty) is found on the prototype, not refused.
describe('swap with prototype names in the source', () => {
  test.each([
    ['<Button variant="constructor">Go</Button>'],
    ['<Button variant="toString">Go</Button>'],
    ['<Button constructor="name">Go</Button>'],
  ])('%s is left alone', element => {
    const source = ["import { Button } from '@/components/ui/button';", `export const A = () => ${element};`, ''].join('\n');
    expect(run(source)).toBe(source);
  });
});

describe('a recipe rule with a prototype name', () => {
  test('__proto__ as a value is refused when the rule is read', async () => {
    const { readSwapRule } = await import('../src/libraries.ts');
    const rule = JSON.parse('{"tag":"ir-button","attributes":{"variant":{"to":"variant","values":{"__proto__":"x"}}}}');
    expect(readSwapRule(rule)).toBeUndefined();
  });
});

describe('a variant named after Object.prototype', () => {
  test('is not found in the recipe card, so a rule that names it is dropped', async () => {
    const { readSwapRule } = await import('../src/libraries.ts');
    const rule = { tag: 'ir-button', attributes: { variant: { to: 'variant', variant: true, values: { a: 'constructor' } } } };
    expect(readSwapRule(rule, {})).toBeUndefined();
  });
});

describe('a layout with a prototype name as its direction', () => {
  test('direction="constructor" is left alone', () => {
    const source = ["import { Stack } from '@mui/material';", 'export const A = () => <Stack direction="constructor"><i /></Stack>;', ''].join('\n');
    expect(run(source)).toBe(source);
  });
});
