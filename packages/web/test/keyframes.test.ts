import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A keyframe that moves or sizes a box by its layout makes the browser restyle and lay out the page on every frame, even
 * on a page nobody is touching (#416, #417). Translate, scale, rotate and opacity do the same jobs without that cost.
 * Only the product's stylesheet needs this: a brand file holds settings only, and the check refuses a block in one.
 */
const SOURCE = join(import.meta.dir, '..', 'src');

/** Properties that change where a box is or how big it is, in their physical and logical names, or repaint it as it moves. */
const LAYOUT =
  /^(left|right|top|bottom|inset(-.+)?|(min-|max-)?(width|height|inline-size|block-size)|margin(-.+)?|padding(-.+)?|border(-.+)?-width|gap|row-gap|column-gap|flex(-basis|-grow|-shrink)?|grid(-.+)?|font(-size|-weight)?|line-height|letter-spacing|background-position(-x|-y)?)$/;

/**
 * A custom property in a keyframe keeps the animation on the main thread, so each one is listed here with its reason.
 * `--ir-m` drives the drift picture from scrolling (or once), so it costs nothing on a page at rest.
 */
const CUSTOM: Readonly<Record<string, string>> = { 'ir-morph': '--ir-m' };

/** Each `@keyframes` of a stylesheet, at any depth: its name and the properties its steps set. */
function keyframes(css: string): { name: string; properties: string[] }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...text.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)].map(found => {
    const start = found.index + found[0].length;
    let at = start;
    for (let depth = 1; depth > 0 && at < text.length; at += 1) {
      if (text[at] === '{') depth += 1;
      else if (text[at] === '}') depth -= 1;
    }
    const steps = [...text.slice(start, at - 1).matchAll(/\{([^}]*)\}/g)];
    const properties = steps.flatMap(step => [...(step[1] as string).matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].map(one => one[1] as string));
    return { name: found[1] as string, properties };
  });
}

/** What a stylesheet's keyframes animate that they must not. */
function refused(css: string): string[] {
  return keyframes(css).flatMap(({ name, properties }) =>
    [...new Set(properties)]
      .filter(property => (property.startsWith('--') ? CUSTOM[name] !== property : LAYOUT.test(property)))
      .map(property => `@keyframes ${name} animates ${property}`),
  );
}

describe('keyframes do not animate layout', () => {
  test('the guard sees a layout property and an unlisted custom property, and lets the compositor ones pass', () => {
    const css = '@media screen { @keyframes a { 0% { left: 0; opacity: 0 } to { margin-inline-start: 1px; translate: 100% 0 } } } @keyframes b { to { --x: 1; scale: 2; background-position-x: 0 } }';
    expect(refused(css)).toEqual(['@keyframes a animates left', '@keyframes a animates margin-inline-start', '@keyframes b animates --x', '@keyframes b animates background-position-x']);
  });

  test("none of the product's stylesheets does", () => {
    const sheets = [...new Bun.Glob('**/*.css').scanSync(SOURCE)];
    const all = sheets.map(sheet => readFileSync(join(SOURCE, sheet), 'utf8')).join('\n');
    expect(keyframes(all).map(one => one.name)).toContain('ir-flow-in');
    expect(refused(all)).toEqual([]);
  });
});

/** A utility such as `transition-[left]`, which moves a box by its layout while it plays (issue 423). */
const MOVED = /transition-\[[^\]]*\b(left|right|top|bottom|inset|width|height|margin|padding)\b[^\]]*\]/g;

describe("the atoms and a company's pictures do not transition layout", () => {
  test('none does', () => {
    const root = join(import.meta.dir, '..', '..', '..');
    const files = ['packages/web/src/**/*.ts', 'registered/**/*.ts'].flatMap(pattern => [...new Bun.Glob(pattern).scanSync(root)]);
    expect(files).toContain('registered/change-story/web.ts');
    expect(files.flatMap(file => (readFileSync(join(root, file), 'utf8').match(MOVED) ?? []).map(found => `${file}: ${found}`))).toEqual([]);
  });
});
