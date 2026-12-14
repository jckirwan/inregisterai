import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { PAPER, expandNode, loadDefinition, printDefault, printOverrides, printTokens, resolveToken, shortenNode } from '@inregister/definition';
import { find, formatFound } from '../src/find.ts';
import { phoneFiles } from '../src/phones.ts';
import { printStylesheet } from '../src/print.ts';
import { brandStylesheet, sharedList } from '../src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

describe('which blocks are on paper (0032)', () => {
  test('a card says it: controls, navigation and overlays are hidden, content prints', () => {
    for (const name of ['button', 'icon-button', 'close-button', 'text-field', 'navbar', 'drawer', 'dialog', 'skip-link']) expect(printDefault(SAMPLE, name)).toBe('hidden');
    for (const name of ['text', 'heading', 'link', 'image', 'card', 'table', 'rich-text']) expect(printDefault(SAMPLE, name)).toBe('prints');
  });

  test('a coded block that says nothing follows its atoms: made only from hidden blocks, it is hidden', () => {
    // The menu, segmented and combobox are compositions now (0053), and say hidden on their cards, as the dialog does.
    expect(SAMPLE.entries['combobox']?.print).toBe('hidden');
    expect(printDefault(SAMPLE, 'combobox')).toBe('hidden');
    // Made from a picture and buttons: the picture prints, so the block does.
    expect(printDefault(SAMPLE, 'lightbox')).toBe('prints');
  });

  test('the shared list, find and the block reference say it', () => {
    const list = sharedList(SAMPLE);
    expect(list.entries.find(entry => entry.name === 'menu')?.print).toBe('hidden');
    expect(list.entries.find(entry => entry.name === 'text')?.print).toBe('prints');
    const found = find(list, 'drawer');
    expect(found.found[0]?.print).toBe('hidden');
    expect(formatFound(found)).toContain('on paper:    hidden in print (a use may say print: show, hide or only)');
  });

  test('a use says print in the shorthand, and it is written back the same', () => {
    const problems: string[] = [];
    const node = expandNode({ text: { text: '#hello', print: 'only' } }, SAMPLE.entries as never, problems, 'test');
    expect(problems).toEqual([]);
    expect(node.print).toBe('only');
    expect(node.props).toBeUndefined();
    expect(shortenNode(node, SAMPLE.entries as never)).toEqual({ text: { text: '#hello', print: 'only' } });
  });
});

describe('paper and ink (0032)', () => {
  test('surfaces print on white, words in the ink, edges in the line ink, data colours in their print value', () => {
    const over = printOverrides(SAMPLE);
    expect(over['--color-surface']).toBe(PAPER);
    expect(over['--color-raised']).toBe(PAPER);
    expect(over['--color-text']).toBe('var(--print-ink)');
    expect(over['--color-muted']).toBe('var(--print-muted)');
    expect(over['--color-action']).toBe('var(--print-action)');
    expect(over['--field-line']).toBe('var(--print-line)');
    expect(over['--data-1']).toBe('var(--print-data-1)');
    expect(over['--text-body']).toBe('var(--print-text-size)');
  });

  test('a dark brand prints dark on white', () => {
    const c = SAMPLE.brands['c'] ?? {};
    const paper = printTokens(SAMPLE, c);
    expect(resolveToken('--color-surface', paper, SAMPLE.sharedTokens)).toBe(PAPER);
    expect(resolveToken('--color-text', paper, SAMPLE.sharedTokens)).toBe('#000000');
    expect(resolveToken('--data-1', paper, SAMPLE.sharedTokens)).toBe('#275DA7');
  });

  test('the brand stylesheet carries print: inks in each brand, margins, what is hidden, the three use values and link addresses', () => {
    const css = brandStylesheet(SAMPLE);
    expect(css).toContain(printStylesheet(SAMPLE));
    const print = printStylesheet(SAMPLE);
    expect(print).toContain('@media print {');
    expect(print).toContain('[data-brand="c"]');
    expect(print).toContain('--color-text: var(--print-ink);');
    expect(print).toContain('@page { margin: 18mm; }');
    expect(print).toMatch(/:is\([^)]*ir-button[^)]*ir-menu[^)]*\):not\(\[data-ir-print="show"\], \[data-ir-print="only"\]\)\{display:none!important\}/);
    expect(print).toContain('[data-ir-print="hide"]{display:none!important}');
    expect(print).toContain(':is([data-ir-print="show"], [data-ir-print="only"]) > dialog{display:block!important;position:static!important;');
    expect(print).toContain('a[href]:not([href^="#"])::after{content:" (" attr(href) ")";');
    expect(print).toContain('@media not print {\n@layer inregister {\n[data-ir-print="only"]{display:none!important}');
    // The text block prints, so it is never in the hidden list.
    expect(print).not.toMatch(/ir-text[,)]/);
  });

  test('a phone takes no print values', () => {
    for (const file of phoneFiles(SAMPLE)) expect(typeof file.content === 'string' ? file.content : '').not.toContain('print');
  });
});
