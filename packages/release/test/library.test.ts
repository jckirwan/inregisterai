import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadDefinition, resolveToken } from '@inregister/definition';
import { check } from '../../check/src/index.ts';
import { libraryBlocksFile, usedBlocks, webRegistrations } from '../../generate/src/web.ts';
import { compile } from '@tailwindcss/node';
import { assertParses, blocksStylesheet, tailwindPreset, withoutLayers } from '../src/css.ts';
import { libraryFiles, productBlocks, requiredSettings } from '../src/library.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const STYLES = readFileSync(join(ROOT, 'packages', 'web', 'src', 'styles.css'), 'utf8');

let dir = '';

function put(path: string, content: unknown): void {
  const target = join(dir, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
}

/** A brand that sets exactly what the library asks for, taken from the sample's brand a. */
function brandFile(leaveOut: readonly string[] = []): string {
  const a = SAMPLE.brands['a'] ?? {};
  return requiredSettings(SAMPLE, STYLES)
    .filter(name => !leaveOut.includes(name))
    .map(name => `${name}: ${resolveToken(name, a, SAMPLE.sharedTokens) ?? ''};`)
    .join('\n');
}

const PAGE = {
  name: 'press-page',
  level: 'page',
  kind: 'composition',
  route: '/press',
  purpose: 'A page whose content comes from a content system.',
  content: { key: 'press', handedIn: true, shape: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] } },
  composition: [{ use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'content.title' } } }],
};

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'inregister-library-'));
  for (const file of libraryFiles(SAMPLE, STYLES)) put(file.path, file.content);
  put('site/inregister.json', { name: 'A site', brands: ['site'], defaultBrand: 'site', brandNames: { site: 'Site' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: '../library' });
  put('site/words/en.json', {});
  put('site/pages/press.json', PAGE);
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('a release library', () => {
  test('holds the product blocks only, not a block the sample company registered itself', () => {
    const names = productBlocks(SAMPLE).map(card => card.name);
    expect(names).toContain('rich-text');
    expect(names).toContain('outside-link');
    expect(names).toContain('dialog');
    expect(names).not.toContain('tooltip');
  });

  test('asks every brand for what the blocks read, and not for palette, shared, optional or company settings', () => {
    const required = requiredSettings(SAMPLE, STYLES);
    expect(required).toContain('--color-surface');
    expect(required).toContain('--button-surface');
    expect(required.some(name => name.startsWith('--palette-'))).toBe(false);
    expect(required).not.toContain('--space-1');
    expect(required).not.toContain('--card-border-image');
    expect(required).not.toContain('--tip-surface');
  });

  test('a definition built on it passes, with content handed in and the optional settings given their defaults', () => {
    put('site/brands/site.css', brandFile());
    const definition = loadDefinition(join(dir, 'site'));
    expect(definition.loadProblems).toEqual([]);
    expect(definition.library?.package).toBe('@inregister/release');
    expect(definition.locked).toContain('button');
    expect(definition.brands['site']?.['--card-border-image']).toBe('none');
    expect(definition.brands['site']?.['--title-fill-ink']).toBe('currentColor');
    // The release does not carry fonts, so a site built on it that names Archivo and Figtree has not registered them: it is warned (IR816), not refused.
    const problems = check(definition);
    expect(problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(problems.filter(problem => problem.code !== 'IR816')).toEqual([]);
  });

  test('IR508 a brand that leaves out a setting the blocks read is refused, and the message names it', () => {
    put('site/brands/site.css', brandFile(['--button-surface']));
    const problems = check(loadDefinition(join(dir, 'site')));
    expect(problems.map(problem => problem.code)).toContain('IR508');
    expect(problems.find(problem => problem.code === 'IR508')?.message).toContain('--button-surface');
  });

  test('its generate lists only the library blocks the pages use, with the blocks their code makes', () => {
    put('site/brands/site.css', brandFile());
    put('site/pages/more.json', {
      ...PAGE,
      name: 'more-page',
      route: '/more',
      content: { key: 'more', handedIn: true, shape: { type: 'object', properties: {}, required: [] } },
      composition: [{ use: 'dialog', props: { open: false }, text: { title: { $word: 'dialog.title' }, closelabel: { $word: 'dialog.close' } }, slots: { body: [] } }],
    });
    put('site/words/en.json', { 'dialog.title': 'Title', 'dialog.close': 'Close' });
    const definition = loadDefinition(join(dir, 'site'));
    expect(usedBlocks(definition)).toEqual(['close-button', 'dialog', 'heading']);
    const file = libraryBlocksFile(definition, join(dir, 'out')) ?? '';
    expect(file).toContain("import '../../library/../web/blocks/heading.js';".replace('../../library/../web', '../../web'));
    expect(file.match(/^import /gm)?.length).toBe(3);
    rmSync(join(dir, 'site', 'pages', 'more.json'));
    put('site/words/en.json', {});
  });

  test('its generate lists no registrations of its own when the definition has none', () => {
    put('site/brands/site.css', brandFile());
    const written = webRegistrations(loadDefinition(join(dir, 'site')), join(dir, 'out'));
    expect(written).not.toContain('register(');
    expect(written).not.toContain('packages/web');
  });
});

describe('the release stylesheet', () => {
  test('takes layers out and keeps what is inside, in order', () => {
    const css = '@layer theme, utilities;\n@layer theme { :root { --a: 1; } }\n@layer utilities { .b { color: red; } @media (x) { .c { color: blue; } } }\n.d { content: "@layer x {"; }';
    const flat = withoutLayers(css);
    expect(flat).not.toMatch(/@layer (theme|utilities)/);
    expect(flat.indexOf('--a: 1')).toBeLessThan(flat.indexOf('.b'));
    expect(flat).toContain('@media (x) { .c { color: blue; } }');
    expect(flat).toContain('"@layer x {"');
    const unquoted = flat.replace(/"[^"]*"/g, '');
    expect(unquoted.split('{').length).toBe(unquoted.split('}').length);
  });

  // A class with an escaped quote, such as `before:content-['x']`, once made the layer remover read the rest as a string.
  test('does not read an escaped quote in a class name as the start of a string', () => {
    const css = "@layer utilities { .before\\:content-\\[\\'x\\'\\]:before { content: 'x'; } .b { color: red; } }";
    const flat = withoutLayers(css);
    expect(flat).toContain('.b { color: red; }');
    expect(() => assertParses(flat)).not.toThrow();
  });

  test('refuses CSS a site build would refuse', () => {
    expect(() => assertParses('.a { color: red; } }')).toThrow('not valid CSS');
  });

  test('the real blocks stylesheet parses', async () => {
    const css = await blocksStylesheet(join(import.meta.dir, '..', '..', 'web', 'src'));
    expect(css.length).toBeGreaterThan(1000);
    expect(() => assertParses(css)).not.toThrow();
  });

  test('the Tailwind preset lets a site build classes its own blocks use, all from brand settings', async () => {
    const webSource = join(import.meta.dir, '..', '..', 'web', 'src');
    const preset = tailwindPreset(webSource);
    expect(preset).not.toContain('generated/');
    const compiler = await compile(`@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);\n${preset}`, { base: webSource, onDependency: () => undefined });
    const css = compiler.build(['gap-ir-4', 'bg-ir-surface', 'rounded-ir-card']);
    expect(css).toContain('var(--space-4)');
    expect(css).toContain('var(--color-surface)');
    expect(css).toContain('var(--radius-card)');
  });
});
