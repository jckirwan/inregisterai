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
const SCOPES = ['[data-ir-atom]', '[data-ir-page]', 'ir-wordmark'];

describe('the atoms stylesheet is written so a host page is not tested against it', () => {
  test("a rule for every element needs one thing above it: the atoms' mark, a page, or a company's own block", () => {
    for (const scope of SCOPES) {
      expect(selectors).toContain(`:where(${scope}) *${noReset}`);
      expect(selectors).toContain(`:where(${scope})${noReset}::before`);
      expect(selectors).toContain(`:where(${scope}) button${noReset}`);
      expect(selectors).toContain(`:where(${scope}) *${noReset}::placeholder`);
    }
    expect(selectors.filter(one => one.includes('ir-button') || one.includes('ir-card'))).toEqual([]);
  });

  test('a rule for a class keeps the class as its rightmost part', () => {
    expect(selectors).toContain('.ir\\:flex:where(&,& *)');
    expect(selectors).toContain('.ir\\:x>*:where(&,& *)');
  });

  test('a class inside `:is()` alone is taken out of it, where the browser can see it', () => {
    expect(selectors).toContain('.ir\\:y>*:last-child:where(&,& *)');
    expect(selectors).toContain(':is(.ir\\:z,.ir\\:w) p:where(&,& *)');
  });

  test('the reset stays off what is inside an element marked for it, and the classes do not', () => {
    expect(selectors.filter(one => one.includes('.ir\\:') && one.includes(NO_RESET_ATTRIBUTE))).toEqual([]);
  });

  test("the atoms that mark themselves are the product's coded atoms and the page element", () => {
    const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
    expect([...OWN_ELEMENTS].sort()).toEqual([...productBlocks(definition).map(card => `ir-${card.name}`), 'ir-page'].sort());
  });
});
