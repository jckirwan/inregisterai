/** A draft is a whole brand: the site's settings, the starter's for the rest, and the floors held, with nothing done by hand. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { check } from '../../check/src/index.ts';
import { contrastOfColours, loadDefinition, parseColour, resolveToken } from '../../definition/src/index.ts';
import { libraryFiles } from '../../release/src/library.ts';
import { draftDefinition } from '../src/draft-definition.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made = mkdtempSync(join(tmpdir(), 'starter '));
const library = join(made, 'release', 'library');
function put(root: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
}
beforeAll(() => {
  const styles = readFileSync(join(ROOT, 'packages', 'web', 'src', 'styles.css'), 'utf8');
  put(join(made, 'release'), Object.fromEntries(libraryFiles(loadDefinition(join(ROOT, 'definition')), styles).map(file => [file.path, String(file.content)])));
});
afterAll(() => rmSync(made, { recursive: true, force: true }));

let count = 0;
function draft(css: string) {
  const project = join(made, `site-${++count}`);
  put(project, { 'src/index.css': css });
  const out = `${project}-inregister`;
  const result = draftDefinition({ folder: 'src', findings: [] }, { project, out, tokens: [join(project, 'src', 'index.css')], libraryRelease: library });
  const definition = loadDefinition(out);
  const tokens = definition.brands['draft']!;
  const value = (name: string): string => resolveToken(name, tokens, definition.sharedTokens)!;
  const ratio = (a: string, b: string): number => contrastOfColours(parseColour(value(a))!, parseColour(value(b))!);
  const errors = check(definition).filter(problem => problem.severity === 'error');
  return { result, errors, value, ratio, css: readFileSync(join(out, 'brands', 'draft.css'), 'utf8') };
}

describe('the starter brand', () => {
  test('a site that gives nothing has a brand that passes, all of it marked as the starter', () => {
    const one = draft('.a { color: red; }\n');
    expect(one.errors).toEqual([]);
    expect(one.result.starter?.id).toBe('a');
    expect(one.css).toContain('Starter: not from your site.');
    expect(one.css).not.toContain('--palette-');
    expect(one.value('--button-secondary-border-width')).toBe('1px');
    expect(one.value('--font-body')).toBe('system-ui, sans-serif');
  });

  test('a shadcn theme keeps its own colours, and the rest follows them', () => {
    const one = draft(':root {\n  --radius: 0.625rem;\n  --background: oklch(1 0 0);\n  --foreground: oklch(0.145 0 0);\n  --primary: oklch(0.488 0.243 264.376);\n  --border: oklch(0.922 0 0);\n  --muted-foreground: oklch(0.556 0 0);\n}\n');
    expect(one.errors).toEqual([]);
    expect(one.value('--button-surface')).toBe('oklch(0.488 0.243 264.376)');
    const [site, starter] = one.css.split('Starter: not from your site.') as [string, string];
    expect(site).toContain('--color-action: oklch(0.488 0.243 264.376);');
    expect(starter).not.toMatch(/^--color-action:/m);
    expect(one.ratio('--button-text', '--button-surface')).toBeGreaterThanOrEqual(4.5);
  });

  test("shadcn's fills of the same name as a setting are not taken for the setting", () => {
    const one = draft(':root {\n  --muted: oklch(0.96 0.01 265);\n  --muted-foreground: oklch(0.5 0.03 265);\n  --accent: #f1f5f9;\n  --secondary: #f1f5f9;\n}\n@theme inline {\n  --color-muted: var(--muted);\n  --color-accent: var(--accent);\n  --color-secondary: var(--secondary);\n}\n');
    expect(one.errors).toEqual([]);
    expect(one.value('--color-muted')).toBe('oklch(0.5 0.03 265)');
    expect(one.value('--color-accent')).not.toBe('#f1f5f9');
    expect(one.value('--color-secondary')).not.toBe('#f1f5f9');
    expect(one.result.moved.filter(move => move.site)).toEqual([]);
  });

  test('a pale action colour keeps its hue on the button, and the words on it change', () => {
    const one = draft(':root {\n  --background: #ffffff;\n  --primary: #ffd60a;\n}\n');
    expect(one.errors).toEqual([]);
    expect(one.value('--button-surface')).toBe('#ffd60a');
    expect(one.ratio('--button-text', '--button-surface')).toBeGreaterThanOrEqual(4.5);
    // The action colour is also read as words on the page, where a pale yellow cannot be read: the site is told it moved.
    expect(one.ratio('--color-action', '--color-surface')).toBeGreaterThanOrEqual(4.5);
    expect(one.result.moved.filter(move => move.site).map(move => move.setting)).toContain('--color-action');
    expect(one.css).toContain("the site's value was #ffd60a");
  });

  test('a dark page starts from a dark starter', () => {
    const one = draft(':root {\n  --background: #0b0f19;\n  --foreground: #f5f5f5;\n  --primary: #60a5fa;\n}\n');
    expect(one.errors).toEqual([]);
    expect(one.result.starter?.id).not.toBe('a');
    expect(one.ratio('--color-text', '--color-surface')).toBeGreaterThanOrEqual(4.5);
  });

  test('a site value that cannot stand is left to the starter, and said', () => {
    const one = draft(':root {\n  --radius-control: var(--nothing);\n  --button-size: 2px;\n}\n');
    expect(one.errors).toEqual([]);
    expect(one.result.moved.map(move => move.setting)).toEqual(expect.arrayContaining(['--radius-control', '--button-size']));
  });
});
