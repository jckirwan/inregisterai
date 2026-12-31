import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_CONFIG, loadDefinition, NEUTRAL_BRAND } from '@inregister/definition';
import { libraryFiles } from '../src/library.ts';

/**
 * A brand is told what it sets by two files of a release: `required.json` and `optional.json`. A setting the check knows of
 * that is in neither is one nobody is told about, and whose floor the release silently drops.
 */
const root = join(import.meta.dir, '..', '..', '..');
const styles = readFileSync(join(root, 'packages', 'web', 'src', 'styles.css'), 'utf8');
const files = new Map(libraryFiles(loadDefinition(join(root, 'definition')), styles).map(file => [file.path, String(file.content)]));
const read = <T>(name: string): T => JSON.parse(files.get(`library/brands/${name}`)!) as T;

describe('the settings a release lists', () => {
  const listed = new Set([...read<string[]>('required.json'), ...Object.keys(read<object>('optional.json')), ...Object.keys(BASE_CONFIG.sharedTokens)]);
  const unlisted = (names: readonly string[]): string[] => [...new Set(names)].filter(name => !name.startsWith('--palette-') && !listed.has(name)).sort();

  test('every setting that has a kind is listed', () => {
    expect(unlisted(Object.keys(BASE_CONFIG.kinds))).toEqual([]);
  });

  test('every setting a floor measures is listed', () => {
    expect(unlisted(BASE_CONFIG.floors.flatMap(floor => [floor.text, floor.on]).filter(name => !name.includes('{')))).toEqual([]);
  });

  test('every setting the neutral brand sets is listed', () => {
    expect(unlisted([...NEUTRAL_BRAND.css.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map(match => match[1]!))).toEqual([]);
  });
});
