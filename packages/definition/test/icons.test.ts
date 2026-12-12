import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { BLOCK_ICONS, brandIconSet, canonicalIcon, findIcon, iconsUsed, loadDefinition } from '../src/index.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

const OLD: Readonly<Record<string, string>> = {
  add: 'plus', close: 'x', check: 'check', search: 'search', menu: 'menu', next: 'chevron-right', back: 'chevron-left',
  up: 'chevron-up', down: 'chevron-down', person: 'user', info: 'info', warning: 'triangle-exclamation-point', star: 'star', heart: 'heart',
};

describe('icon sets', () => {
  test('loads the base set and the sample material set', () => {
    expect(Object.keys(SAMPLE.iconSets)).toContain('lucide');
    expect(Object.keys(SAMPLE.iconSets)).toContain('material');
    expect(SAMPLE.iconSets['lucide']?.style).toBe('line');
    expect(SAMPLE.iconSets['material']?.style).toBe('fill');
    expect(SAMPLE.baseIconSet).toBe('lucide');
    expect(SAMPLE.iconSets['material']?.file).toBe('assets/material.json');
  });

  test('old names resolve to the base set names', () => {
    for (const [old, name] of Object.entries(OLD)) {
      expect(canonicalIcon(SAMPLE, old)).toBe(name);
      expect(findIcon(SAMPLE, 'lucide', old)?.own).toBe(name);
    }
  });

  test('material answers to shared names', () => {
    expect(findIcon(SAMPLE, 'material', 'x')?.own).toBe('close');
    expect(findIcon(SAMPLE, 'material', 'close')?.own).toBe('close');
    expect(findIcon(SAMPLE, 'material', 'chevron-right')?.own).toBe('chevron_right');
    expect(findIcon(SAMPLE, 'material', 'next')?.own).toBe('chevron_right');
    expect(findIcon(SAMPLE, 'material', 'rocket')).toBeUndefined();
  });

  test('a pin overrides the set', () => {
    const found = findIcon(SAMPLE, 'lucide', 'material:close');
    expect(found?.set.name).toBe('material');
    expect(found?.nodes.length).toBeGreaterThan(0);
    expect(findIcon(SAMPLE, 'lucide', 'nowhere:close')).toBeUndefined();
    expect(findIcon(SAMPLE, 'material', 'lucide:person')?.own).toBe('person');
  });

  test('built-in property names are not icons or sets', () => {
    for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'material:constructor', 'constructor:x', '__proto__:x']) {
      expect(findIcon(SAMPLE, 'lucide', name)).toBeUndefined();
      expect(findIcon(SAMPLE, 'material', name)).toBeUndefined();
    }
    expect(canonicalIcon(SAMPLE, 'constructor')).toBe('constructor');
    expect(findIcon(SAMPLE, 'constructor', 'x')).toBeUndefined();
  });

  test('brands pick sets', () => {
    expect(brandIconSet(SAMPLE, 'a')).toBe('lucide');
    expect(brandIconSet(SAMPLE, 'b')).toBe('material');
    expect(brandIconSet(SAMPLE, 'c')).toBe('lucide');
  });

  test('both sets turn next and back round', () => {
    for (const set of ['lucide', 'material']) {
      for (const name of ['next', 'back']) {
        const found = findIcon(SAMPLE, set, name);
        expect(found?.set.flip).toContain(found?.own as string);
      }
    }
  });

  test('icons used are the blocks own and those typed into pages, as shared names', () => {
    const used = iconsUsed(SAMPLE);
    for (const name of ['star', 'search', 'info', 'x', 'chevron-down', 'triangle-exclamation-point']) expect(used).toContain(name);
    expect(used).not.toContain('close');
    expect(BLOCK_ICONS.every(name => used.includes(canonicalIcon(SAMPLE, name)))).toBe(true);
  });
});
