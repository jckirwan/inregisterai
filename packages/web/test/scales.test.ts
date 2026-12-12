import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, string[]>;
let seen: Seen = {};

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'scales.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

const has = (name: string, ...classes: string[]): void => {
  for (const one of classes) expect(seen[name]).toContain(one);
};
const lacks = (name: string, pattern: RegExp): void => {
  expect((seen[name] ?? []).filter(one => pattern.test(one))).toEqual([]);
};

describe('blocks take a step, and write a class for it', () => {
  test('a stack takes a gap and padding steps', () => {
    has('stack', 'ir-gap-6', 'ir-padding-4', 'ir-paddinginline-2');
    lacks('stack', /^ir-paddingblock/);
  });

  test('a stack with nothing set has the middle gap and no padding', () => {
    has('stackDefault', 'ir-gap-3');
    lacks('stackDefault', /^ir-padding/);
  });

  test('an old name still draws as its step', () => {
    has('stackOld', 'ir-gap-5');
  });

  test('a typed-in value draws nothing at all', () => {
    has('stackTyped', 'ir-gap-3');
    lacks('stackTyped', /padding|20px|var/);
  });

  test('a row takes its own gap, and keeps its own when none is given', () => {
    has('row', 'ir-gap-5', 'ir-paddingblock-1');
    lacks('row', /^gap-/);
    expect(seen['rowDefault']?.some(one => one.startsWith('gap-'))).toBe(true);
  });

  test('columns take a gap, and step 0 means none', () => {
    has('columns', 'ir-gap-0');
    lacks('columns', /^gap-ir/);
    has('columnsDefault', 'gap-ir-4');
  });

  test('a card takes a gap and padding', () => {
    has('card', 'ir-gap-1', 'ir-padding-6');
    has('cardDefault', 'gap-ir-3');
  });

  test('a container takes inline padding', () => {
    has('container', 'ir-paddinginline-3');
  });

  test('a spacer fills, takes a step, or reads an old name', () => {
    has('spacerFill', 'grow');
    has('spacerStep', 'ir-box-7');
    has('spacerOld', 'ir-box-2');
  });

  test('a field group puts its steps on the drawn set', () => {
    has('fieldGroup', 'ir-gap-2', 'ir-padding-5');
    lacks('fieldGroup', /^p-ir/);
    has('fieldGroupDefault', 'gap-ir-3', 'p-ir-4');
  });
});
