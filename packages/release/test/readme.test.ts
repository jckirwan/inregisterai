import { describe, expect, test } from 'bun:test';
import { readme } from '../src/readme.ts';

/** The README's words with every path and code span taken out, so only what a person reads is left. */
const words = (text: string): string => text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');

describe('the README a release carries says atoms (0066, #298)', () => {
  const text = readme(70);

  test('counts atoms, and names the folder the cards are really in', () => {
    expect(text).toContain('the web runtime, 70 atoms, and the check');
    expect(text).toContain('`library/atoms/`');
    expect(text).not.toContain('library/blocks/');
  });

  test('says atom where it means an atom, while the paths a site imports keep their names', () => {
    // A block is a composition (0066): it is never coded, never in the library, and never in the stylesheet.
    const said = words(text);
    for (const old of ['blocks, and the check', 'One block each', 'every block', 'same blocks', "blocks' cards", "blocks' rules", 'blocks are custom elements', "library's blocks", 'placed blocks.', 'composite']) expect(said).not.toContain(old);
    expect(text).toContain('`web/blocks/<name>.js`');
    expect(text).toContain('src/inregister/web/blocks.js');
  });
});
