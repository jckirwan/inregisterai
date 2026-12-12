import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigError, EMPTY_CONFIG, loadConfig, overlay } from '../src/config.ts';
import { findCopies } from '../src/copies.ts';
import { folderOf } from '../src/folders.ts';

describe('folderOf', () => {
  test('a depth takes the first folders of the path', () => {
    expect(folderOf('src/pages/Home.tsx', '1')).toBe('src');
    expect(folderOf('src/pages/Home.tsx', '2')).toBe('src/pages');
    expect(folderOf('src/Home.tsx', '3')).toBe('src');
    expect(folderOf('App.tsx', '1')).toBe('.');
  });
  test('a glob groups by the matching folder, and other files fall back to depth 1', () => {
    expect(folderOf('apps/plugins/billing/src/Pay.tsx', 'apps/plugins/*')).toBe('apps/plugins/billing');
    expect(folderOf('shared/ui/Button.tsx', 'apps/plugins/*')).toBe('shared');
    expect(folderOf('apps/plugins/Index.tsx', 'apps/plugins/*')).toBe('apps');
  });
});

describe('config', () => {
  test('groupBy and copies.sameFolderOnly load, and a wrong type is a ConfigError', () => {
    const config = overlay(EMPTY_CONFIG, { groupBy: '2', copies: { sameFolderOnly: true } }, '.');
    expect(config.groupBy).toBe('2');
    expect(config.copies.sameFolderOnly).toBe(true);
    expect(EMPTY_CONFIG.groupBy).toBe('1');
    expect(EMPTY_CONFIG.copies.sameFolderOnly).toBe(false);
  });
});

describe('config file', () => {
  test('a non-text groupBy or non-boolean sameFolderOnly is refused', () => {
    const folder = mkdtempSync(join(tmpdir(), 'inregister-folders-'));
    try {
      for (const bad of [{ groupBy: 2 }, { copies: { sameFolderOnly: 'yes' } }]) {
        writeFileSync(join(folder, 'c.json'), JSON.stringify(bad));
        expect(() => loadConfig(join(folder, 'c.json'), { definition: null, cwd: folder })).toThrow(ConfigError);
      }
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

describe('same-folder likely copies', () => {
  const body = Array.from({ length: 30 }, (_, i) => `const value${i} = compute(item${i}, other${i});`).join('\n');
  const units = [
    { file: 'a/One.tsx', name: 'One', line: 1, source: body },
    { file: 'b/Two.tsx', name: 'Two', line: 1, source: body },
  ];
  test('a pair in different folders is found by default and skipped with folderOf', () => {
    expect(findCopies(units)).toHaveLength(1);
    expect(findCopies(units, { folderOf: file => folderOf(file, '1') })).toHaveLength(0);
  });
});
