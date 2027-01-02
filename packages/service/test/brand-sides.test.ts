/** A brand's dark side through the door (0130): checked as the files are, read back, followed live, and kept by a store. */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { kindsNamed, findKinds } from '../src/door-kinds.ts';
import { Registry } from '../src/registry.ts';
import { MemoryStore, restore } from '../src/store.ts';
import type { Change } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let tmp = '';
let root = '';
let registry: Registry;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-sides-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
  registry = new Registry(root);
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const send = (change: Change) => registry.register(change, { who: 'write-key' });
const errors = (change: Change): string[] => send(change).problems.filter(problem => problem.severity === 'error').map(problem => problem.code);

describe('a dark side through the door (0130)', () => {
  test('one is added, changed and taken away, and the stylesheet the site follows has it', () => {
    const added = send({ dark: { b: { '--color-scheme': 'dark' } } });
    expect(added.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(added.written).toEqual(['brands/b.dark.css']);
    expect(brandStylesheet(loadDefinition(root))).toContain(':host([data-brand="b"][data-color-scheme="dark"])');
    expect(send({ dark: { b: { '--color-scheme': null } } }).accepted).toBe(true);
    expect(existsSync(join(root, 'brands', 'b.dark.css'))).toBe(false);
    expect(brandStylesheet(registry.definition)).not.toContain('[data-brand="b"][data-color-scheme="dark"]');
  });

  test('a change to the sample\'s side keeps the rest of the file', () => {
    expect(send({ dark: { a: { '--color-text': '#F4F6FF', '--palette-moon': null } } }).accepted).toBe(false);
    expect(send({ dark: { a: { '--color-text': '#F4F6FF' } } }).accepted).toBe(true);
    const file = readFileSync(join(root, 'brands', 'a.dark.css'), 'utf8');
    expect(file).toContain('--color-text: #F4F6FF;');
    expect(file).toContain('--color-action: var(--palette-chalk);');
  });

  test('refused changes write nothing', () => {
    const before = readFileSync(join(root, 'brands', 'a.dark.css'), 'utf8');
    expect(errors({ dark: { midnight: { '--color-scheme': 'dark' } } })).toContain('IR538');
    expect(errors({ dark: { a: { '--heading-size': '2.5rem' } } })).toContain('IR540');
    expect(errors({ dark: { a: { '--color-surface': '#000;} body{color:red' } } }).length).toBeGreaterThan(0);
    expect(errors({ dark: { a: { '--color-nope': null } } }).length).toBe(1);
    expect(readFileSync(join(root, 'brands', 'a.dark.css'), 'utf8')).toBe(before);
    expect(existsSync(join(root, 'brands', 'midnight.dark.css'))).toBe(false);
    // A name that climbs out of the folder, with nothing to write, writes nothing.
    send({ dark: { '../../escaped': {} } });
    expect(existsSync(join(tmp, 'escaped.dark.css'))).toBe(false);
  });

  test('a print ink and unsafe text are refused at the door, and nothing is written', () => {
    const before = readFileSync(join(root, 'brands', 'a.dark.css'), 'utf8');
    const print = Object.keys(registry.definition.brands['a'] ?? {}).find(name => name.startsWith('--print-')) ?? '--print-ink';
    for (const [name, value] of [[print, 'url(x)'], [print, '#000000'], ['--palette-night', 'url(x)'], ['--palette-night', `rgb(0 0 0${' '.repeat(5000)})`]] as const) {
      expect(send({ dark: { a: { [name]: value } } }).accepted).toBe(false);
    }
    expect(readFileSync(join(root, 'brands', 'a.dark.css'), 'utf8')).toBe(before);
  });

  test('a store keeps a side, and one taken away, and puts both back (0126)', async () => {
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const stop = kept.follow(registry);
    expect(send({ dark: { b: { '--color-scheme': 'dark' } } }).accepted).toBe(true);
    const sample = Object.fromEntries(Object.keys(registry.definition.sides?.dark?.['a'] ?? {}).map(name => [name, null]));
    // Its more contrast side lies over it, so the two go together.
    const over = Object.fromEntries(Object.keys(registry.definition.sides?.['dark.more-contrast']?.['a'] ?? {}).map(name => [name, null]));
    expect(errors({ dark: { a: sample } })).toContain('IR546');
    expect(send({ dark: { a: sample }, 'dark.more-contrast': { a: over } }).accepted).toBe(true);
    await kept.settled();
    stop();
    rmSync(root, { recursive: true, force: true });
    cpSync(join(ROOT, 'definition'), root, { recursive: true });
    await restore(root, store);
    expect(Object.keys(loadDefinition(root).sides?.dark ?? {})).toEqual(['b']);
    expect(existsSync(join(root, 'brands', 'a.dark.css'))).toBe(false);
  });

  test('find and get show it', () => {
    const got = kindsNamed(registry.definition, 'a');
    expect(got.map(one => one.file)).toEqual(['brands/a.css', 'brands/a.dark.css', 'brands/a.more-contrast.css', 'brands/a.dark.more-contrast.css']);
    expect(got[2]?.note).toContain('register { "more-contrast": { "a"');
    expect(got[1]?.note).toContain('register { "dark": { "a"');
    expect(JSON.stringify(got[1]?.card)).toContain('--color-surface');
    expect(findKinds(registry.definition, 'brand')).toContain('has a dark side');
  });
});

describe('a more contrast side through the door (0130)', () => {
  test('one is added, refused when it lowers or thins, and taken away', () => {
    const added = send({ 'more-contrast': { a: { '--field-border-width': '4px' } } });
    expect(added.written).toEqual(['brands/a.more-contrast.css']);
    expect(readFileSync(join(root, 'brands', 'a.more-contrast.css'), 'utf8')).toContain('--field-border-width: 4px;');
    expect(errors({ 'more-contrast': { a: { '--rule-width': '0px' } } })).toContain('IR544');
    expect(errors({ 'more-contrast': { a: { '--color-text': '#2A3452' } } })).toContain('IR545');
    expect(errors({ 'dark.more-contrast': { b: { '--color-text': '#000000' } } })).toContain('IR546');
    const all = Object.fromEntries(Object.keys(registry.definition.sides?.['more-contrast']?.['a'] ?? {}).map(name => [name, null]));
    expect(send({ 'more-contrast': { a: all } }).accepted).toBe(true);
    expect(existsSync(join(root, 'brands', 'a.more-contrast.css'))).toBe(false);
  });
});
