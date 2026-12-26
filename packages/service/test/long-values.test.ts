/**
 * A brand value has a most length, held before any pattern reads it, at the door and in a brand file (a restore lays
 * files down and reads them the same way). So one long value cannot hold the service up.
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MOST_BRAND_VALUE, loadDefinition, parseTokens, resolveToken, settingTakes } from '@inregister/definition';
import { unsafeBrandText } from '../../check/src/index.ts';
import { Registry } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
const LONG = 60_000;
const shapes: Record<string, string> = { letters: 'a'.repeat(LONG), digits: '1'.repeat(LONG), dashes: '-'.repeat(LONG), brackets: '('.repeat(LONG), quotes: '"'.repeat(LONG), spaces: `a${' '.repeat(LONG)}b` };

/** Far over what a linear read takes, and far under what a quadratic one does at this size. */
const QUICK_MS = 500;
/** A change through the door runs the whole check, so it is given longer. */
const DOOR_MS = 5_000;
const quick = <T>(run: () => T, most = QUICK_MS): T => {
  const from = performance.now();
  const out = run();
  expect(performance.now() - from).toBeLessThan(most);
  return out;
};

let root = '';
beforeEach(() => {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-long-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

describe('a long value', () => {
  test.each(Object.entries(shapes))('of %s is refused at once', (_shape, value) => {
    expect(quick(() => unsafeBrandText('--color-action', value))).toContain(`${MOST_BRAND_VALUE}`);
    expect(quick(() => settingTakes({ kind: 'time', least: '0ms', most: '1s' }, value, loadDefinition(root), {}))).toBe(false);
  });

  test('a long setting name is refused', () => {
    expect(quick(() => unsafeBrandText(`--${'-'.repeat(LONG)}`, 'red'))).toContain('name');
  });

  test.each([
    ['a long value', `--color-action: ${'a'.repeat(LONG)};`],
    ['many dashes', '-'.repeat(LONG)],
    ['comments never closed', '/*'.repeat(LONG / 2)],
    ['settings never ended', '--a:'.repeat(LONG / 4)],
    ['spaces and no end', `--a:${' '.repeat(LONG)}`],
  ])('a brand file of %s is read at once', (_what, css) => {
    const read = quick(() => parseTokens(css));
    for (const value of Object.values(read.tokens)) expect(value.length).toBeLessThanOrEqual(MOST_BRAND_VALUE);
  });

  test('a brand file says which setting is too long, and it is not read', () => {
    const file = join(root, 'brands', 'a.css');
    writeFileSync(file, `${readFileSync(file, 'utf8')}\n--extra-thing: ${'a'.repeat(LONG)};\n`);
    const definition = quick(() => loadDefinition(root));
    expect(definition.brands['a']?.['--extra-thing']).toBeUndefined();
    expect(definition.loadProblems.join('\n')).toContain('--extra-thing is longer than');
  });

  test('a value that goes through a long chain of settings is refused at once, on a brand and on its dark side', () => {
    const chain = (length: number) => Object.fromEntries(Array.from({ length }, (_, at) => [`--palette-c${at}`, at === 0 ? '#101010' : `var(--palette-c${at - 1})`]));
    const registry = new Registry(root);
    registry.problems;
    for (const length of [60, 2_000]) for (const change of [{ brands: { a: chain(length) } }, { dark: { a: { '--color-scheme': 'dark', ...chain(length) } } }]) {
      const answer = quick(() => registry.register(change), DOOR_MS);
      expect(answer.accepted).toBe(false);
      // Past a point there are too many problems to list, which is a refusal of its own.
      expect(answer.problems.some(one => one.code === 'IR514' || one.code === 'IR900')).toBe(true);
      expect(JSON.stringify(answer.problems)).not.toContain('in a circle');
    }
  });

  test('a value that is not text is refused with a fix', () => {
    const registry = new Registry(root);
    for (const value of [4, { a: 1 }, { toString: 1, valueOf: 1 }, ['x'], true]) {
      for (const change of [{ brands: { a: { '--color-action': value } } }, { dark: { a: { '--color-surface': value } } }]) {
        const answer = registry.register(change as never);
        expect(answer.accepted).toBe(false);
        expect(JSON.stringify(answer.problems)).toContain('is not text');
      }
    }
  });

  test('the door refuses it at once and writes nothing', () => {
    const registry = new Registry(root);
    registry.problems;
    const version = registry.version;
    for (const value of Object.values(shapes)) {
      const answer = quick(() => registry.register({ brands: { a: { '--color-action': value } } }), DOOR_MS);
      expect(answer.accepted).toBe(false);
      expect(answer.written).toEqual([]);
    }
    expect(registry.version).toBe(version);
  });

  test('settings that grow through var() stop at the same length, and the check says so', () => {
    const many = (name: string): string => `var(${name}) `.repeat(150).trim();
    const brand = { '--one': many('--two'), '--two': many('--three'), '--three': many('--four'), '--four': '1' };
    expect(quick(() => resolveToken('--one', brand, {}))).toBeUndefined();
    const registry = new Registry(root);
    registry.problems;
    const answer = quick(() => registry.register({ brands: { a: brand } }), DOOR_MS);
    expect(answer.accepted).toBe(false);
    expect(answer.problems.map(problem => problem.message).join('\n')).toContain('var()');
    expect(registry.definition.brands['a']?.['--one']).toBeUndefined();
  });
});

test.each([['a value', '4px'], ['nothing', ''], ['a setting that is not there', undefined]])('pointers with fallbacks that double at each step and end in %s are read quickly', (_, last) => {
  const definition = loadDefinition(root);
  const tokens: Record<string, string> = last === undefined ? {} : { '--d0': last };
  for (let step = 1; step <= 40; step += 1) tokens[`--d${step}`] = `var(--d${step - 1}, 1px) var(--d${step - 1}, 1px)`;
  expect(quick(() => settingTakes({ kind: 'length', least: '0px', most: '9px' }, 'var(--d40, 1px)', definition, tokens))).toBe(false);
});
