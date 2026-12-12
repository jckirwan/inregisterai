import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { generate } from '../src/index.ts';
import { ownerChunkAddress, ownerCode } from '../src/web.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const files = generate(SAMPLE);
const find = (path: string): string => String(files.find(file => file.path === path)?.content ?? '');

describe("each owner's code is its own chunk at a stable address", () => {
  test('the sample owner with code is written alone, as plain JavaScript, at /owners/<name>.js', () => {
    expect(ownerChunkAddress('signup')).toBe('/owners/signup.js');
    const code = find('web/owners/signup.js');
    expect(code).toContain('export function activate');
    expect(code).not.toContain('): void');
    expect(code).toBe(ownerCode(SAMPLE, 'signup') ?? '');
  });

  test('an owner with data only has no chunk', () => {
    expect(files.some(file => file.path === 'web/owners/team.js')).toBe(false);
    expect(ownerCode(SAMPLE, 'team')).toBeUndefined();
  });

  test('owners.ts names the address in chunks, and loads the very same address when the owner activates', () => {
    const text = find('web/owners.ts');
    expect(text).toContain('"signup": "/owners/signup.js"');
    expect(text).toContain('import(/* webpackIgnore: true */');
    expect(text).toContain('chunks["signup"]');
  });
});
