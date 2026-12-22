/**
 * A site's own helper at the door today (0069, 0084): no one can register one, the maintainer included, and nothing that
 * names code for one is written.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const card = { purpose: 'Twice a number.', value: 'number', returns: 'number', cases: [{ value: 2, gives: 4 }] };
let tmp = '';
let registry: Registry;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-helpers-'));
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  registry = new Registry(join(tmp, 'definition'));
});

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe("a site's own helper at the door", () => {
  for (const maintainer of [false, true]) {
    const who = maintainer ? 'the maintainer' : 'a writer';

    test(`a helper card is refused from ${who}, with or without code`, () => {
      const version = registry.version;
      for (const targets of [{}, { targets: { web: 'double.ts' } }]) {
        const answer = registry.register({ cards: [{ name: 'double', kind: 'helper', ...card, ...targets }] } as unknown as Change, { maintainer });
        expect(answer.accepted).toBe(false);
        expect(answer.problems.map(problem => problem.code)).toEqual(['IR900']);
        expect(answer.written).toEqual([]);
      }
      expect(registry.version).toBe(version);
    });

    test(`a "helpers" part from ${who} never reaches the definition`, () => {
      const answer = registry.register({ helpers: { double: { ...card, targets: { web: 'double.ts' } } } } as unknown as Change, { maintainer });
      expect(answer.written).toEqual([]);
      expect(Object.hasOwn(registry.definition.helpers, 'double')).toBe(false);
      expect(existsSync(join(tmp, 'definition', 'double.ts'))).toBe(false);
    });
  }
});
