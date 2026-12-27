import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

/** `register` and the canned answers in `contract/mock/` (IR686). */

setDefaultTimeout(60_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
let tmp = '';
let registry: Registry;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-canned-'));
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  // The backend has the path the made call goes to.
  const backend = join(tmp, 'definition', 'contract', 'backend.json');
  const held = JSON.parse(readFileSync(backend, 'utf8')) as { paths: Record<string, unknown> };
  const returns = { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } }, required: ['id', 'name'] };
  writeFileSync(backend, JSON.stringify({ ...held, paths: { ...held.paths, '/v2/made': { get: { returns } } } }));
  registry = new Registry(join(tmp, 'definition'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const file = (name: string): string => join(tmp, 'definition', 'contract', 'mock', `${name}.json`);
const read = (name: string): unknown => JSON.parse(readFileSync(file(name), 'utf8'));
const call = (returns: unknown) => ({ purpose: 'Made for a test.', backend: { method: 'GET', path: '/v2/made' }, returns });
const change = (given: unknown) => registry.register(given as Change);

describe('canned answers at the door', () => {
  test('a new call takes its answer in the same change', () => {
    expect(change({ calls: { 'made.get': call({ id: 'string' }) }, mocks: { 'made.get': { id: 'a' } } })).toMatchObject({ accepted: true });
    expect(read('made.get')).toEqual({ id: 'a' });
  });

  test('"returns" changes with the answer, and is refused without it, writing nothing', () => {
    const before = readFileSync(file('made.get'), 'utf8');
    const refused = change({ calls: { 'made.get': call({ id: 'string', name: 'string' }) } });
    expect(refused).toMatchObject({ accepted: false, written: [] });
    expect(refused.problems.map(problem => problem.code)).toEqual(['IR686']);
    expect(refused.problems[0]?.fix).toContain('"mocks"');
    expect(readFileSync(file('made.get'), 'utf8')).toBe(before);
    expect(change({ calls: { 'made.get': call({ id: 'string', name: 'string' }) }, mocks: { 'made.get': { id: 'a', name: 'b' } } })).toMatchObject({ accepted: true });
    expect(read('made.get')).toEqual({ id: 'a', name: 'b' });
  });

  test('an answer for no call, or a name no file may have, is refused', () => {
    for (const name of ['made.gone', '../escape', 'constructor']) {
      const answer = change({ mocks: { [name]: {} } });
      expect(answer).toMatchObject({ accepted: false, written: [] });
    }
    expect(change(JSON.parse('{ "mocks": { "__proto__": {} } }'))).toMatchObject({ accepted: false, written: [] });
    expect(existsSync(join(tmp, 'definition', 'contract', 'escape.json'))).toBe(false);
  });

  test('a call taken out takes its answer with it', () => {
    const answer = change({ calls: { 'made.get': null } });
    expect(answer).toMatchObject({ accepted: true });
    expect(existsSync(file('made.get'))).toBe(false);
  });

  test('null takes an answer out and keeps the call', () => {
    expect(change({ calls: { 'made.get': call({ id: 'string' }) }, mocks: { 'made.get': { id: 'a' } } })).toMatchObject({ accepted: true });
    expect(change({ mocks: { 'made.get': null } })).toMatchObject({ accepted: true });
    expect(existsSync(file('made.get'))).toBe(false);
    expect(registry.definition.contract.calls['made.get']).toBeDefined();
  });
});
