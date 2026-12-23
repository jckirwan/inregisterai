import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

/**
 * The door refuses what is new. A definition with more to follow than the check can (IR672) is not read to the end, so while
 * it stays so nothing else gets in: a later leak would be missed, and IR672 itself is not new.
 */

setDefaultTimeout(60_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
let tmp = '';
let registry: Registry;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-follow-'));
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  const { entries } = JSON.parse(readFileSync(join(ROOT, 'examples', 'mistakes', 'too-much-to-follow.json'), 'utf8')) as { entries: { name: string; level: string }[] };
  for (const card of entries) {
    const folder = join(tmp, 'definition', card.level === 'page' ? 'pages' : 'compositions');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${card.name}.json`), JSON.stringify(card));
  }
  registry = new Registry(join(tmp, 'definition'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const codes = (change: Change): { accepted: boolean; codes: string[] } => {
  const answer = registry.register(change, { dryRun: true });
  return { accepted: answer.accepted, codes: [...new Set(answer.problems.filter(problem => problem.severity === 'error').map(problem => problem.code))] };
};
const page = (name: string, composition: unknown[]): Change => ({ cards: [{ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Made for a test.', composition }] }) as unknown as Change;

/** A password, typed into a field on a new page, put in the address. Only walking the page finds it. */
const leak = {
  owners: { leak: { purpose: 'Made for a test.', slices: { leak: { purpose: 'Kept.', shape: { x: 'string' }, initial: { x: '' }, address: { x: 'x' } } }, actions: { 'leak.set': { purpose: 'Keeps.', takes: { x: 'string' }, sets: { 'leak.x': '@args.x' } } } } },
  cards: [{ name: 'leak-page', level: 'page', kind: 'composition', route: '/leak-page', purpose: 'Made for a test.', address: ['leak'], composition: [{ 'text-field': { name: 'x', kind: 'password', label: '#nav.pricing', 'on change': { action: 'leak.set', args: { x: { $bind: 'event.value' } } } } }] }],
} as unknown as Change;

describe('a definition with more to follow than the check can', () => {
  test('starts over the limit', () => {
    expect(registry.problems.map(problem => problem.code)).toContain('IR672');
  });

  test('takes no change that leaves it so, a leaking one among them', () => {
    for (const change of [leak, { words: { en: { 'nav.pricing': 'Prices' } } }]) {
      const answer = codes(change);
      expect(answer.accepted).toBe(false);
      expect(answer.codes).toContain('IR672');
    }
  });

  test('takes a change that brings it back under, and then reads every change again', () => {
    expect(registry.register(page('echo-page', [{ use: 'divider' }]))).toMatchObject({ accepted: true });
    expect(codes(leak)).toEqual({ accepted: false, codes: ['IR661'] });
  });
});
