/**
 * How the atoms stylesheet's rules are written (issue 351, record 0076). A browser tests a rule against an element when the
 * rule's rightmost part could be that element's. So that part is a class, an attribute or an element name, and the list of
 * the atoms' elements is never an ancestor a browser has to walk up for every element of a host's page.
 * `bun run sheet-cost` measures what this buys in a real browser.
 */
import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import postcss from 'postcss';
import { loadDefinition } from '../../definition/src/index.ts';
import { OWN_ELEMENTS } from '../../web/src/atoms.ts';
import { NO_RESET_ATTRIBUTE, scopedToBlocks } from '../src/css.ts';
import { productBlocks } from '../src/library.ts';

const sheet = scopedToBlocks('*,::after,::before{margin:0}button{color:red}::placeholder{opacity:1}[hidden]{display:none!important}.ir\\:flex{display:flex}.ir\\:x>*{color:blue}:is(.ir\\:y>*):last-child{color:red}:is(.ir\\:z,.ir\\:w) p{color:red}', ['ir-button', 'ir-card', 'ir-wordmark'], '1.0.0');
const selectors: string[] = [];
postcss.parse(sheet).walkRules(rule => void selectors.push(...rule.selectors.map(one => one.trim())));
const noReset = `:not(:where([${NO_RESET_ATTRIBUTE}] *))`;
const notInAnAtom = ':not(:where([data-ir-atom] *))';
const notInEither = `:not(:where([data-ir-atom] *,[${NO_RESET_ATTRIBUTE}] *))`;
const marked = ':where([data-ir-atom],[data-ir-atom] *,&,& *)';
const SCOPES = ['[data-ir-atom]', '[data-ir-page]', 'ir-wordmark'];

describe('the atoms stylesheet is written so a host page is not tested against it', () => {
  test("a rule for every element needs one thing above it: the atoms' mark, a page, or a company's own block", () => {
    for (const scope of SCOPES) {
      // What is inside an atom is reached by the mark, so every other selector leaves it out rather than climb from it too (issue 364).
      const rest = scope === '[data-ir-atom]' ? noReset : notInEither;
      expect(selectors).toContain(`:where(${scope}) *${rest}`);
      // The scope element for any element is asked about one mark at a time: a browser passes over that at once.
      expect(selectors).toContain(`:where(${scope})${notInEither}::before`);
      expect(selectors).toContain(`:where(${scope}) button${rest}`);
      expect(selectors).toContain(`:where(${scope}) *${rest}::placeholder`);
    }
    expect(selectors.filter(one => one.includes('ir-button') || one.includes('ir-card'))).toEqual([]);
  });

  test('a rule for an element name says all the scopes once for the scope element itself', () => {
    expect(selectors).toContain(`button:where(${SCOPES.join(',')})${notInEither}`);
    expect(selectors.filter(one => one.startsWith('button:where('))).toHaveLength(1);
  });

  test("a rule for a class of the product's own keeps the class as its rightmost part, and says no mark (0219)", () => {
    expect(selectors).toContain('.ir\\:flex');
    expect(selectors).toContain('.ir\\:x>*');
  });

  test("a rule that names one of the product's own elements is written once, with no mark, as one for its classes is", () => {
    const written: string[] = [];
    postcss.parse(scopedToBlocks('ir-text-field[look=x]>label{color:red}:is(ir-select,ir-row)[look=y]{color:blue}p:not(ir-row>p){color:green}', ['ir-wordmark'])).walkRules(rule => void written.push(...rule.selectors.map(one => one.trim())));
    expect(written).toContain('ir-text-field[look=x]>label');
    expect(written.filter(one => one.includes('look='))).toHaveLength(2);
    // Named only to be left out, so it is still a rule for any page's `p`, and keeps its marks.
    expect(written.filter(one => one.startsWith('p:not(') && !one.includes(':where('))).toEqual([]);
  });

  test('a class inside `:is()` alone is taken out of it, where the browser can see it', () => {
    expect(selectors).toContain('.ir\\:y>*:last-child');
    expect(selectors).toContain(':is(.ir\\:z,.ir\\:w) p');
  });

  test("a class that is not the product's keeps the mark, and so does one named only to be left out", () => {
    const other: string[] = [];
    postcss.parse(scopedToBlocks('.own{top:0}p.x:not(.ir\\:y){top:1px}', ['ir-wordmark'], '1.0.0')).walkRules(rule => void other.push(...rule.selectors));
    expect(other).toContain(`.own${marked}`);
    expect(other).toContain(`p.x:not(.ir\\:y)${marked}`);
  });

  test('the reset stays off what is inside an element marked for it, and the classes do not', () => {
    const reset = selectors.filter(one => /(?:^|[ >])(?:button|\*|\[hidden\])?:where\(\[data-ir-atom\]\)|^:where\(\[data-ir-atom\]\) /.test(one) && !one.includes('.ir\\:') && one !== ':where([data-ir-atom])');
    expect(reset.length).toBeGreaterThan(0);
    expect(reset.filter(one => !one.includes(`[${NO_RESET_ATTRIBUTE}] *`))).toEqual([]);
    expect(selectors.filter(one => one.includes('.ir\\:') && one.includes(NO_RESET_ATTRIBUTE))).toEqual([]);
  });

  test("the atoms that mark themselves are the product's coded atoms and the page element", () => {
    const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
    expect([...OWN_ELEMENTS].sort()).toEqual([...productBlocks(definition).map(card => `ir-${card.name}`), 'ir-page'].sort());
  });
});
