import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigError, findConfigFile, loadConfig } from '../src/config.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-config-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

function load(config: unknown, extra: Readonly<Record<string, string>> = {}) {
  const folder = folderWith({ 'drift-scan.config.json': JSON.stringify(config), ...extra });
  return loadConfig(join(folder, 'drift-scan.config.json'), { definition: null, cwd: folder });
}

describe('config', () => {
  test('an unknown key is an error that names it', () => {
    expect(() => load({ shared: { importSource: ['@acme/ui'] } })).toThrow(ConfigError);
    expect(() => load({ shared: { importSource: ['@acme/ui'] } })).toThrow('shared.importSource');
  });

  test('a wrong type is an error that names the key', () => {
    expect(() => load({ copies: { threshold: '0.4' } })).toThrow('copies.threshold');
    expect(() => load({ include: 'src/**' })).toThrow('include');
  });

  test('a file that is not JSON is an error', () => {
    const folder = folderWith({ 'drift-scan.config.json': '{ nope' });
    expect(() => loadConfig(join(folder, 'drift-scan.config.json'), { definition: null, cwd: folder })).toThrow(ConfigError);
  });

  test('no preset means generic-react', () => {
    const config = load({});
    expect(config.preset).toBe('generic-react');
    expect(config.messages).toBe('generic');
    expect(config.compositeMatch).toBe('all');
    expect(config.shared.customElementPrefix).toBeNull();
  });

  test('settings in the file win over the preset', () => {
    const config = load({ copies: { threshold: 0.5 }, words: { functions: ['translate'] } });
    expect(config.copies.threshold).toBe(0.5);
    expect(config.copies.minWords).toBe(60);
    expect(config.words.functions).toEqual(['translate']);
  });

  test('list and calls may be paths relative to the config file', () => {
    const config = load(
      { shared: { list: 'lists/shared.json' }, contract: { calls: 'lists/calls.json' } },
      {
        'lists/shared.json': JSON.stringify([{ name: 'Button', purpose: 'Presses.', level: 'atom', importPath: '@acme/ui' }]),
        'lists/calls.json': JSON.stringify([{ name: 'getPlans', method: 'GET', path: '/plans', hook: 'useGetPlansQuery' }]),
      },
    );
    expect(config.shared.list).toEqual([{ name: 'Button', purpose: 'Presses.', level: 'atom', importPath: '@acme/ui' }]);
    expect(config.contract.calls).toEqual([{ name: 'getPlans', method: 'GET', path: '/plans', hook: 'useGetPlansQuery' }]);
  });

  test('a missing list file is a plain error', () => {
    expect(() => load({ shared: { list: 'nope.json' } })).toThrow('nope.json');
  });

  test('a preset may be a path to another JSON file', () => {
    const config = load({ preset: './team-preset.json' }, { 'team-preset.json': JSON.stringify({ scaffolds: ['bootstrap.tsx'] }) });
    expect(config.scaffolds).toEqual(['bootstrap.tsx']);
    expect(config.messages).toBe('generic');
  });

  test('an unknown preset name is an error', () => {
    expect(() => load({ preset: 'angular' })).toThrow('angular');
  });

  test('the config file is found in the scanned folder first, then the current folder', () => {
    const scanned = folderWith({ 'drift-scan.config.json': '{}' });
    const cwd = folderWith({ 'drift-scan.config.json': '{}' });
    expect(findConfigFile(scanned, cwd)).toBe(join(scanned, 'drift-scan.config.json'));
    const empty = folderWith({ 'a.txt': '' });
    expect(findConfigFile(empty, cwd)).toBe(join(cwd, 'drift-scan.config.json'));
    expect(findConfigFile(empty, empty)).toBeNull();
  });
});
