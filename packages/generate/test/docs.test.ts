import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { referenceFiles, typeText } from '../src/docs.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const FILES = referenceFiles(SAMPLE, ROOT);

describe('the generated reference in docs/reference', () => {
  test('there are six pages', () => {
    expect(FILES.map(file => file.path)).toEqual(['blocks.md', 'behaviours.md', 'compositions.md', 'formatters.md', 'helpers.md', 'brand-settings.md', 'left-out.md']);
  });

  for (const file of FILES) {
    test(`${file.path} is what "bun run docs" would write now`, () => {
      const on = join(ROOT, 'docs', 'reference', file.path);
      expect(existsSync(on)).toBe(true);
      // The message to a person who changed the definition and forgot to write the pages again.
      const same = readFileSync(on, 'utf8') === file.content;
      if (!same) throw new Error(`docs/reference/${file.path} is out of date. Run "bun run docs" and commit the result.`);
      expect(same).toBe(true);
    });
  }

  test('every coded block is on the blocks page, and nothing is left out', () => {
    const page = FILES.find(file => file.path === 'blocks.md')?.content ?? '';
    for (const card of Object.values(SAMPLE.entries)) {
      if (card.kind === 'coded') expect(page).toContain(`\n### ${card.name}\n`);
      else expect(page).not.toContain(`\n### ${card.name}\n`);
    }
  });

  test('every composition and page is on the compositions page', () => {
    const page = FILES.find(file => file.path === 'compositions.md')?.content ?? '';
    for (const card of Object.values(SAMPLE.entries)) if (card.kind === 'composition') expect(page).toContain(`\n### ${card.name}\n`);
  });

  test('every brand setting is on the brand settings page', () => {
    const page = FILES.find(file => file.path === 'brand-settings.md')?.content ?? '';
    const names = new Set<string>([...Object.keys(SAMPLE.sharedTokens), ...Object.keys(SAMPLE.optionalSettings)]);
    for (const brand of Object.values(SAMPLE.brands)) for (const name of Object.keys(brand)) names.add(name);
    for (const name of names) expect(page).toContain(`\`${name}\``);
    for (const floor of SAMPLE.floors) expect(page).toContain(floor.why);
  });

  test('the brand settings page says the name a page changes each font setting by, and which settings a page cannot change (#151)', () => {
    const page = FILES.find(file => file.path === 'brand-settings.md')?.content ?? '';
    expect(page).toContain('| `--font-heading` | `--ir-font-heading` |');
    expect(page).toContain('| `--font-body` | `--ir-font-body` |');
    expect(page).toContain('| `--icon-set` | Read when the stylesheet is written, so a page cannot change it |');
    expect(page).not.toContain('| `--color-action` | `--color-action` |');
  });

  test('every left-out name is on the left-out page', () => {
    const page = FILES.find(file => file.path === 'left-out.md')?.content ?? '';
    for (const item of SAMPLE.leftOut) expect(page).toContain(`\n## ${item.name}\n`);
  });

  test('no page holds an absolute path from this machine', () => {
    for (const file of FILES) expect(file.content).not.toContain(ROOT);
  });
});

describe('how a shape reads in a table', () => {
  test('plain types, lists, objects and formats', () => {
    expect(typeText({ type: 'boolean' })).toBe('boolean');
    expect(typeText({ type: 'array', items: { type: 'string' } })).toBe('list of string');
    expect(typeText({ type: 'string', format: 'route' })).toBe('string (route)');
    expect(typeText({ type: 'object', properties: { a: { type: 'string' }, b: { type: 'number' } }, required: ['a'] })).toBe('{ a: string, b?: number }');
    expect(typeText(undefined)).toBe('any');
  });
});
