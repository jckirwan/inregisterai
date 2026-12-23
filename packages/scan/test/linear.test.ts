import { describe, expect, test } from 'bun:test';
import { apiToolsIn } from '../src/api-tools.ts';
import { redactAddress } from '../src/contract.ts';

const SIZE = 250_000;
const fill = (unit: string): string => unit.repeat(Math.ceil(SIZE / unit.length));
/** Generous: a linear read of these takes a few milliseconds, and a quadratic one many seconds. */
const LIMIT = 1500;
function took(run: () => unknown): number {
  const from = performance.now();
  run();
  return performance.now() - from;
}

describe('a large or odd file is read in time that grows with its size', () => {
  test.each<[string, string, string]>([
    ['export lines with no semicolon', 'a.ts', `// axios\n${fill('export const A = 1\n')}`],
    ['export lines with no from', 'a.ts', `// axios\n${fill('export class A {}\n')}`],
    ['script tags never closed', 'a.vue', `axios\n${fill('<script>')}`],
    ['script tags never ended', 'a.vue', `axios\n${fill('<script ')}`],
  ])('%s', (_name, file, source) => expect(took(() => apiToolsIn(file, source))).toBeLessThan(LIMIT));

  test.each<[string, string]>([
    ['query names', `/a?${fill('key')}`],
    ['question marks', `/a${fill('?key')}`],
    ['blanks never closed', `/a/${fill('${')}`],
    ['braces never closed', `/${fill('{')}a1`],
    ['slashes', fill('//a')],
  ])('an address of %s', (_name, address) => expect(took(() => redactAddress(address))).toBeLessThan(LIMIT));
});
