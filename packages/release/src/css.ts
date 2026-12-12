import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import postcss from 'postcss';

/**
 * Takes the cascade layers out of a stylesheet, keeping what is inside them in the same order.
 *
 * A release's stylesheet goes into sites that were not built with it. Their own styles are mostly not in a layer,
 * and a style in no layer beats every style in a layer, whatever its selector. A reset such as
 * `button { background: transparent }` would then beat a block's own classes. With no layers, the usual rule
 * holds again: a block's class beats a bare element selector. Some site build tools also refuse a stylesheet
 * whose layers have the names they use themselves.
 */
export function withoutLayers(css: string): string {
  let out = '';
  let index = 0;
  // How deep we are in braces, and which of those braces opened a layer that is being taken out.
  const opened: boolean[] = [];
  while (index < css.length) {
    const char = css.charAt(index);
    // An escaped character is part of a name, such as the class `before\:content-\[\'x\'\]`. Its quote does not open a string.
    if (char === '\\') {
      out += css.slice(index, index + 2);
      index += 2;
      continue;
    }
    if (char === '"' || char === "'") {
      let end = index + 1;
      while (end < css.length && css.charAt(end) !== char) end += css.charAt(end) === '\\' ? 2 : 1;
      out += css.slice(index, end + 1);
      index = end + 1;
      continue;
    }
    if (css.startsWith('/*', index)) {
      const end = css.indexOf('*/', index + 2);
      index = end === -1 ? css.length : end + 2;
      continue;
    }
    if (css.startsWith('@layer', index)) {
      const statementEnd = css.indexOf(';', index);
      const blockStart = css.indexOf('{', index);
      if (statementEnd !== -1 && (blockStart === -1 || statementEnd < blockStart)) {
        // `@layer a, b;` only names layers. It goes.
        index = statementEnd + 1;
        continue;
      }
      if (blockStart !== -1) {
        opened.push(true);
        index = blockStart + 1;
        continue;
      }
    }
    if (char === '{') opened.push(false);
    if (char === '}') {
      if (opened.pop() === true) {
        index += 1;
        continue;
      }
    }
    out += char;
    index += 1;
  }
  return out.replace(/\n{3,}/g, '\n\n');
}

/** Throws when the stylesheet is not whole CSS: an unmatched brace, an open string or comment. The same parser site builds use. */
export function assertParses(css: string, name = 'The blocks stylesheet'): void {
  try {
    postcss.parse(css);
  } catch (problem) {
    throw new Error(`${name} is not valid CSS, so a site's build would refuse it: ${problem instanceof Error ? problem.message : String(problem)}`);
  }
}

/**
 * Compiles the blocks' one stylesheet to plain CSS, with Tailwind v4, without its page reset and without any brand.
 * Brand settings arrive separately, from the site's own `generate`, so one release serves every brand.
 * `extraSources` are folders of a company's own coded blocks, for the service to compile along with the product's.
 */
export async function blocksStylesheet(webSource: string, extraSources: readonly string[] = []): Promise<string> {
  const source = readFileSync(join(webSource, 'styles.css'), 'utf8')
    .replace('@import "tailwindcss";', '@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);')
    // The sample's brands and the folders of the sample company's own blocks are not part of a release.
    .replace(/^@import "[^"]*generated\/web\/(?:brands|sources)\.css";\n/gm, '');
  if (source.includes('generated/')) throw new Error('The blocks stylesheet still names a generated file. The release builder must be told about it.');
  // A company's own coded blocks write their classes the same way. Their folders are read too, when they are given.
  const withExtra = `${source}\n${extraSources.map(folder => `@source ${JSON.stringify(folder)};`).join('\n')}`;
  const compiler = await compile(withExtra, { base: webSource, onDependency: () => undefined });
  const scanner = new Scanner({ sources: compiler.sources.map(entry => ({ base: entry.base, pattern: entry.pattern, negated: entry.negated })) });
  const built = compiler.build(scanner.scan());
  const css = withoutLayers(optimize(built, { minify: false }).code);
  assertParses(css);
  return css;
}

/**
 * The blocks' look as a Tailwind v4 preset: the `ir-` theme names, the utilities and the animations, with no brand in it.
 *
 * A site's own coded blocks write classes such as `gap-ir-4` or `bg-ir-surface`. The release's `blocks.css` holds only the
 * classes the product's own blocks use, so the site's build makes the rest, with this file. Every utility here still reads a
 * brand setting (`var(--space-4)`), so a site's blocks take their looks from brand settings and no value is typed anywhere.
 * It is the same text the product's own stylesheet is built from, so a name means the same in both.
 */
export function tailwindPreset(webSource: string): string {
  const source = readFileSync(join(webSource, 'styles.css'), 'utf8');
  const preset = source
    // What the product itself needs and a site brings its own: Tailwind, the brand stylesheets, and where to look for classes.
    .replace(/^@import "[^"]*";\n/gm, '')
    .replace(/^@source "[^"]*";\n/gm, '')
    .replace(/^\/\* The blocks write their utility classes[^\n]*\n/m, '')
    .replace(/^\/\* Blocks registered from outside[^\n]*\n/m, '')
    .replace(/^\/\*\n \* The one stylesheet for the web blocks\.[\s\S]*?\*\/\n/, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimStart();
  if (preset.includes('generated/') || /^@import/m.test(preset)) throw new Error('The Tailwind preset still names a file of the product. The release builder must be told about it.');
  return preset;
}
