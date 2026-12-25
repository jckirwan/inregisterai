/**
 * A new brand through the door (#375): a brand in `brands` that the definition does not have, sent with every setting
 * the default brand sets, is added. Any writer may, as with a language. Refused changes write nothing.
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { parseTokens } from '@inregister/definition';
import { SOURCE_LIVE } from '../src/cli.ts';
import { startLiveFor } from '../src/serve.ts';
import { MAX_BRANDS, Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let tmp = '';
let root = '';
let registry: Registry;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-brands-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
  registry = new Registry(root);
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function snapshot(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(tmp, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files[join(entry.parentPath, entry.name)] = readFileSync(join(entry.parentPath, entry.name), 'utf8');
  }
  return files;
}

function refused(change: Change): string {
  const files = snapshot();
  const version = registry.version;
  const answer = registry.register(change, { who: 'write-key' });
  expect(answer.accepted).toBe(false);
  expect(answer.written).toEqual([]);
  expect(registry.version).toBe(version);
  expect(snapshot()).toEqual(files);
  return answer.problems.map(problem => `${problem.code} ${problem.where}: ${problem.message}`).join('\n');
}

/** Every setting the default brand's file sets. */
const whole = (): Record<string, string> => ({ ...parseTokens(readFileSync(join(root, 'brands', 'a.css'), 'utf8')).tokens });
const add = (name: string, settings = whole()): Change => ({ brands: { [name]: settings } });

describe('a new brand through the door', () => {
  test('draft-dark is added and read back', () => {
    const version = registry.version;
    const settings = { ...whole(), '--color-action': '#1D3FBF' };
    const answer = registry.register(add('draft-dark', settings), { who: 'write-key' });
    expect(answer.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(answer.accepted).toBe(true);
    expect([...answer.written].sort()).toEqual(['brands/draft-dark.css', 'inregister.json']);
    expect(registry.version).toBe(version + 1);
    const again = new Registry(root);
    expect(again.definition.manifest.brands).toEqual(['a', 'b', 'c', 'draft-dark']);
    expect(again.definition.manifest.defaultBrand).toBe('a');
    expect(again.definition.manifest.brandNames['draft-dark']).toBe('draft-dark');
    expect(parseTokens(readFileSync(join(root, 'brands', 'draft-dark.css'), 'utf8')).tokens).toEqual(settings);
    expect(again.definition.brands['draft-dark']?.['--color-action']).toBe('#1D3FBF');
    // It is then a brand like any other: one setting changes it.
    expect(registry.register({ brands: { 'draft-dark': { '--color-action': '#B00000' } } }).accepted).toBe(true);
  });

  test('a dry run says it would pass and writes nothing', () => {
    const files = snapshot();
    expect(registry.register(add('draft-dark'), { dryRun: true }).accepted).toBe(true);
    expect(snapshot()).toEqual(files);
  });

  test('missing settings are refused by name', () => {
    const { '--color-action': _action, '--color-text': _text, ...rest } = whole();
    const said = refused(add('draft-dark', rest));
    expect(said).toContain('IR900');
    expect(said).toContain('Missing: --color-text, --color-action.');
  });

  test('a null is not a setting', () => {
    expect(refused({ brands: { 'draft-dark': { ...whole(), '--color-action': null } } })).toContain('--color-action');
  });

  test('a brand under a floor is refused', () => {
    expect(refused(add('draft-dark', { ...whole(), '--color-text': '#FFFFFF', '--color-surface': '#FFFFFF' }))).toContain('IR505');
  });

  test('a hostile value is refused', () => {
    expect(refused(add('draft-dark', { ...whole(), '--color-action': 'red;} body{display:none' }))).toContain('IR900');
  });

  test('one refused part refuses the whole change', () => {
    refused({ ...add('draft-dark'), words: { de: { x: 'y' } } });
  });

  test.each(['__proto__', 'constructor', '../escape', 'a/b', 'a\\b', '.hidden', 'Dark', 'draft dark', 'dark.css', 'x'.repeat(65), ''])('the name %p is refused', name => {
    const change = { brands: JSON.parse(`{${JSON.stringify(name)}:${JSON.stringify(whole())}}`) as Record<string, Record<string, string>> };
    expect(refused(change)).toContain('IR900');
  });

  test('"shared" stays the shared file and adds no brand', () => {
    registry.register({ brands: { shared: whole() } });
    expect(registry.definition.manifest.brands).toEqual(['a', 'b', 'c']);
  });

  test('a file that inregister.json does not list is not overwritten', () => {
    writeFileSync(join(root, 'brands', 'draft-dark.css'), '--color-action: #000000;\n');
    registry = new Registry(root);
    expect(refused(add('draft-dark'))).toContain('brands/draft-dark.css');
  });

  test(`no more than the most brands`, () => {
    const manifest = JSON.parse(readFileSync(join(root, 'inregister.json'), 'utf8')) as { brands: string[] };
    for (let index = manifest.brands.length; index < MAX_BRANDS; index++) {
      manifest.brands.push(`extra-${index}`);
      cpSync(join(root, 'brands', 'a.css'), join(root, 'brands', `extra-${index}.css`));
    }
    writeFileSync(join(root, 'inregister.json'), JSON.stringify(manifest));
    registry = new Registry(root);
    expect(refused(add('one-more'))).toContain(`${MAX_BRANDS}`);
  });

  test('a site following /live is sent the new brand', async () => {
    const live = await startLiveFor(registry, SOURCE_LIVE, {});
    const socket = new WebSocket(`${live.url.replace('http', 'ws')}/live`);
    const values: string[] = [];
    try {
      const sent = (wanted: string): Promise<void> =>
        new Promise(done => {
          const look = (): void => void (values.some(value => value.includes(wanted)) ? done() : setTimeout(look, 20));
          look();
        });
      socket.on('message', data => values.push((JSON.parse(data.toString()) as { value?: string }).value ?? ''));
      await new Promise(open => socket.on('open', open));
      socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['brands'] }));
      await sent('data-brand="a"');
      expect(registry.register(add('draft-dark')).accepted).toBe(true);
      await sent('data-brand="draft-dark"');
    } finally {
      socket.close();
      await live.close();
    }
  });
});
