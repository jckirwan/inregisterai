import { describe, expect, test } from 'bun:test';
import { readAddress, redact } from '../src/address.ts';
import { readApi } from '../src/api.ts';
import { readHandCall } from '../src/contract.ts';

const SIZE = 250_000;
const fill = (unit: string): string => unit.repeat(Math.ceil(SIZE / unit.length));
/** Generous: a linear read of these takes well under a second, and a quadratic one many seconds. */
const LIMIT = 2000;
function took(run: () => unknown): number {
  const from = performance.now();
  run();
  return performance.now() - from;
}
const RTK = "import { createApi } from '@reduxjs/toolkit/query';\n// endpoints\nconst endpoints = 1;\n";
const AXIOS = "import axios from 'axios';\nconst api = axios.create({});\n";

describe('a large or odd source file is read in time that grows with its size', () => {
  test.each<[string, string, string]>([
    ['export lines with no semicolon', 'a.ts', fill('export const A = 1\n')],
    ['export lines with no from', 'a.ts', fill('export class A {}\n')],
    ['import lines', 'a.ts', fill("import a from 'a'\n")],
    ['export braces never closed', 'a.ts', AXIOS + fill('export { ')],
    ['script tags never closed', 'a.vue', fill('<script>')],
    ['script tags never ended', 'a.vue', fill('<script ')],
    ['typed consts on one line', 'a.ts', fill('const a: ')],
    ['many instances', 'a.ts', Array.from({ length: 6000 }, (_, i) => `const a${i} = axios.create({});`).join('\n')],
    ['many calls', 'a.ts', AXIOS + fill("api.get('/a')\n")],
    ['calls never closed', 'a.ts', AXIOS + fill('api.get(`')],
    ['type arguments never closed', 'a.ts', AXIOS + fill('api<> a<')],
    ['dollar names', 'a.ts', RTK + fill('a$')],
    ['query arrows never closed', 'a.ts', `${RTK}x: b.query(${fill('query:(')}`],
    ['addresses never closed', 'a.ts', `${RTK}x: b.query(${fill('url:"\\" ')}`],
    ['gql and spaces', 'a.ts', `gql${' '.repeat(SIZE)}x`],
    ['query and spaces', 'a.graphql', `query${' '.repeat(SIZE)}!`],
    ['escaped quotes', 'a.graphql', fill('\\"')],
    ['blanks never closed', 'a.graphql', fill('${')],
    ['block strings', 'a.graphql', fill('""" a ')],
    ['many operations', 'a.graphql', fill('query A { a }\n')],
    ['SWR type arguments', 'a.ts', fill('useSWR<')],
  ])('%s', (_name, file, text) => expect(took(() => readApi([{ file, text }]))).toBeLessThan(LIMIT));

  test.each<[string, string]>([
    ['query names', `GET /a?${fill('key')}`],
    ['question marks', `GET /a${fill('?key')}`],
    ['dots', `GET /a${fill('.')}a`],
    ['blanks never closed', `GET /a/${fill('${')}`],
    ['braces never closed', `GET /${fill('{')}a1`],
    ['slashes', `GET ${fill('//a')}`],
  ])('a sentence with %s', (_name, text) => expect(took(() => redact(text))).toBeLessThan(LIMIT));

  test('an address and a call of any length', () => {
    expect(took(() => readAddress(`/a/${fill('${')}`, true))).toBeLessThan(LIMIT);
    expect(took(() => readAddress(`/${fill('a.')}\${`, true))).toBeLessThan(LIMIT);
    const finding = { kind: 'hand-written-call', file: 'a.ts', line: 1, what: 'A backend call written by hand with fetch.', instead: 'x' } as never;
    expect(took(() => readHandCall(finding, () => [`fetch(${' '.repeat(SIZE)}x`]))).toBeLessThan(LIMIT);
    expect(took(() => readHandCall(finding, () => [fill('fetch("\\" ')]))).toBeLessThan(LIMIT);
  });
});

describe('a query keeps its names and none of its values', () => {
  const sentence = (address: string): string => `A backend call written by hand with fetch: GET ${address}.`;
  test('every value goes, whatever its name', () => {
    expect(redact(sentence('/a?access=example-secret&credential=example-secret&page=2'))).toBe(sentence('/a?access=...&credential=...&page=...'));
    expect(redact(redact(sentence('/a?page=2')))).toBe(sentence('/a?page=...'));
  });
  test('the call is still read from the sentence', () => {
    const call = { kind: 'hand-written-call', file: 'a.ts', line: 1, what: sentence('/a?page=...'), instead: 'x' } as never;
    expect(readHandCall(call)).toEqual({ method: 'GET', path: '/a' });
  });
});
