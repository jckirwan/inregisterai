import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import cases from '../../generate/src/saved-html-cases.json';
import { wordpressFiles } from '../../generate/src/wordpress.ts';
import { savedHtmlProblem } from '../src/saved-html.ts';
import { PLACEMENT } from '../src/saved-html.ts';
import type { SavedHtml, SavedHtmlRules, SavedPart } from '../src/saved-html.ts';

describe('saved HTML (0170)', () => {
  test('every composition offered to an editor is drawn within the list, in every language', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'saved-html.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as { blocks: number; languages: number; passed: number; refused: string[] };
    expect(run.exitCode).toBe(0);
    expect(seen.refused).toEqual([]);
    expect(seen.blocks).toBeGreaterThan(40);
    expect(seen.passed).toBe(seen.blocks * seen.languages * 2);
  }, 60_000);

  for (const one of cases.cases) {
    test(`${one.passes ? 'passes' : 'is refused'}: ${one.name}`, () => {
      const why = savedHtmlProblem({ html: one.html, block: one.block as unknown as SavedHtml['block'], language: cases.language, rules: cases.rules as unknown as SavedHtmlRules, words: cases.words as SavedHtml['words'] });
      expect(why === undefined).toBe(one.passes);
    });
  }

  test('what a browser reads by other rules is refused, even from a list that has it', () => {
    const [one] = cases.cases.filter(each => each.passes);
    const rules = cases.rules as unknown as SavedHtmlRules;
    for (const tag of ['script', 'title', 'noscript', 'template', 'iframe', 'math', 'xmp', 'plaintext', 'style']) {
      const listed = { ...rules, atoms: { ...rules.atoms, 'ir-heading': { ...rules.atoms['ir-heading'], [tag]: { attributes: { class: 'classes' }, classes: [] } } } };
      const html = (one?.html ?? '').replace('</h4>', `</h4><${tag} class=""></${tag}>`);
      expect(html).not.toBe(one?.html ?? '');
      expect(savedHtmlProblem({ html, block: one?.block as unknown as SavedHtml['block'], language: cases.language, rules: listed, words: cases.words })).toBeDefined();
    }
  });

  test('nothing listed runs, embeds, sends a form elsewhere or is a style a browser fetches with', () => {
    const files = new Map(wordpressFiles(loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'))).map(file => [file.path, String(file.content)]));
    const rules = JSON.parse(files.get('wordpress/saved-html.json') ?? '{}') as SavedHtmlRules;
    // In each of these a browser reads tags as text, or runs or fetches what is in it. A text area is the one there is, and the check lets no tag stand in it.
    const parts = Object.entries(rules.atoms).flatMap(([atom, tags]) => Object.entries(tags).map(([tag, part]): [string, string, SavedPart] => [atom, tag, part]));
    const never = ['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'title', 'xmp', 'noembed', 'noframes', 'plaintext', 'base', 'link', 'meta', 'math', 'foreignobject', 'animate', 'set', 'use'];
    expect(parts.filter(([, tag]) => never.includes(tag.toLowerCase()))).toEqual([]);
    const listed = parts.flatMap(([atom, , part]) => Object.entries(part.attributes).map(([name, holds]): [string, unknown, string] => [name, holds, atom]));
    expect(listed.filter(([name, , atom]) => /^on|^(?:srcdoc|formaction|action|srcset|is|contenteditable|data-ir-block|data-ir-page)$/i.test(name) && !(atom === '' && name.startsWith('data-ir-')))).toEqual([]);
    expect(listed.filter(([name, holds]) => /^(?:href|src|poster|to)$/.test(name) && holds !== 'address')).toEqual([]);
    expect(parts.flatMap(([, , part]) => Object.entries(part.styles ?? {})).filter(([name, looks]) => /^(?:position|top|left|right|bottom|background|content|cursor|filter|mask|list-style)/.test(name) || /url|image|expression/i.test(looks))).toEqual([]);
    // The rules and the check must agree on what takes an element out of its place.
    expect(rules.placementPattern).toBe(PLACEMENT.source);
    // Few elements are ever put over the page, and each only in the sets it was written in.
    expect([...new Set(parts.filter(([, , part]) => part.placements?.some(one => /(?:^| )ir:fixed(?: |$)/.test(one))).map(([atom]) => atom))]).toEqual(['ir-stack']);
    expect(rules.addresses.schemes).toEqual(['https', 'http', 'mailto', 'tel']);
  });
});
