import { afterAll, beforeAll, expect, test } from 'bun:test';
import { chromium } from '../../../tools/browser/playwright.ts';
import cases from '../../generate/src/saved-html-cases.json';
import { savedHtmlProblem } from '../src/saved-html.ts';
import type { SavedHtml, SavedHtmlRules } from '../src/saved-html.ts';

/**
 * The check reads HTML by itself, so what it lets through must be what a browser reads (0170). Good HTML is changed at random, thousands of
 * times. For each one that passes, Chromium's own tree is held to the tags as they are written.
 */
const TRIES = 60_000;
const PIECES = /<style>[^<]*<\/style>|<\/?[a-z][a-z0-9-]*(?: [A-Za-z][A-Za-z0-9:-]*="[^"]*")*>|[^<]+|</g;
const EXTRA = [
  '<style>', '</style>', '<textarea>', '</textarea>', '<svg>', '</svg>', '<table>', '</table>', '<tr>', '<td>', '</p>', '<p>', '</a>', '<!--', '-->', '<!', '>', '"', '<', '/', ' ', '&lt;', '&#60;',
  '<li>', '</li>', '<ul>', '</ul>', '<ol>', '<li>x</li>', '<ul><li>x</li></ul>', '<ir-text data-ir-made="0">', '</ir-text>', '<ir-overlay data-ir-made="0">', '</ir-overlay>', '<ir-rich-text data-ir-made="0">', '</ir-rich-text>', '<div>', '</div>', '<h4>', '<option>', '<label>', '<form>', '<legend>', '<summary>',
  '<path>', '</path>', '<g>', '</g>', '<circle>', '</circle>', '<path>x</path>', '<path><ir-text data-ir-made="0"><p></p></ir-text></path>', '<g><path></path></g>',
  '<img src=x onerror=x()>', '"><img src=x onerror=x()>', '<button aria-label="</style><img src=x onerror=x()>">', '<button aria-label="</textarea><img src=x onerror=x()>">', '<select><option>', '</option></select>', '<br>', '\n', '\u0000', '\u200b',
];
/** What someone would put in a drawing: a browser takes a paragraph out of it, and leaves an element it does not know. */
const IN_SHAPES = ['<ir-text data-ir-made="0"><p></p></ir-text>', '<ir-text data-ir-made="0"></ir-text>', '<path><ir-text data-ir-made="0"><p></p></ir-text></path>', '<g><path></path></g>', '<g><ir-text data-ir-made="0"><p></p></ir-text></g>', '<p></p>', '<path></path>', 'Close'];

let seed = 7;
const any = (below: number): number => {
  seed = (seed * 48271) % 2147483647;
  return seed % below;
};
const pick = <T>(list: readonly T[]): T => list[any(list.length)] as T;

/** The elements and their attributes' names as they are written, each with how deep it stands. */
function treeOf(html: string): string[] {
  const empty = ['br', 'col', 'hr', 'img', 'input', 'source', 'track', 'wbr'];
  const tree: string[] = [];
  let depth = 0;
  for (const [, closes, tag = '', attributes = '', ends] of html.matchAll(/<style>[^<]*<\/style>|<(\/)?([a-z][a-z0-9-]*)((?: [A-Za-z][A-Za-z0-9:-]*="[^"]*")*)(>)/g)) {
    if (ends === undefined) tree.push(`${depth} style `);
    else if (closes !== undefined) depth -= 1;
    else {
      tree.push(`${depth} ${tag} ${[...attributes.matchAll(/ ([A-Za-z][A-Za-z0-9:-]*)="[^"]*"/g)].map(([, name]) => name).join(' ')}`);
      if (!empty.includes(tag)) depth += 1;
    }
  }
  return tree;
}

let browser: Awaited<ReturnType<typeof chromium.launch>>;
beforeAll(async () => {
  browser = await chromium.launch();
}, 60_000);
afterAll(async () => {
  await browser.close();
});

test('what passes is read by a browser as the check read it, however it was changed', async () => {
  const good = cases.cases.filter(one => one.passes);
  const pool = good.flatMap(one => one.html.match(PIECES) ?? []);
  const passed = new Map<string, string[]>(good.map(one => [one.html, treeOf(one.html)]));
  const ask = (one: (typeof good)[number], pieces: readonly string[]): void => {
    // Numbered again, as whoever wants to be let through would do.
    let made = 0;
    const html = pieces.join('').replace(/ data-ir-made="\d+"/g, () => ` data-ir-made="${made++}"`);
    if (savedHtmlProblem({ html, block: one.block as unknown as SavedHtml['block'], language: cases.language, rules: cases.rules as unknown as SavedHtmlRules, words: cases.words }) === undefined) passed.set(html, treeOf(html));
  };
  // Chance seldom puts a whole element in a shape, so each is put in and after every shape there is.
  for (const one of good) {
    const pieces = one.html.match(PIECES) ?? [];
    pieces.forEach((piece, at) => {
      if (/^<\/?(?:svg|path|circle|line|rect|g)[ >]/.test(piece)) for (const more of IN_SHAPES) ask(one, pieces.toSpliced(at + 1, 0, more));
    });
  }
  for (let tried = 0; tried < TRIES; tried += 1) {
    const one = pick(good);
    const pieces = one.html.match(PIECES) ?? [];
    for (let changes = 1 + any(3); changes > 0; changes -= 1) {
      const at = any(pieces.length);
      const kind = any(6);
      if (kind === 0) pieces.splice(at, 1);
      else if (kind === 1) pieces.splice(at, 0, pick(pool));
      else if (kind === 2) pieces.splice(at, 0, pick(EXTRA));
      else if (kind === 3) pieces.splice(at, 0, pieces[any(pieces.length)] as string);
      else if (kind === 4) pieces.splice(at, 0, ...pieces.slice(any(pieces.length)).slice(0, 1 + any(8)));
      else {
        const text = pieces[at] as string;
        const cut = any(text.length + 1);
        pieces[at] = text.slice(0, cut) + pick(EXTRA) + text.slice(cut);
      }
    }
    ask(one, pieces);
  }
  // Too few would prove nothing.
  expect(passed.size).toBeGreaterThan(300);
  const page = await browser.newPage();
  const differ = await page.evaluate(all => {
    const read = (html: string): string[] => {
      // As a whole page is read, not as `innerHTML` is. Nothing in it runs.
      const page = new DOMParser().parseFromString(`<!doctype html><body>${html}</body>`, 'text/html');
      const tree: string[] = [];
      const walk = (element: Element, depth: number): void => {
        for (const child of element.children) {
          tree.push(`${depth} ${child.localName} ${child.getAttributeNames().join(' ')}`);
          walk(child, depth + 1);
        }
      };
      walk(page.body, 0);
      if (page.head.children.length > 0) tree.push('something in the head');
      return tree;
    };
    return all.filter(([html, tree]) => read(html).join('\n') !== tree.join('\n')).map(([html, tree]) => ({ html: html.slice(0, 3000), was: tree.length, is: read(html).length }));
  }, [...passed]);
  await page.close();
  expect(differ.slice(0, 2)).toEqual([]);
}, 180_000);
