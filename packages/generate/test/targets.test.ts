import { afterEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { generate, writeGenerated } from '../src/index.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const { targets: _sampleTargets, ...manifestWithout } = SAMPLE.manifest;
const named = (targets: readonly string[] | undefined): Definition => ({ ...SAMPLE, manifest: { ...manifestWithout, ...(targets === undefined ? {} : { targets }) } }) as Definition;
const folders = (definition: Definition): string[] => [...new Set(generate(definition).map(file => file.path.split('/')[0] ?? ''))].sort();

describe('targets decide what is written', () => {
  const made: string[] = [];
  afterEach(() => {
    for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  test('"web" alone writes no swift, maui or laravel file, and no phone note', () => {
    const paths = generate(named(['web'])).map(file => file.path);
    expect(paths.some(path => /^(swift|maui|laravel)\//.test(path) || path === 'PHONES-NOTE.txt')).toBe(false);
    expect(folders(named(['web']))).toContain('web');
    expect(folders(named(['web']))).toContain('contract');
  });

  test('naming swift writes swift, with the note, and not web or the others', () => {
    expect(folders(named(['swift']))).toEqual(expect.arrayContaining(['swift']));
    expect(folders(named(['swift']))).not.toContain('web');
    expect(folders(named(['swift']))).not.toContain('maui');
    expect(generate(named(['swift'])).some(file => file.path === 'PHONES-NOTE.txt')).toBe(true);
  });

  test('a manifest that names no targets writes everything, as before', () => {
    expect(folders(named(undefined))).toEqual(expect.arrayContaining(['web', 'swift', 'maui', 'laravel']));
  });

  test('a stale output of an unnamed target is removed, and nothing else is', () => {
    const out = mkdtempSync(join(tmpdir(), 'ir-targets-'));
    made.push(out);
    writeGenerated(named(undefined), out);
    expect(existsSync(join(out, 'swift', 'en.lproj', 'Localizable.strings'))).toBe(true);
    // A file generate never wrote, in a folder it owns for a target, and one in a folder it does not know.
    mkdirSync(join(out, 'swift'), { recursive: true });
    writeFileSync(join(out, 'swift', 'MINE.txt'), 'keep');
    mkdirSync(join(out, 'elsewhere'));
    writeFileSync(join(out, 'elsewhere', 'file.txt'), 'keep');
    writeGenerated(named(['web']), out);
    expect(existsSync(join(out, 'swift', 'en.lproj'))).toBe(false);
    expect(existsSync(join(out, 'maui'))).toBe(false);
    expect(existsSync(join(out, 'laravel'))).toBe(false);
    expect(existsSync(join(out, 'PHONES-NOTE.txt'))).toBe(false);
    expect(readFileSync(join(out, 'swift', 'MINE.txt'), 'utf8')).toBe('keep');
    expect(readFileSync(join(out, 'elsewhere', 'file.txt'), 'utf8')).toBe('keep');
    expect(existsSync(join(out, 'web', 'definition.json'))).toBe(true);
  });

  test('a file the generator has retired is removed from a folder it writes to, and a folder it does not write to is left alone (#257)', () => {
    const out = mkdtempSync(join(tmpdir(), 'ir-retired-'));
    made.push(out);
    writeGenerated(named(undefined), out);
    writeFileSync(join(out, 'contract', 'rtk.ts'), 'old');
    mkdirSync(join(out, 'web', 'old-part'), { recursive: true });
    writeFileSync(join(out, 'web', 'old-part', 'gone.ts'), 'old');
    mkdirSync(join(out, 'elsewhere'));
    writeFileSync(join(out, 'elsewhere', 'file.txt'), 'keep');
    writeFileSync(join(out, 'NOTES.txt'), 'keep');
    writeGenerated(named(undefined), out);
    expect(existsSync(join(out, 'contract', 'rtk.ts'))).toBe(false);
    expect(existsSync(join(out, 'web', 'old-part'))).toBe(false);
    expect(readFileSync(join(out, 'elsewhere', 'file.txt'), 'utf8')).toBe('keep');
    expect(readFileSync(join(out, 'NOTES.txt'), 'utf8')).toBe('keep');
    expect(existsSync(join(out, 'web', 'definition.json'))).toBe(true);
  });
});
