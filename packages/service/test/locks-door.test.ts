/**
 * The owner's locks through the door (#187, 0053 answer 6). `locks.json` is registered like any other file: held to the
 * check (IR307), written only by the maintainer, who is the application owner of this registry (IR905), and refused when
 * a lock would break a use that already sets the setting (IR308).
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

// Each write runs the whole check.
setDefaultTimeout(60_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let tmp = '';
let root = '';
let registry: Registry;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-locks-'));
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  root = join(tmp, 'definition');
  registry = new Registry(root);
});

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function snapshot(folder: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files[join(entry.parentPath, entry.name)] = readFileSync(join(entry.parentPath, entry.name), 'utf8');
  }
  return files;
}

/** A change that is refused writes nothing and leaves the version where it was. */
function refused(change: Change, options: { maintainer?: boolean; who?: string } = {}): readonly { code: string; message: string; where: string; fix?: string }[] {
  const files = snapshot(tmp);
  const version = registry.version;
  const answer = registry.register(change, options);
  expect(answer.accepted).toBe(false);
  expect(answer.written).toEqual([]);
  expect(registry.version).toBe(version);
  expect(snapshot(tmp)).toEqual(files);
  return answer.problems;
}

const lock = { 'select-field': { 'choice.tap': 'Our forms keep one control height, so rows line up.' } };

/** A composition that sets the select's tap step through its handle. */
const sizeRow = {
  name: 'size-row',
  level: 'block',
  kind: 'composition',
  purpose: 'A size select on a row of its own.',
  text: { label: { shape: 'plain', required: true, purpose: 'The name of the field.' } },
  composition: [{ stack: [{ 'select-field': { name: 'size', label: '@text.label', 'choice.tap': 'roomy', children: [{ option: { value: 'm', label: '@text.label' } }] } }] }],
};

describe('locks.json through the door', () => {
  test('the maintainer locks a setting: locks.json is written, the version goes up, and the lock holds', () => {
    const version = registry.version;
    const answer = registry.register({ locks: lock }, { maintainer: true, who: 'owner' });
    expect(answer.problems).toEqual([]);
    expect(answer.accepted).toBe(true);
    expect(answer.written).toEqual(['locks.json']);
    expect(registry.version).toBe(version + 1);
    expect(JSON.parse(readFileSync(join(root, 'locks.json'), 'utf8'))).toEqual(lock);
    expect(registry.definition.locks).toEqual(lock);
    // A page that then sets the locked setting is refused, with the owner's reason.
    const problems = refused({ cards: [sizeRow as never] });
    expect(problems.map(problem => problem.code)).toContain('IR308');
    expect(problems.map(problem => problem.message).join('\n')).toContain('Our forms keep one control height');
  });

  test('a writer who is not the maintainer, and the write key, are refused with IR905', () => {
    for (const options of [{ who: 'write-key' }, { who: 'someone', maintainer: false }, {}]) {
      const problems = refused({ locks: lock }, options);
      expect(problems.map(problem => problem.code)).toEqual(['IR905']);
      expect(problems[0]?.message).toBe('Only the maintainer may change locks.json, the locks the owner of this registry puts on compositions.');
      expect(problems[0]?.where).toBe('locks.json');
    }
    expect(existsSync(join(root, 'locks.json'))).toBe(false);
  });

  test('a lock that names nothing real is refused with IR307', () => {
    const problems = refused({ locks: { 'select-field': { 'choice.colour': 'Our forms keep one look.' } } }, { maintainer: true });
    expect(problems.map(problem => problem.code)).toEqual(['IR307']);
    expect(refused({ locks: { 'no-such-thing': { 'a.b': 'Why.' } } }, { maintainer: true }).map(problem => problem.code)).toEqual(['IR307']);
    expect(refused({ locks: { 'select-field': { 'choice.tap': '' } } }, { maintainer: true }).map(problem => problem.code)).toEqual(['IR307']);
    expect(refused({ locks: { 'select-field': 'tap' } as never }, { maintainer: true }).map(problem => problem.code)).toEqual(['IR307']);
  });

  test('a lock that would break a use that already sets it is refused, naming the use and what to do', () => {
    expect(registry.register({ cards: [sizeRow as never] }).accepted).toBe(true);
    const problems = refused({ locks: lock }, { maintainer: true });
    expect(problems.every(problem => problem.code === 'IR308')).toBe(true);
    const first = problems[0];
    expect(first?.where).toBe('locks.json: select-field.choice.tap');
    expect(first?.message).toBe('Locking "choice.tap" on "select-field" would break "size-row", which sets it.');
    expect(first?.fix).toBe('Take "choice.tap" off those uses first, then lock it. Or leave it open.');
    // The check's own problem says where the use is.
    expect(problems.some(problem => problem.where.startsWith('compositions/size-row.json'))).toBe(true);
    // Taking the setting off the use in the same change lets the lock in.
    const fixed = { ...sizeRow, composition: [{ stack: [{ 'select-field': { name: 'size', label: '@text.label', children: [{ option: { value: 'm', label: '@text.label' } }] } }] }] };
    const answer = registry.register({ cards: [fixed as never], locks: lock }, { maintainer: true });
    expect(answer.problems).toEqual([]);
    expect(answer.accepted).toBe(true);
  });

  test('null lifts a composition\'s locks, and the file goes when nothing is locked', () => {
    expect(registry.register({ locks: lock }, { maintainer: true }).accepted).toBe(true);
    // Lifting needs the maintainer too: a lock any writer could lift would hold no one.
    expect(refused({ locks: { 'select-field': null } }).map(problem => problem.code)).toEqual(['IR905']);
    const answer = registry.register({ locks: { 'select-field': null } }, { maintainer: true });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toEqual(['locks.json']);
    expect(existsSync(join(root, 'locks.json'))).toBe(false);
    expect(registry.definition.locks).toBeUndefined();
    expect(registry.register({ cards: [sizeRow as never] }).accepted).toBe(true);
  });

  test('a dry run says what would happen and writes nothing', () => {
    const version = registry.version;
    const answer = registry.register({ locks: lock }, { maintainer: true, dryRun: true });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toEqual([]);
    expect(registry.version).toBe(version);
    expect(existsSync(join(root, 'locks.json'))).toBe(false);
  });
});
