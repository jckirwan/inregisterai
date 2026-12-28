/**
 * A site's own Tailwind reads the blocks' code and makes no rule for a class the blocks use (#135, record 0045).
 *
 * A site whose Tailwind content globs cover the blocks' files (a release's `web/blocks/*.js`, or the `web/blocks.js`
 * generate writes) gets a rule for every class name Tailwind knows in them. Its rules are in no layer, so they beat the
 * blocks' layered ones wherever a declaration is not important, and a host's `md:` is not the blocks' `md:`. So the blocks
 * write `ir:` before each utility, and here a stock Tailwind 3 and a stock Tailwind 4 read the blocks' code and stylesheet:
 * not one class name of `ir-atoms.css`, or of the brand stylesheet, may come out of either.
 */
import { Glob } from 'bun';
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import postcss from 'postcss';
import tailwind3 from 'tailwindcss-3';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../src/css.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const WEB_SOURCE = join(ROOT, 'packages', 'web', 'src');

/** Every class name a stylesheet's selectors use, unescaped. */
function classNames(css: string): Set<string> {
  const names = new Set<string>();
  postcss.parse(css).walkRules(rule => {
    // A step of a keyframe is a percentage, such as 9.99%, and names no class.
    if (rule.parent?.type === 'atrule' && (rule.parent as { name?: string }).name?.endsWith('keyframes') === true) return;
    for (const match of rule.selector.matchAll(/\.((?:\\[0-9a-fA-F]{1,6}\s?|\\.|[\w-])+)/g)) {
      names.add((match[1] ?? '').replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16))).replace(/\\(.)/g, '$1'));
    }
  });
  return names;
}

/**
 * The blocks' code: every file of the web target and of the sample company's own blocks. A release's `web/blocks/*.js` is
 * these files bundled, and bundling keeps each class list as it is written, so a site's Tailwind finds the same names in both.
 */
function blocksCode(folders: readonly string[]): string[] {
  return folders.flatMap(folder => [...new Glob('**/*.ts').scanSync(folder)].map(file => readFileSync(join(folder, file), 'utf8')));
}

describe("a site's own Tailwind makes no rule for a class the blocks use (#135)", async () => {
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sources = (definition.manifest.registerFrom ?? []).map(folder => join(definition.root, folder));
  const blocks = await blocksStylesheet(WEB_SOURCE, blockElementNames(definition), sources);
  const ours = new Set([...classNames(blocks), ...classNames(brandStylesheet(definition))]);
  // What a site's content globs would hand its Tailwind: the blocks' code and the release's own stylesheet.
  const read = [...blocksCode([WEB_SOURCE, ...sources]), blocks];

  test('the blocks write their utilities with ir: in front, and the brand classes start with ir-', () => {
    expect(ours.size).toBeGreaterThan(500);
    expect([...ours].filter(name => !name.startsWith('ir:') && !name.startsWith('ir-'))).toEqual([]);
    expect(ours.has('ir:grid-cols-1')).toBe(true);
    expect(ours.has('grid-cols-1')).toBe(false);
  });

  test('a stock Tailwind 3 reading them makes none of their class names', async () => {
    const plugin = tailwind3({ content: read.map(raw => ({ raw, extension: 'js' })) });
    const made = classNames((await postcss([plugin]).process('@tailwind components;\n@tailwind utilities;', { from: undefined })).css);
    // It does make rules: words in the code such as `block` or `hidden` are Tailwind names. None is a name the blocks use.
    expect(made.size).toBeGreaterThan(0);
    expect([...made].filter(name => ours.has(name))).toEqual([]);
  });

  test('a stock Tailwind 4 reading them makes none of their class names', async () => {
    const compiler = await compile('@import "tailwindcss";', { base: ROOT, onDependency: () => undefined });
    const found = new Scanner({ sources: [] }).scanFiles(read.map(content => ({ content, extension: 'js' })));
    const made = classNames(compiler.build(found));
    expect(made.size).toBeGreaterThan(0);
    expect([...made].filter(name => ours.has(name))).toEqual([]);
  });
});
