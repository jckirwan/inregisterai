import { describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { loadDefinition } from '@inregister/definition';
import cases from '../../generate/src/saved-html-cases.json';
import signatures from '../../generate/src/signature-cases.json';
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

  for (const one of cases.bytes) {
    test(`is refused: ${one.name}`, () => {
      expect(() => new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(one.base64, 'base64'))).toThrow();
    });
  }

  test('half a character is refused, and so are more values or more depth than are drawn', () => {
    const [one] = cases.cases.filter(each => each.passes);
    const ask = (html: string, more: object = {}): string | undefined => savedHtmlProblem({ html, block: { ...one?.block, ...more } as unknown as SavedHtml['block'], language: cases.language, rules: cases.rules as unknown as SavedHtmlRules, words: cases.words });
    const from = one?.html.match(/ data-ir-made=/g)?.length ?? 0;
    const nested = (times: number): string => (one?.html ?? '').replace(/<\/div>$/, `${Array.from({ length: times }, (_, at) => `<ir-text data-ir-made="${from + at}">`).join('')}${'</ir-text>'.repeat(times)}</div>`);
    expect(ask(nested(20))).toBeUndefined();
    expect(ask(nested(600))).toBe('is too deep');
    expect(ask(`${one?.html}\ud800`)).toContain('is not text');
    expect(ask(one?.html ?? '', { slots: { a: Array.from({ length: 201 }, () => 1) } })).toContain('more values');
  });

  /** Each took 18 seconds and more before. The most a post may hold, and the worst a definition could say (0170). */
  test('no HTML makes the check slow', () => {
    const [one] = cases.cases.filter(each => each.passes);
    const ask = (html: string, more: object, texts: readonly string[], says: string): number => {
      const from = performance.now();
      const block = { ...one?.block, props: { ...one?.block.props, ...more } } as unknown as SavedHtml['block'];
      const why = savedHtmlProblem({ html, block, language: cases.language, rules: cases.rules as unknown as SavedHtmlRules, words: { ...cases.words, texts: [...cases.words.texts, ...texts] } });
      const took = performance.now() - from;
      // Refused for this and nothing sooner, or the time would say nothing.
      expect(why).toContain(says);
      return took;
    };
    const filled = (inside: string): string => (one?.html ?? '').replace(/<\/div>$/, `${inside}</div>`);
    const values = Array.from({ length: 20 }, (_, at) => Array.from({ length: 200 }, (_each, place) => `v${at}x${place}`));
    const ids = Array.from({ length: 12_000 }, (_, at) => `<ir-button data-ir-made="${at + 90}" id="v19x199-${at}"></ir-button>`).join('');
    expect(filled(ids).length).toBeGreaterThan(600_000);
    expect(ask(filled(ids), { values }, [], 'leaves out an element')).toBeLessThan(1_000);
    expect(ask(filled(ids), { values: Array.from({ length: 20_000 }, (_, at) => `v${at}`) }, [], 'more values')).toBeLessThan(1_000);
    const long = filled(`<ir-heading data-ir-made="90"><h4>${'1'.repeat(3_000)}x</h4></ir-heading>`);
    for (const text of ['{a}{b}{c}{d}!', '{a} {b}{c}!', '{a}1{b}1{c}1{d}1{e}!', `${'{a}1'.repeat(200)}!`]) expect(ask(long, {}, [text], 'a text that is not in')).toBeLessThan(1_000);
  });

  test('a text with two names side by side is not known, since nobody can tell which is which', () => {
    const [one] = cases.cases.filter(each => each.passes);
    const html = (one?.html ?? '').replace('>One seat<', '>One seat near One seat<');
    const ask = (text: string): string | undefined => savedHtmlProblem({ html, block: one?.block as unknown as SavedHtml['block'], language: cases.language, rules: cases.rules as unknown as SavedHtmlRules, words: { ...cases.words, texts: [...cases.words.texts, text] } });
    expect(html).not.toBe(one?.html ?? '');
    expect(ask('{a} near {b}')).toBeUndefined();
    expect(ask('{a}{b}')).toBeDefined();
  });

  for (const { name, text, signature, passes, ...kept } of signatures.cases) {
    test(`the signature ${passes ? 'holds' : 'is refused'}: ${name}`, () => {
      const pieces = Object.entries(kept.pieces as Readonly<Record<string, string>>).map(([piece, hash]) => `${piece}=${hash}`).sort().join(',');
      expect(text).toBe(['inregister-saved-html-2', kept.site, kept.post, kept.block, kept.sender, kept.hash, kept.release, pieces, kept.html].join('\n'));
      expect(createHmac('sha256', signatures.key).update(text, 'utf8').digest('hex') === signature).toBe(passes);
    });
  }

  test('what may be kept in the place of a text has a case for each part and each kind', () => {
    const { broken } = signatures;
    const kinds = (field: string): string[] => broken.flatMap(({ kept }) => (typeof kept === 'object' && kept !== null && !Array.isArray(kept) && typeof (kept as Record<string, unknown>)[field] !== 'string' ? [JSON.stringify((kept as Record<string, unknown>)[field]) ?? 'left out'] : []));
    for (const field of ['html', 'hash', 'release', 'sender', 'signature']) expect(kinds(field).sort()).toEqual(['7', '["x"]', 'left out', 'null', 'true']);
    expect(broken.every(one => !one.passes)).toBe(true);
  });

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

  test('each setting that may change with the screen is in the list, and a step of a company\'s own passes there (#540)', () => {
    const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
    const atoms = (JSON.parse(readFileSync(join(import.meta.dir, '..', '..', 'generate', 'src', 'written.json'), 'utf8')) as { atoms: SavedHtmlRules['atoms'] }).atoms;
    const settings = Object.values(definition.entries).flatMap(card => (card.kind === 'coded' && Object.hasOwn(atoms, `ir-${card.name}`) ? Object.entries(card.props?.properties ?? {}).flatMap(([name, shape]) => (shape.responsive === true ? [{ atom: `ir-${card.name}`, name, place: shape.scale === undefined }] : [])) : []));
    expect(settings.length).toBeGreaterThan(40);
    const parts = (atom: string): SavedPart[] => Object.values(atoms[atom] ?? {});
    expect(settings.filter(({ atom, name, place }) => !parts(atom).some(part => (place ? part.classes.some(one => /^ir:2xl:\[/.test(one)) : Object.values(part.screens ?? {}).includes(name))))).toEqual([]);

    const drawn = cases.cases.find(one => one.passes && one.block.block === 'case-screens') as (typeof cases.cases)[number];
    const rules = cases.rules as unknown as SavedHtmlRules;
    const wide = { ...rules, screenSteps: { ...rules.screenSteps, 'ir-gap': [...(rules.screenSteps['ir-gap'] ?? []), 'roomy'] } };
    const saved = { html: (drawn.html ?? '').replaceAll('lg:5', 'lg:roomy').replace('ir:lg:ir-gap-5', 'ir:lg:ir-gap-roomy'), block: drawn.block as unknown as SavedHtml['block'], language: cases.language, words: cases.words };
    expect(savedHtmlProblem({ ...saved, rules: wide })).toBeUndefined();
    expect(savedHtmlProblem({ ...saved, rules })).toBeDefined();
  });

  test('no setting or word of an atom starts as a handler does, since saved HTML may hold no such attribute', () => {
    const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
    const names = Object.values(definition.entries).flatMap(card => (card.kind === 'coded' ? [...Object.keys(card.props?.properties ?? {}), ...Object.keys(card.text ?? {})].map(name => `${card.name}.${name}`) : []));
    expect(names.length).toBeGreaterThan(500);
    expect(names.filter(name => /\.on/.test(name))).toEqual([]);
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
    // What a screen reader says aloud is words of the definition, never any words at all.
    expect(listed.filter(([name, holds]) => /^(?:aria-(?:label|description|valuetext|roledescription|placeholder|braille\w+)|alt|title|placeholder|abbr)$/.test(name) && holds !== 'words')).toEqual([]);
    expect(parts.flatMap(([, , part]) => Object.entries(part.styles ?? {})).filter(([name, looks]) => /^(?:position|top|left|right|bottom|background(?!-color$)|content|cursor|filter|mask|list-style)/.test(name) || /url|image|expression/i.test(looks))).toEqual([]);
    // The rules and the check must agree on what takes an element out of its place.
    expect(rules.placementPattern).toBe(PLACEMENT.source);
    // A look of the atoms' stylesheet may hold the place as well, so each that puts its own element somewhere is one the check knows.
    const sheet = postcss.parse(readFileSync(join(import.meta.dir, '..', 'src', 'styles.css'), 'utf8'));
    const places: string[] = [];
    sheet.walkAtRules('utility', look => {
      const puts = look.nodes?.some(node => node.type === 'decl' && (/^(?:inset|top|bottom|left|right|z-index)/.test(node.prop) || (node.prop === 'position' && /^(?:fixed|absolute|sticky)/.test(node.value))));
      if (puts === true) places.push(look.params);
    });
    expect(places).toContain('ir-notices');
    // The fill of a bar and its finish stand inside the bar's own track, which cuts off what is outside it.
    const inTrack = ['ir-drawn-full', 'ir-drawn-upright', 'ir-finish-stripes', 'ir-finish-gloss', 'ir-finish-shine'];
    expect(places.filter(look => !PLACEMENT.test(`ir:${look}`) && !inTrack.includes(look))).toEqual([]);
    // Few elements are ever put over the page, and each only in the sets it was written in.
    expect([...new Set(parts.filter(([, , part]) => part.placements?.some(one => /(?:^| )ir:fixed(?: |$)/.test(one))).map(([atom]) => atom))]).toEqual(['ir-stack']);
    for (const [atom, name] of [['ir-bar', 'fixed'], ['ir-overlay', 'modal']] as const) expect(Object.values(rules.atoms[atom] ?? {}).filter(part => Object.hasOwn(part.attributes, name))).toEqual([]);
    expect(rules.addresses.schemes).toEqual(['https', 'http', 'mailto', 'tel']);
  });
});
