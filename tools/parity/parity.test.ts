/**
 * What `bun run parity` leans on, without a browser: how two pictures and two keyboard walks are compared, and that every
 * figure a recipe gives is one the run measures again. The measuring itself is the run (.github/workflows/parity.yml).
 */
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { behaviourDifferences, moved, rolesOf, settled, trimmed, visualDifference } from './compare.ts';
import type { Figures, Picture } from './compare.ts';
import { PAIRS } from './pairs.ts';
import { declarations, hashOf, verified } from './pinned.ts';
import { inside, partsOf } from './served.ts';

const RECIPES = join(import.meta.dir, '..', '..', 'recipes');
const pinned = JSON.parse(readFileSync(join(import.meta.dir, 'kit', 'shadcn.json'), 'utf8')) as { readonly style: string; readonly base: string; readonly components: readonly string[]; readonly hashes: Readonly<Record<string, string>> };

interface Match { readonly library: string; readonly component?: string; readonly page?: string; readonly parity: Figures | null; readonly reason?: string; readonly screenshots?: Readonly<Record<string, string>> }
interface Recipe { readonly name: string; readonly kind?: string; readonly matches: readonly Match[]; readonly parity: { readonly visual: number; readonly behaviourDiffs: number } | null; readonly reason?: string }
const recipes = readdirSync(RECIPES).filter(name => existsSync(join(RECIPES, name, 'recipe.json'))).map(name => JSON.parse(readFileSync(join(RECIPES, name, 'recipe.json'), 'utf8')) as Recipe)
  // An API or sign-in recipe names libraries of code. It draws nothing, so its matches have no figure, and it says why itself.
  .filter(recipe => recipe.kind !== 'api' && recipe.kind !== 'sign-in');
const matches = recipes.flatMap(recipe => recipe.matches.map(match => ({ recipe: recipe.name, match })));

/** A white picture with a box of one colour in it. */
function box(width: number, height: number, at: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, colour: readonly [number, number, number]): Picture {
  const data = new Uint8Array(width * height * 4).fill(255);
  for (let y = at.y; y < at.y + at.h; y += 1) for (let x = at.x; x < at.x + at.w; x += 1) data.set([...colour, 255], (y * width + x) * 4);
  return { width, height, data };
}

describe('two pictures', () => {
  const black = [0, 0, 0] as const;

  test('the same thing drawn in another place is no difference', () => {
    expect(visualDifference(box(20, 20, { x: 2, y: 2, w: 4, h: 4 }, black), box(30, 12, { x: 9, y: 5, w: 4, h: 4 }, black))).toBe(0);
  });

  test('the figure is the share of what is drawn, not of the empty page', () => {
    // Four wide beside eight wide: half of what either draws is only in one.
    expect(visualDifference(box(100, 100, { x: 0, y: 0, w: 4, h: 4 }, black), box(100, 100, { x: 0, y: 0, w: 8, h: 4 }, black))).toBe(50);
  });

  test('another colour of the same lightness is seen, and a shade nobody sees is not', () => {
    const at = { x: 1, y: 1, w: 5, h: 5 };
    expect(visualDifference(box(12, 12, at, [255, 0, 0]), box(12, 12, at, [0, 130, 0]))).toBe(100);
    expect(visualDifference(box(12, 12, at, [100, 100, 100]), box(12, 12, at, [106, 106, 106]))).toBe(0);
  });

  test('a window over a wide backdrop is measured by the window', () => {
    const over = (x: number): Picture => {
      const grey = box(60, 60, { x: 0, y: 0, w: 60, h: 60 }, [229, 229, 229]);
      for (let at = 0; at < 100; at += 1) grey.data.set([0, 0, 0, 255], ((10 + Math.floor(at / 10)) * 60 + x + (at % 10)) * 4);
      return grey;
    };
    expect(visualDifference(over(5), over(30))).toBe(0);
    expect(visualDifference(over(5), box(60, 60, { x: 0, y: 0, w: 10, h: 5 }, black))).toBe(50);
  });

  test('an empty picture trims to nothing, and one against another is no difference', () => {
    const empty = box(6, 6, { x: 0, y: 0, w: 0, h: 0 }, black);
    expect(trimmed(empty).width).toBe(0);
    expect(visualDifference(empty, empty)).toBe(0);
    expect(visualDifference(empty, box(6, 6, { x: 0, y: 0, w: 2, h: 2 }, black))).toBe(100);
  });
});

describe('two keyboard walks', () => {
  test('roles are read with their states, and without names', () => {
    expect(rolesOf('- main:\n  - button "Save \\"it\\"" [expanded] [ref=e3]\n  - heading "Plans" [level=2]\n  - text: Hello\n  - checkbox "News" [checked] [active]')).toEqual(['button [expanded]', 'checkbox [checked]', 'heading', 'main']);
  });

  test('a difference that lasts is counted once, and one role too few is seen', () => {
    const step = (key: string, focus: string, roles: string[]) => ({ key, focus, roles });
    const theirs = [step('Tab', 'button', ['button', 'button']), step('Enter', 'button', ['button', 'button'])];
    expect(behaviourDifferences(theirs, theirs)).toEqual([]);
    expect(behaviourDifferences(theirs, [step('Tab', 'button', ['button']), step('Enter', 'button', ['button'])])).toEqual(['only theirs [button], only ours []']);
    expect(behaviourDifferences(theirs, [step('Tab', 'link', ['button', 'button']), step('Enter', 'button', ['button', 'button'])])).toEqual(['focus: theirs on button, ours on link']);
  });
});

describe('a page is measured once it holds still', () => {
  /** A look that gives these one after another, and says how many were taken. */
  const looks = (...given: string[]) => {
    const taken: string[] = [];
    return { taken, look: () => { const next = given[taken.length] ?? ''; taken.push(next); return Promise.resolve(next); } };
  };
  const same = (seen: string): string => seen;

  test('two looks alike are enough, and an odd one is looked past', async () => {
    const still = looks('a', 'a', 'b');
    expect(await settled('page', still.look, same)).toBe('a');
    expect(still.taken).toHaveLength(2);
    expect(await settled('page', looks('b', 'a', 'a').look, same)).toBe('a');
  });

  test('one that never holds still is refused, and named', async () => {
    const moving = looks('a', 'b', 'a', 'b', 'a', 'b', 'b');
    await expect(settled('mui-tabs, inregisterai', moving.look, same)).rejects.toThrow('mui-tabs, inregisterai: no two looks in a row were the same');
    expect(moving.taken).toHaveLength(6);
  });

  test('the browser draws each tile whole (#533)', () => {
    const run = readFileSync(join(import.meta.dir, 'run.ts'), 'utf8');
    expect(run).toContain("['--disable-partial-raster']");
    expect(run.match(/chromium\.launch\(.*\)/g)).toEqual(['chromium.launch({ args: STEADY })']);
  });
});

describe('a figure that moved', () => {
  const written = { visual: 5, visualOpen: 9, behaviourDiffs: 1 };

  test('a hair is let by, more is not, and a behaviour is counted to the last one', () => {
    expect(moved(written, { visual: 5.9, visualOpen: 8.2, behaviourDiffs: 1 })).toEqual([]);
    expect(moved(written, { visual: 6.2, visualOpen: 9, behaviourDiffs: 1 })).toEqual(['visual: the recipe says 5, measured 6.2']);
    expect(moved(written, { visual: 3, visualOpen: 9, behaviourDiffs: 0 })).toHaveLength(2);
    expect(moved(written, { visual: 5, behaviourDiffs: 1 })).toEqual(['visualOpen: the recipe says 9, measured nothing']);
  });
});

describe('every figure is measured again', () => {
  test('a match with a figure names a page the run draws, of its own library', () => {
    const lost = matches.filter(({ match }) => match.parity !== null && PAIRS[match.page ?? '']?.library !== match.library);
    expect(lost.map(({ recipe, match }) => `${recipe}: ${match.component}`)).toEqual([]);
  });

  test('a page has a figure in a recipe, or it would be drawn for nothing', () => {
    const named = new Set(matches.filter(({ match }) => match.parity !== null).map(({ match }) => match.page));
    expect(Object.keys(PAIRS).filter(name => !named.has(name))).toEqual([]);
  });

  test('a match or a recipe with nothing measured says why', () => {
    expect(matches.filter(({ match }) => match.parity === null && match.component !== undefined && (match.reason ?? '').trim() === '').map(({ recipe, match }) => `${recipe}: ${match.component}`)).toEqual([]);
    expect(recipes.filter(recipe => recipe.parity === null && (recipe.reason ?? '').trim() === '').map(recipe => recipe.name)).toEqual([]);
  });

  test("a recipe's own figure is the worst of its matches", () => {
    for (const recipe of recipes) {
      const seen = recipe.matches.flatMap(match => (match.parity === null ? [] : [match.parity]));
      const worst = seen.length === 0 ? null : { visual: Math.max(...seen.map(one => one.visual)), behaviourDiffs: Math.max(...seen.map(one => one.behaviourDiffs)) };
      expect({ name: recipe.name, parity: recipe.parity }).toEqual({ name: recipe.name, parity: worst });
    }
  });
});

describe('code that is fetched', () => {
  const path = 'styles/radix-nova/button.json';
  const body = '{"files":[]}';

  test('a file is used only when it is the pinned one', () => {
    expect(verified(path, body, { [path]: hashOf(body) })).toBe(body);
    expect(() => verified(path, `${body} `, { [path]: hashOf(body) })).toThrow('is not the file that was pinned');
  });

  test('a file nobody pinned is refused, such as a new dependency', () => {
    expect(() => verified('styles/radix-nova/other.json', body, { [path]: hashOf(body) })).toThrow('is not pinned');
    expect(() => verified('constructor', body, {})).toThrow('is not pinned');
  });

  test('every component and the colours are pinned here', () => {
    for (const name of pinned.components) expect(Object.keys(pinned.hashes)).toContain(`styles/${pinned.style}/${name}.json`);
    expect(Object.keys(pinned.hashes)).toContain(`colors/${pinned.base}.json`);
    for (const hash of Object.values(pinned.hashes)) expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  test('a theme value that could end its declaration is refused', () => {
    expect(declarations({ border: 'oklch(0.922 0 0)', radius: '0.625rem', input: 'oklch(1 0 0 / 15%)' })).toBe('--border: oklch(0.922 0 0); --radius: 0.625rem; --input: oklch(1 0 0 / 15%);');
    for (const value of ['red;}', '#fff;} body{color:red', 'oklch(1 0 0);}', 'url("x")', "'a'", '\\41', '@import', 'oklch(1 0 0)\n', '', 3]) expect(() => declarations({ border: value })).toThrow('not a plain colour or length');
    for (const name of ['a;b', 'A', '1a', 'a b', '']) expect(() => declarations({ [name]: '#fff' })).toThrow('not a plain one');
  });

  test('the job that runs it may only read, and holds no secret', () => {
    const job = readFileSync(join(RECIPES, '..', '.github', 'workflows', 'parity.yml'), 'utf8');
    expect(job).toContain('permissions:\n  contents: read\n\n');
    expect(job.match(/permissions:/g)).toHaveLength(1);
    expect(job).toContain('persist-credentials: false');
    expect(job).not.toMatch(/secrets\.|github\.token|pull_request_target|: write/);
  });
});

describe("the tool's own server", () => {
  const folder = join(import.meta.dir, 'out', 'release');
  /** The file an address means, as the server reads it: the browser's own tidying first, then the folder. */
  const asked = (path: string): string | null => {
    const parts = partsOf(new URL(path, 'http://127.0.0.1').pathname);
    return parts === null ? null : inside(folder, parts.slice(1));
  };

  test('a file inside the folder is found, however deep', () => {
    expect(asked('/release/web/index.js')).toBe(join(folder, 'web', 'index.js'));
    expect(asked('/release/web/..index.js')).toBe(join(folder, 'web', '..index.js'));
  });

  test('a way out of the folder is refused, also when it is written in escapes', () => {
    for (const path of ['/release/%2e%2e%2fpackage.json', '/release/web/%2e%2e%2f%2e%2e%2f%2e%2e%2fpackage.json', '/release/..%2f..%2f..%2frun.ts', '/release/%2e%2e%2frelease-old/a.js', '/release/']) expect(asked(path)).toBeNull();
    expect(inside(folder, ['..'])).toBeNull();
    expect(inside(folder, ['web', '..', '..', 'kit.json'])).toBeNull();
  });

  test('a backslash, a NUL and a broken escape are refused', () => {
    for (const path of ['/release/..%5c..%5cpackage.json', '/release/web%5cindex.js', '/release/a%00.js', '/release/%zz']) expect(asked(path)).toBeNull();
    expect(inside(folder, ['..\\..\\package.json'])).toBeNull();
    expect(inside(folder, ['a\0'])).toBeNull();
  });

  test('it answers this machine only', () => {
    const run = readFileSync(join(import.meta.dir, 'run.ts'), 'utf8');
    expect(run.match(/Bun\.serve\(/g)).toHaveLength(1);
    expect(run).toMatch(/Bun\.serve\(\{\s*(?:\/\/[^\n]*\n\s*)?hostname: '127\.0\.0\.1'/);
  });
});
