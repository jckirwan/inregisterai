/**
 * The atoms stylesheet is written in fewer bytes after it is scoped (`folded`): what neighbouring rules start with is written
 * once, and what no supported browser reads is left out. Every rule keeps its place, matches the same and weighs the same.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { folded, scopedToBlocks, withShortNames, withoutUnplayed } from '../src/css.ts';

const of = (css: string): string => folded(scopedToBlocks(css, ['ir-button'], '1.0.0')).replace(/\s*\n\s*/g, '');

describe('neighbouring rules of one class', () => {
  test('are written inside the rule for the class', () => {
    expect(of('.ir\\:x{color:red}.ir\\:x:hover{color:blue}.ir\\:x[hidden]:before{color:green}')).toContain('.ir\\:x{color:red!important;&:hover{color:blue!important}&[hidden]:before{color:green!important}}');
  });

  test('with no rule for the class alone, sit in a rule that declares nothing', () => {
    expect(of('.ir\\:x:hover{color:red}.ir\\:x:focus{color:blue}')).toContain('.ir\\:x{&:hover{color:red!important}&:focus{color:blue!important}}');
  });

  test('that reach another element are written inside it too', () => {
    expect(of('.ir\\:x>a{color:red}.ir\\:x button:hover{color:blue}')).toContain('.ir\\:x{&>a{color:red!important}& button:hover{color:blue!important}}');
    expect(of('.ir\\:x{color:red}.ir\\:x>a{color:blue}')).toContain('.ir\\:x{color:red!important;&>a{color:blue!important}}');
  });

  test('share as long a start as they have, and again inside it', () => {
    expect(of('.ir\\:x>button:hover{color:red}.ir\\:x>button:focus{color:blue}.ir\\:x>a{color:green}')).toContain('.ir\\:x{&>button{&:hover{color:red!important}&:focus{color:blue!important}}&>a{color:green!important}}');
  });

  test('for one pseudo-element of the reset sit inside its list of scopes', () => {
    expect(of('::placeholder{color:red}::file-selector-button{color:blue}')).toMatch(/\{&::placeholder\{color:red!important\}&::file-selector-button\{color:blue!important\}\}/);
  });

  test('with the same declarations say them once, unless a rule between writes the same kind of property', () => {
    expect(of('.ir\\:x{top:0}.ir\\:y{color:red}.ir\\:z{top:0}')).toContain('.ir\\:x,.ir\\:z{top:0}');
    const kept = of('.ir\\:x{margin-left:0}.ir\\:y{margin:1px}.ir\\:z{margin-left:0}');
    expect(kept).toContain('.ir\\:z{margin-left:0!important}');
    expect(kept).not.toContain('.ir\\:x,');
    expect(kept).not.toContain(',.ir\\:z');
  });

  test('keep a list as a list, with each selector inside', () => {
    expect(of('.ir\\:x{color:red}.ir\\:x:hover,.ir\\:x:focus{color:blue}')).toContain('.ir\\:x{color:red!important;&:hover,&:focus{color:blue!important}}');
    expect(of('.ir\\:x{color:red}.ir\\:x:hover,.ir\\:y:hover{color:blue}')).toContain('.ir\\:x{color:red!important}.ir\\:x:hover,.ir\\:y:hover{color:blue!important}');
  });

  test('are folded only as neighbours, so no rule moves past another', () => {
    expect(of('.ir\\:x{color:red}.ir\\:y{color:blue}.ir\\:x:hover{color:green}')).toContain('.ir\\:x{color:red!important}.ir\\:y{color:blue!important}.ir\\:x:hover{color:green!important}');
  });

  test('take their media rules with them, and a test said twice in a row is said once', () => {
    expect(of('.ir\\:x{color:red}@media print{.ir\\:x{color:blue}}@media print{.ir\\:x:hover{color:green}}')).toContain('.ir\\:x{color:red!important;@media print{&{color:blue!important}&:hover{color:green!important}}}');
    expect(of('@media print{.ir\\:x{color:red}}@media print{.ir\\:y{color:blue}}')).toContain('@media print{.ir\\:x{color:red!important}.ir\\:y{color:blue!important}}');
  });
});

describe('a Tailwind name', () => {
  test('that is read and never set is written as its fallback', () => {
    const css = of('@property --tw-ordinal{syntax:"*";inherits:false}@property --tw-numeric-spacing{syntax:"*";inherits:false}.ir\\:x{--tw-numeric-spacing:tabular-nums;font-variant-numeric:var(--tw-ordinal, ) var(--tw-numeric-spacing, )}');
    expect(css).toContain('font-variant-numeric:var(--ir_numeric-spacing, )!important');
    expect(css).not.toContain('--ir_ordinal');
  });
});

describe('what no supported browser reads', () => {
  test('is left out: the stand-in for @property, and the value before a color-mix()', () => {
    const css = of('@supports (((-webkit-hyphens:none)) and (not (margin-trim:block))) or ((-moz-orient:inline) and (not (color:rgb(from red r g b)))){*{--ir-m:1}}.ir\\:x{color:red;width:1px}@supports (color:color-mix(in lab, red, red)){.ir\\:x{color:color-mix(in oklab,red 50%,transparent)}}');
    expect(css).not.toContain('@supports');
    expect(css).not.toContain('--ir-m');
    expect(css).toContain('.ir\\:x{width:1px;&{color:color-mix(in oklab,red 50%,transparent)!important}}');
  });

  test('a test a supported browser can fail stays', () => {
    expect(of('@supports (field-sizing:content){.ir\\:x{resize:none}}')).toContain('@supports (field-sizing:content)');
  });

  test("a Tailwind name nothing reads goes, with its @property; one that is read stays", () => {
    const css = of('@property --tw-leading{syntax:"*";inherits:false}@property --tw-shadow{syntax:"*";inherits:false}.ir\\:x{--tw-leading:2;line-height:2}.ir\\:y{--tw-shadow:0 0 red;box-shadow:var(--tw-shadow)}');
    expect(css).not.toContain('--ir_leading');
    expect(css).toContain('@property --ir_shadow');
    expect(css).toContain('--ir_shadow:0 0 red');
  });
});

describe('a name only the sheet says (0284)', () => {
  test('is written short, the same wherever it is said, and a name an atom or a brand writes stays', () => {
    expect(withShortNames('@property --ir_shadow{}.a{--ir--was-text:red;--ir-gap:1px;box-shadow:var(--ir_shadow)}.b{color:var(--ir--was-text,var(--ir-gap))}')).toBe(
      '@property --ir_0{}.a{--ir_1:red;--ir-gap:1px;box-shadow:var(--ir_0)}.b{color:var(--ir_1,var(--ir-gap))}',
    );
  });

  test('is said by nothing else in the repository, and is set in the sheet', () => {
    const root = join(import.meta.dir, '..', '..', '..');
    const sheet = readFileSync(join(root, 'packages', 'web', 'src', 'styles.css'), 'utf8');
    const own = [...new Set(sheet.match(/--ir--[\w-]+/g) ?? [])];
    expect(own.length).toBeGreaterThan(20);
    expect(own.filter(name => !new RegExp(`${name}\\s*:`).test(sheet))).toEqual([]);
    // A script writes some names from parts, so the name with one dash is looked for too: an atom that writes it means this one.
    const files = ['packages/*/src/**/*.ts', 'registered/**/*.ts', 'definition/**/*.json', 'recipes/**/*.json'].flatMap(pattern => [...new Bun.Glob(pattern).scanSync(root)]).filter(file => !file.startsWith('packages/release/src/css'));
    const said = files.map(file => readFileSync(join(root, file), 'utf8')).join('\n');
    const words = new Set(said.match(/--ir-[\w-]+/g));
    // What the saved HTML was recorded with is a list of older drawings, not a writer.
    expect(own.filter(name => words.has(name) || words.has(name.replace('--ir--', '--ir-')))).toEqual([]);
  });
});

describe('an animation (0284)', () => {
  const css = ':root{--ir-spring:linear(0,1)}@property --ir-m{syntax:"<number>";inherits:true;initial-value:1}@keyframes ir-morph{to{--ir-m:1}}@keyframes ir-turn{to{rotate:1turn}}@keyframes spin{to{rotate:1turn}}.ir\\:x{animation:ir-turn 1s}';
  test('nothing plays is left out, with the settings only it had', () => {
    expect(withoutUnplayed(css, '')).toBe('@keyframes ir-turn{to{rotate:1turn}}@keyframes spin{to{rotate:1turn}}.ir\\:x{animation:ir-turn 1s}');
  });

  test("an atom's own script plays stays", () => {
    expect(withoutUnplayed(css, "this.style.animation = 'ir-morph 1s var(--ir-spring) both'")).toBe(css);
  });
});

test('a declaration said twice in one rule is said once, in its later place', () => {
  expect(of('.ir\\:x{-webkit-text-decoration:none;color:red;-webkit-text-decoration:none}')).toContain('.ir\\:x{color:red!important;-webkit-text-decoration:none!important}');
});
