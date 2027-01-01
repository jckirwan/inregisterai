/**
 * Which settings each class of an atom needs, read off what the atom wrote (0089, 0221). A site fixed at build time leaves out
 * a class's rule when no use of any atom that writes it gives the settings it needs. Every other reader ignores the list.
 *
 * A class needs a setting when no drawing has the class without it. So each atom is drawn with one setting at a time, with
 * drawings that between them hold every pair of its settings at every pair of their values, and with some mixes of half its
 * settings. A class that needs two settings at once is so drawn. What a drawing cannot show, a class the code writes while
 * the page runs, needs nothing.
 *
 * It runs as a process of its own, so what drawing holds on to is let go when it ends.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BlockCard } from '../../packages/definition/src/index.ts';
import type { WebDefinition } from '../../packages/web/src/definition.ts';
import { ID, WORDS, mixesOf, probeOf, screenMixesOf, withShapes } from './mixes.ts';

const ROOT = join(import.meta.dir, '..', '..');
const WEB = join(ROOT, 'packages', 'web', 'src');

type Draw = (options: never) => string;

/** What one setting may be in a drawing: left out, or one of the values it is drawn with. */
interface Choice { readonly name: string; readonly words: boolean; readonly values: readonly unknown[] }

/**
 * Drawings that between them hold every pair of values of every two settings, many pairs in each. Each row starts from a pair
 * not yet held, then each other setting takes the value that adds the most. Only numbers are kept.
 */
function* paired(choices: readonly Choice[]): Generator<readonly unknown[]> {
  const left = new Set<string>();
  for (const [i, one] of choices.entries()) for (let j = i + 1; j < choices.length; j++) for (let a = 0; a < one.values.length; a++) for (let b = 0; b < (choices[j] as Choice).values.length; b++) left.add(`${i} ${a} ${j} ${b}`);
  const key = (i: number, a: number, j: number, b: number): string => (i < j ? `${i} ${a} ${j} ${b}` : `${j} ${b} ${i} ${a}`);
  for (const first of left) {
    const [i = 0, a = 0, j = 0, b = 0] = first.split(' ').map(Number);
    const row = new Map<number, number>([[i, a], [j, b]]);
    for (const [at, choice] of choices.entries()) {
      if (row.has(at)) continue;
      let best = 0;
      let most = -1;
      for (let value = 0; value < choice.values.length; value++) {
        let adds = 0;
        for (const [other, held] of row) if (left.has(key(at, value, other, held))) adds += 1;
        // Among equals chance picks, so a setting is not left out in one row and given in the next each time.
        if (adds > most || (adds === most && any(2) === 0)) [best, most] = [value, adds];
      }
      row.set(at, best);
    }
    for (const [at, value] of row) for (const [other, held] of row) if (at < other) left.delete(key(at, value, other, held));
    yield choices.map((choice, at) => choice.values[row.get(at) ?? 0]);
  }
}

/** A generator of its own, so the drawings are the same each time, whatever ran before. */
let seed = 1;
const any = (below: number): number => {
  seed = (seed * 48271) % 2147483647;
  return seed % below;
};

const classNames = (written: string): string[] =>
  written
    .replace(/&(amp|lt|gt|quot|#39);/g, (_, entity: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[entity] as string)
    .split(/\s+/)
    .filter(one => one.startsWith('ir:'));
const classesOf = (element: Element): string[] => classNames((element.getAttribute('class') ?? '').replaceAll('&', '&amp;'));
const literals = (code: string): string[] => (code.match(/ir:[^\s`]+/g) ?? []).map(one => one.replace(/['",;)\\}]+$/, ''));
const source = (folder: string): string[] => readdirSync(folder).filter(file => file.endsWith('.ts')).map(file => readFileSync(join(folder, file), 'utf8'));

export interface Needs {
  readonly note: string;
  /** Classes the drawer, a behaviour or a press puts on, whatever the settings. */
  readonly always: readonly string[];
  /** The names each behaviour's code says, which it may set on an element. */
  readonly behaviours: Readonly<Record<string, readonly string[]>>;
  /** For each atom, its classes by the settings they need, their names in one string. `""` needs none. */
  readonly atoms: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
}

export function classNeeds(definition: WebDefinition, render: Draw, renderPage: Draw): Needs {
  // A mix that goes against an atom's rules says so each time. Nothing here is a fault to read.
  const said = [console.error, console.warn] as const;
  console.error = console.warn = () => {};
  const entries = definition.entries as unknown as Record<string, BlockCard & { composition?: unknown }>;
  const product = readdirSync(join(ROOT, 'definition', 'atoms')).sort().map(file => file.replace(/\.json$/, ''));
  const seen = new Map<string, Map<string, Set<string>>>(product.map(name => [name, new Map()]));
  const mark = (atom: string, name: string, given: readonly string[]): void => {
    const held = seen.get(atom);
    if (held === undefined) return;
    const had = held.get(name);
    held.set(name, new Set(had === undefined ? given : [...had].filter(one => given.includes(one))));
  };
  for (const name of product) {
    const card = entries[name];
    if (card === undefined) continue;
    const probe = probeOf(definition, card);
    const singles = [...mixesOf(definition)(card)];
    // The values each setting was drawn with, one at a time.
    const values = new Map<string, unknown[]>();
    for (const { props } of singles) for (const [key, value] of Object.entries(props)) values.set(key, [...(values.get(key) ?? []), value]);
    const settings = [...values];
    const text = Object.fromEntries(Object.keys(card.text ?? {}).map(key => [key, `${WORDS} ${key}`]));
    const required = Object.fromEntries(settings.filter(([key]) => card.props?.required?.includes(key) === true).map(([key, own]) => [key, own[0]]));
    // Left out is a value too, except for what an atom cannot be drawn without.
    const must = new Set([...(card.props?.required ?? []), ...Object.entries(card.text ?? {}).flatMap(([key, shape]) => ((shape as { required?: boolean }).required === true ? [key] : []))]);
    const choices: Choice[] = [
      ...settings.map(([key, own]) => ({ name: key, words: false, values: [...(must.has(key) ? [] : [undefined]), ...new Set(own)] })),
      ...Object.entries(text).map(([key, said]) => ({ name: key, words: true, values: [...(must.has(key) ? [] : [undefined]), said] })),
    ];
    // Each is made as it is drawn and then let go, so only class and setting names are held.
    const drawings = function* () {
      yield* singles;
      yield* screenMixesOf(definition)(card);
      for (const row of paired(choices)) {
        const given = (words: boolean): Record<string, unknown> => Object.fromEntries(choices.flatMap((choice, at): [string, unknown][] => (choice.words === words && row[at] !== undefined ? [[choice.name, row[at]]] : [])));
        yield { props: given(false), text: given(true) };
      }
      for (let n = 0; n < (settings.length < 2 ? 0 : 100); n++) {
        yield {
          props: { ...required, ...Object.fromEntries(settings.filter(() => any(2) === 0).map(([key, own]) => [key, own[any(own.length)]])) },
          // Words are left out in some, so what needs no words is seen without them.
          text: Object.fromEntries(Object.entries(text).filter(() => any(3) !== 0)),
        };
      }
    };
    for (const { props, text: words } of drawings()) {
      let html: string;
      try {
        html = render({ definition: probe, id: ID, block: 'zq-probe', props, text: { ...words, inside: WORDS }, language: 'en' } as never);
      } catch {
        continue;
      }
      // Read as text: the drawing holds this atom and plain words, and no element is made of it.
      const given = [...Object.entries(props).filter(([, value]) => value !== false).map(([key]) => key), ...Object.keys(words)];
      for (const [, written = ''] of html.matchAll(/ class="([^"]*)"/g)) for (const one of classNames(written)) mark(name, one, given);
    }
    // Drawing leaves much behind, and it is not asked for back until there is a lot of it.
    Bun.gc(true);
  }
  // On a page, atoms hold each other. A class belongs to the nearest atom and to any atom round it that draws it by itself.
  // One that none of them drew by itself was put there by something not known here, so it needs nothing of any of them.
  const alone = new Map([...seen].map(([name, held]) => [name, new Set(held.keys())]));
  for (const card of Object.values(entries).filter(one => one.level === 'page').sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const host = document.createElement('div');
    host.innerHTML = renderPage({ definition, page: card.name, language: definition.manifest.languages[0] } as never);
    for (const element of host.querySelectorAll('*')) {
      const round: [string, Element][] = [];
      for (let atom: Element | null = element; atom !== null; atom = atom.parentElement) {
        const name = atom.localName.replace(/^ir-/, '');
        if (name !== atom.localName) round.push([name, atom]);
      }
      for (const one of classesOf(element)) {
        const drew = round.filter(([name]) => alone.get(name)?.has(one) === true);
        for (const [name, atom] of drew.length > 0 ? drew : round) {
          mark(name, one, drew.length > 0 ? [...atom.attributes].filter(attribute => attribute.value !== 'false').map(attribute => attribute.name) : []);
        }
      }
    }
  }
  // A class an atom's own file writes and no drawing showed is written while the page runs, or for a mix not drawn.
  for (const name of product) {
    const target = entries[name] === undefined ? undefined : join(WEB, 'blocks', `${name}.ts`);
    let code = '';
    try {
      code = target === undefined ? '' : readFileSync(target, 'utf8');
    } catch {
      // An atom whose code is in a file of another name has none of its own to read.
    }
    for (const one of literals(code)) if (seen.get(name)?.has(one) === false) mark(name, one, []);
  }
  const running = [...source(join(WEB, 'render')), ...source(join(WEB, 'behaviours')), ...source(join(WEB, 'adapters'))];
  const toggled = [...source(WEB), ...source(join(WEB, 'blocks'))].flatMap(code => [...code.matchAll(/classList\.(?:add|toggle|replace)\(([^;]*)/g)].map(match => match[1] ?? ''));
  const behaviours = join(WEB, 'behaviours');
  const byNeed = (held: ReadonlyMap<string, ReadonlySet<string>>): Record<string, string[]> => {
    const out = new Map<string, string[]>();
    for (const [name, needs] of [...held].sort(([one], [two]) => (one < two ? -1 : 1))) {
      const key = [...needs].sort().join(' ');
      out.set(key, [...(out.get(key) ?? []), name]);
    }
    return Object.fromEntries([...out].sort(([one], [two]) => (one < two ? -1 : 1)));
  };
  [console.error, console.warn] = said;
  return {
    note: 'Written by `bun run saved-html` from what the atoms drew (0089, 0221). Do not edit.',
    always: [...new Set([...running, ...toggled].flatMap(literals))].sort(),
    behaviours: Object.fromEntries(readdirSync(behaviours).filter(file => file.endsWith('.ts')).sort().map(file => [file.slice(0, -3), [...new Set([...readFileSync(join(behaviours, file), 'utf8').matchAll(/['"]([a-z]+)['"]/g)].map(match => match[1] as string))].sort()])),
    atoms: Object.fromEntries([...seen].filter(([, held]) => held.size > 0).map(([name, held]) => [name, byNeed(held)])),
  };
}

if (import.meta.main) {
  // A clock that stands still, as the recorder's does, so the same drawings say the same each time.
  process.env['TZ'] = 'UTC';
  const { setSystemTime } = await import('bun:test');
  setSystemTime(new Date('2026-05-04T10:00:00Z'));
  await import('../../packages/web/src/server/dom.ts');
  const { registerOwnBlocks } = await import('../../generated/web/registered.ts');
  const { renderBlockToHtml, renderPageToHtml } = await import('../../packages/web/src/server/render-html.ts');
  const { definition } = await import('../../packages/web/src/definition.ts');
  const { atomShapes } = await import('./shapes.ts');
  registerOwnBlocks();
  const needs = classNeeds(withShapes(definition, atomShapes() as never) as unknown as WebDefinition, renderBlockToHtml as never, renderPageToHtml as never);
  await Bun.write(Bun.stdout, `${JSON.stringify(needs)}\n`);
  process.exit(0);
}
