import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadDefinition, resolveToken } from '@inregister/definition';
import { check } from '../../check/src/index.ts';
import { runCheck } from '../../check/src/run.ts';
import { libraryBlocksFile, scaleRules, usedBlocks, webRegistrations } from '../../generate/src/web.ts';
import { compile } from '@tailwindcss/node';
import postcss from 'postcss';
import { assertParses, blocksStylesheet, scopedToBlocks, splitPseudoElement, tailwindPreset, withoutLayers } from '../src/css.ts';
import { libraryFiles, productBlocks, requiredSettings } from '../src/library.ts';
import { RELEASE_VERSION } from '../../web/src/release.ts';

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

/** The site's manifest, registering the recipes it names (0062) from the product's own recipes folder. */
function siteManifest(recipes: readonly string[] = []): unknown {
  return { name: 'A site', brands: ['site'], defaultBrand: 'site', brandNames: { site: 'Site' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: '../library', registerFrom: recipes.map(name => join(ROOT, 'recipes', name, 'blocks')) };
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'inregister-library-'));
  for (const file of libraryFiles(SAMPLE, STYLES)) put(file.path, file.content);
  put('site/inregister.json', siteManifest());
  put('site/words/en.json', {});
  put('site/pages/press.json', PAGE);
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('a release library', () => {
  test('holds the product blocks only, not a block the sample company registered itself', () => {
    const names = productBlocks(SAMPLE).map(card => card.name);
    expect(names).toContain('rich-text');
    expect(names).toContain('outside-link');
    expect(names).not.toContain('wordmark');
  });

  test('ships atoms and behaviours only: no composition is in the library, every one is a recipe (0062)', () => {
    const files = libraryFiles(SAMPLE, STYLES).map(file => file.path);
    for (const name of ['dialog', 'tooltip', 'popover', 'tabs', 'menu', 'accordion']) expect(files).not.toContain(`library/atoms/${name}.json`);
    const kinds = files.filter(path => path.startsWith('library/atoms/')).map(path => JSON.parse(readFileSync(join(dir, path), 'utf8')).kind);
    expect(new Set(kinds)).toEqual(new Set(['coded']));
    expect(files.some(path => path.startsWith('library/behaviours/'))).toBe(true);
    const list = JSON.parse(String(libraryFiles(SAMPLE, STYLES).find(file => file.path === 'library/shared-list.json')?.content ?? '{}')) as { entries: { kind: string }[] };
    expect(list.entries.every(entry => entry.kind === 'coded')).toBe(true);
  });

  test('asks every brand for what the blocks read, and not for palette, shared, optional or company settings', () => {
    const required = requiredSettings(SAMPLE, STYLES);
    expect(required).toContain('--color-surface');
    expect(required).toContain('--button-surface');
    expect(required.some(name => name.startsWith('--palette-'))).toBe(false);
    expect(required).not.toContain('--space-1');
    expect(required).not.toContain('--card-border-image');
    // The tooltip's note reads the brand's tip colours since the tooltip became the product's own (#226).
    expect(required).toContain('--tip-surface');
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

  test('a site built on it may give its brand a dark side, held to the library\'s floors (0130)', () => {
    put('dark/inregister.json', siteManifest());
    put('dark/words/en.json', {});
    put('dark/brands/site.css', brandFile());
    put('dark/brands/site.dark.css', '--color-scheme: dark;\n');
    expect(check(loadDefinition(join(dir, 'dark'))).filter(problem => problem.severity === 'error')).toEqual([]);
    put('dark/brands/site.dark.css', '--color-scheme: dark;\n--color-surface: #000000;\n');
    const found = check(loadDefinition(join(dir, 'dark'))).filter(problem => problem.severity === 'error');
    expect(found.length).toBeGreaterThan(0);
    expect(found.every(problem => problem.where.startsWith('brands/site.dark.css: '))).toBe(true);
  });

  test('a site built on it may choose words under 12px: warnings, check ends well, and the stylesheet gets its steps (0082)', () => {
    put('small/inregister.json', { ...(siteManifest() as object), smallWords: { least: '10px', reason: 'Second lines on a dense screen.' } });
    put('small/words/en.json', { 'press.note': 'Note' });
    put('small/brands/scales.json', { scales: { size: { purpose: '', reads: '', steps: ['micro', 'mini'], before: { micro: 'tiny', mini: 'tiny' } } } });
    put('small/brands/site.css', `${brandFile()}\n--text-micro: 0.625rem;\n--text-mini: 0.6875rem;\n--text-small: 0.75rem;`);
    put('small/pages/press.json', { ...PAGE, composition: [...PAGE.composition, { use: 'badge', props: { size: 'micro' }, text: { label: { $word: 'press.note' } } }, { use: 'text', props: { size: 'mini' }, text: { text: { $word: 'press.note' } } }] });
    const definition = loadDefinition(join(dir, 'small'));
    expect(definition.loadProblems).toEqual([]);
    const problems = check(definition);
    expect(problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(problems.filter(problem => problem.code === 'IR526').map(problem => problem.where)).toEqual(['brands/site.css: --text-micro', 'brands/site.css: --text-mini']);
    const log = console.log;
    console.log = () => {};
    try {
      expect(runCheck([join(dir, 'small')])).toBe(0);
    } finally {
      console.log = log;
    }
    expect(scaleRules(definition)).toContain('.ir-size-micro{font-size:var(--text-micro)}');
  });

  test('IR319 a site built on it may repeat a shipped helper card unchanged, and may not change it', () => {
    put('site/brands/site.css', brandFile());
    const shipped = JSON.parse(readFileSync(join(dir, 'library', 'helpers.json'), 'utf8')) as Record<string, Record<string, unknown>>;
    put('site/helpers.json', { count: shipped['count'] });
    expect(check(loadDefinition(join(dir, 'site'))).filter(problem => problem.severity === 'error')).toEqual([]);
    put('site/helpers.json', { count: { ...shipped['count'], returns: { type: 'string' }, cases: [{ value: ['a'], gives: '1' }] } });
    const refused = check(loadDefinition(join(dir, 'site'))).find(problem => problem.code === 'IR319');
    expect(refused?.fix).toContain('the card in the release\'s library');
    rmSync(join(dir, 'site', 'helpers.json'));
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
      composition: [{ use: 'dialog', handle: 'note', text: { title: { $word: 'dialog.title' }, closelabel: { $word: 'dialog.close' } }, slots: { body: [] } }],
    });
    put('site/words/en.json', { 'dialog.title': 'Title', 'dialog.close': 'Close' });
    // The dialog is a recipe (0062): the site registers it like any customer.
    put('site/inregister.json', siteManifest(['dialog']));
    const definition = loadDefinition(join(dir, 'site'));
    // The dialog is a composition (0056): the blocks it uses are the atoms it is made of.
    expect(usedBlocks(definition)).toEqual(['button', 'heading', 'overlay', 'row', 'stack', 'text']);
    const file = libraryBlocksFile(definition, join(dir, 'out')) ?? '';
    expect(file).toContain("import '../../library/../web/blocks/heading.js';".replace('../../library/../web', '../../web'));
    expect(file.match(/^import /gm)?.length).toBe(6);
    rmSync(join(dir, 'site', 'pages', 'more.json'));
    put('site/inregister.json', siteManifest());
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

  test('the real atoms stylesheet parses, sits in its own layer, and keeps every rule to the blocks (#78)', async () => {
    const css = await blocksStylesheet(join(import.meta.dir, '..', '..', 'web', 'src'), ['ir-button', 'ir-page']);
    expect(css.length).toBeGreaterThan(1000);
    expect(() => assertParses(css)).not.toThrow();
    const top = postcss.parse(css).nodes ?? [];
    // Only names (properties, animations) stay outside the layer.
    const outside = top.filter(node => !(node.type === 'atrule' && ['property', 'keyframes'].includes(node.name)));
    expect(outside.map(node => (node.type === 'atrule' ? `@${node.name} ${node.params}` : node.type))).toEqual(['@layer inregister']);
    const layer = outside[0] as postcss.AtRule;
    // Inside it: the release mark on the scope (0051), the first layer (what was important already), the rule for a page with
    // a sticky bar. A class of the product's own needs no rule for the scopes round it (0219).
    const names = (layer.nodes ?? []).map(node => (node.type === 'atrule' ? `@${node.name} ${node.params}` : node.type === 'rule' ? node.selector : node.type));
    expect(names.slice(0, 2)).toEqual([':where([data-ir-atom]),:where([data-ir-page])', '@layer first']);
    expect(names).toContain("html[style*='--ir-bar-']");
    expect((layer.nodes?.[0] as postcss.Rule).toString()).toMatch(new RegExp(`--ir-release:\\s*"${RELEASE_VERSION.replaceAll('.', '\\.')}"`));
    expect(css).not.toContain('--tw-');
    expect(css).not.toMatch(/@keyframes (spin|pulse)\b/);
    // The reset is built in, and kept to the blocks: no bare element selector is left.
    expect(css).toContain(':where([data-ir-atom]) button:not(:where([data-ir-no-reset] *))');
    expect(css).toContain(':where([data-ir-atom]):not(:where([data-ir-atom], [data-ir-page]) *)');
    // Nothing is said with space nobody reads (issue 375).
    expect(css).not.toContain(' !important');
    expect(css).not.toContain('}\n');
  });

  test('scoping keeps each rule to the blocks, makes it important, and keeps pseudo-elements outside :is()', () => {
    const css = scopedToBlocks(
      ':root, :host { --spacing: .25rem; }\n*, :before { --tw-shadow: 0 0 #0000; }\nhtml, :host { line-height: 1.5; }\nbutton { background: transparent; }\n.flex { display: flex; }\n.a ::marker { color: red; }\n.\\32 xl\\:b:after { content: ""; }\n@media (hover: hover) { .c:hover { color: red; } }\n.rotate-180 { rotate: 180deg; }\n[hidden] { display: none !important; }\n.animate-spin { animation: var(--animate-spin); }\n:root { --animate-spin: spin 1s linear infinite; }\n@keyframes spin { to { transform: rotate(360deg); } }\nhtml { scroll-padding-block-start: var(--ir-bar-top, 0px); }',
      ['ir-card'],
    );
    expect(() => assertParses(css)).not.toThrow();
    const flat = css.replace(/\s+/g, ' ');
    expect(flat).toContain('@layer inregister {');
    const scopes = ['[data-ir-atom]', '[data-ir-page]'];
    const off = ':not(:where([data-ir-no-reset] *))';
    // One `:not` leaves out what is inside an atom and what is kept off the reset.
    const either = ':not(:where([data-ir-atom] *,[data-ir-no-reset] *))';
    const inAScope = ':where([data-ir-atom],[data-ir-atom] *,&,& *)';
    for (const scope of scopes) {
      // Custom properties are never important.
      expect(flat).toContain(`:where(${scope})`);
      expect(flat).toContain(`:where(${scope})${either}:before`);
      // The reset's page rule goes on the outermost block only; its element rules only inside the blocks.
      expect(flat).toContain(`:where(${scope}):not(:where([data-ir-atom], [data-ir-page]) *)`);
      expect(flat).toContain(`:where(${scope}) button${scope === '[data-ir-atom]' ? off : either}`);
    }
    // The scope elements themselves are said once for an element name.
    expect(flat).toContain(`button:where(${scopes.join(',')})${either}`);
    expect(flat).toContain('{ --spacing: .25rem; }');
    expect(flat).toContain('{ --ir_shadow: 0 0 #0000; }');
    expect(flat).toContain('{ background: transparent!important; }');
    expect(flat).toContain(`.flex${inAScope} { display: flex!important; }`);
    expect(flat).toContain(`.a *${inAScope}::marker {`);
    expect(flat).toContain(`.\\32 xl\\:b${inAScope}:after {`);
    expect(flat).toContain(`@media (hover: hover) {.c:hover${inAScope} { color: red!important; }`);
    // A move is left as it is, and transform is set to none, important.
    expect(flat).toContain('rotate: 180deg; transform: none!important;');
    // What was important already goes in the first layer, so it still wins.
    expect(flat).toMatch(/@layer first \{\[hidden\]:where\(\[data-ir-atom\],\[data-ir-page\]\)[^{]*\{ display: none!important; \}/);
    expect(flat).toContain('--animate-spin: ir-tw-spin 1s');
    expect(flat).toContain('@keyframes ir-tw-spin');
    expect(flat).toContain("html[style*='--ir-bar-'] { scroll-padding-block-start: var(--ir-bar-top, 0px); }");
  });

  test('splits a selector where its pseudo-element starts, past escapes, strings and brackets', () => {
    expect(splitPseudoElement('.a:hover::before')).toEqual(['.a:hover', '::before']);
    expect(splitPseudoElement('.x:after')).toEqual(['.x', ':after']);
    expect(splitPseudoElement('.before\\:content-\\[\\\'x\\\'\\]:before')).toEqual(['.before\\:content-\\[\\\'x\\\'\\]', ':before']);
    expect(splitPseudoElement('a[title="::x"]:not(:hover)')).toEqual(['a[title="::x"]:not(:hover)', '']);
    expect(splitPseudoElement('.after\\:x')).toEqual(['.after\\:x', '']);
  });

  test('the Tailwind preset lets a site build classes its own blocks use, all from brand settings', async () => {
    const webSource = join(import.meta.dir, '..', '..', 'web', 'src');
    const preset = await tailwindPreset(webSource);
    expect(preset).not.toContain('generated/');
    // A utility made from another is written out, since its name would need the site's own prefix, which is not known here (#558).
    expect(preset).not.toContain('@apply');
    const compiler = await compile(`@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);\n${preset}`, { base: webSource, onDependency: () => undefined });
    const css = compiler.build(['gap-ir-4', 'bg-ir-surface', 'rounded-ir-card']);
    expect(css).toContain('var(--space-4)');
    expect(css).toContain('var(--color-surface)');
    expect(css).toContain('var(--radius-card)');
  });

  test('the Tailwind preset means the same on a site whose Tailwind has a prefix (#558)', async () => {
    const webSource = join(import.meta.dir, '..', '..', 'web', 'src');
    const preset = await tailwindPreset(webSource);
    const utilities = [...preset.matchAll(/^@utility ([\w-]+) /gm)].map(match => match[1] ?? '').filter(name => !name.endsWith('-'));
    expect(utilities.length).toBeGreaterThan(50);
    const names = [...utilities, 'gap-ir-4', 'bg-ir-surface', 'rounded-ir-card', 'text-ir-size-small', 'hover:bg-ir-highlight', 'md:px-ir-3', 'font-semibold'];
    const built = async (prefix?: string): Promise<string> => {
      const asked = prefix === undefined ? '' : ` prefix(${prefix})`;
      const compiler = await compile(`@import "tailwindcss/theme.css" layer(theme)${asked};\n@import "tailwindcss/utilities.css" layer(utilities);\n${preset}`, { base: webSource, onDependency: () => undefined });
      return compiler.build(names.map(name => (prefix === undefined ? name : `${prefix}:${name}`)));
    };
    const plain = await built();
    expect(plain).toContain('.ir-nav-current');
    // The prefix is on each class, and on the theme's own variables. Nothing else differs, the order of the rules aside.
    const rules = (css: string): string[] => css.replaceAll('.site\\:', '.').replaceAll('--site-', '--').split('\n').map(line => line.trim()).sort();
    expect(rules(await built('site'))).toEqual(rules(plain));
  });
});

test("a release carries the product's helpers and never a site's own (0084)", () => {
  const own = { purpose: 'One more.', value: { type: 'number' }, returns: { type: 'number' }, steps: { more: { $bind: 'value', via: 'plus', args: { by: 1 } } }, gives: { $bind: 'steps.more' }, cases: [{ value: 1, gives: 2 }] } as const;
  const files = libraryFiles({ ...SAMPLE, helpers: { ...SAMPLE.helpers, 'sum.more': own } }, STYLES);
  expect(Object.keys(JSON.parse(files.find(file => file.path === 'library/helpers.json')?.content as string) as object)).toEqual(Object.keys(SAMPLE.helpers));
});
