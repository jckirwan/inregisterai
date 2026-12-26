/** A call's path starts with one "/" and stays on the address it is added to (IR685). */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const BAD = ['plans', '@other.test', '.other.test/x', ':8080/x', '//other.test/x', '/\\other.test', '\\\\other.test', '/\t/other.test', '/a\n', '/a b', '/a#x', '/../x', '/a/%2e%2e/x', '/a/.', 'https://other.test/x'];
const GOOD = ['/x', '/a/{id}', '/a.b/c?d=1'];

const withPath = (path: string, api: boolean) =>
  checkWith(d => {
    d.contract.apis = { cms: { purpose: 'Content.', base: { $setting: 'cms.url' } } };
    d.contract.calls['cms.one'] = { purpose: 'One.', backend: { method: 'GET', path, ...(api ? { api: 'cms' } : {}) }, takes: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }, returns: {} };
  });

describe("a call's path", () => {
  for (const api of [true, false]) {
    test(`is refused when it does not stay on its address (${api ? 'another API' : "the app's own backend"})`, () => {
      for (const path of BAD) expect([path, codes(withPath(path, api)).includes('IR685')]).toEqual([path, true]);
    });
    test(`may be a plain path (${api ? 'another API' : "the app's own backend"})`, () => {
      for (const path of GOOD) expect([path, codes(withPath(path, api)).includes('IR685')]).toEqual([path, false]);
    });
  }
});
