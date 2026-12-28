/** The names a release is built with, so that a bundler which numbers names cannot make two of them meet (issue 436). */
import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clashingTopLevelNames, keepTopLevelNamesApart } from '../src/top-level-names.ts';

const folder = mkdtempSync(join(tmpdir(), 'inregister-names-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** Runs an ES module and gives what it exports. */
function load(name: string, code: string): Promise<Record<string, unknown>> {
  writeFileSync(join(folder, name), code);
  return import(join(folder, name)) as Promise<Record<string, unknown>>;
}

describe('top-level names kept apart from locals', () => {
  test('a helper that is a local with a number is renamed, and the local is not', () => {
    const code = 'function go(p){for(let I of p)I7(I)}function I7(a){a()}export{go};';
    expect(clashingTopLevelNames(code)).toEqual(['I7']);
    expect(keepTopLevelNamesApart(code)).toBe('function go(p){for(let I of p)I7$(I)}function I7$(a){a()}export{go};');
  });

  test('the other way round too: a site that uses the name makes the helper the numbered one', () => {
    expect(keepTopLevelNamesApart('function go(I2){I(I2)}function I(a){a()}export{go};')).toBe('function go(I2){I$(I2)}function I$(a){a()}export{go};');
  });

  test('a file with nothing to clash is left as it is', () => {
    for (const code of ['function go(I){I()}function J(){}export{go,J};', 'function go(){let I=1;return I}function I(){}export{go,I};', 'var a1=1,a2=2;export{a1,a2};']) expect(keepTopLevelNamesApart(code)).toBe(code);
  });

  test('an unused name is found when the first choice is taken', () => {
    const code = 'var I7$=1;function go(I){I7(I)}function I7(){}export{go,I7$};';
    const out = keepTopLevelNamesApart(code);
    expect(out).toContain('function I7$$(){}');
    expect(clashingTopLevelNames(out)).toEqual([]);
  });

  test('properties, strings, shadowing locals and exported names keep their spelling, and the code means the same', async () => {
    const code = [
      'var I7=1,{I8,x:I9}={I8:2,x:3},I6;({I6}={I6:4});',
      'function shadow(I7){return{I7}}',
      'class I5{I7=5;static I8(){return I7}get(){return this.I7}}',
      'function all(I){let o={I7,I8:I8,"I9":I9};return[I,o.I7,o.I8,o.I9,I6,`I7${I7}`,new I5().get(),I5.I8(),shadow(9).I7,typeof I5]}',
      'export{all,I7,I8 as other};',
    ].join('');
    expect(clashingTopLevelNames(code).sort()).toEqual(['I5', 'I6', 'I7', 'I8', 'I9']);
    const out = keepTopLevelNamesApart(code);
    expect(clashingTopLevelNames(out)).toEqual([]);
    const [before, after] = [await load('before.mjs', code), await load('after.mjs', out)];
    expect(Object.keys(after)).toEqual(Object.keys(before));
    const values = (one: Record<string, unknown>): unknown => (one['all'] as (value: number) => unknown)(0);
    expect(values(before)).toEqual([0, 1, 2, 3, 4, 'I71', 5, 1, 9, 'function']);
    expect(values(after)).toEqual(values(before));
    expect(after['other']).toBe(2);
  });

  test('an import keeps the name it asks for', () => {
    expect(keepTopLevelNamesApart('import{I2,b as I3}from"./x.js";function go(I){return I2(I3,I)}export{go,I2};')).toBe('import{I2 as I2$,b as I3$}from"./x.js";function go(I){return I2$(I3$,I)}export{go,I2$ as I2};');
  });

  test('a name exported where it is declared is refused, since renaming it would rename the export', () => {
    expect(() => keepTopLevelNamesApart('export function I7(I){return I}')).toThrow('Export it in a list');
  });
});
