import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BlockCard, CompositionNode, Definition, PageCard } from '@inregister/definition';
import { checkDuplicates } from '../src/duplicates.ts';
import { TooMuchFound, applyOverlay, check, readOverlay, roomFor } from '../src/index.ts';
import type { Problem } from '../src/index.ts';
import { closestNames } from '../src/suggest.ts';
import { ROOT, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

/**
 * The check runs at the door, where one change must not hold everyone else. It looks things up instead of searching for them, so
 * what it says is held here to the plain way: every pair of cards compared, and every name compared in full.
 */

setDefaultTimeout(WHOLE_CHECK_LIMIT);

type Card = BlockCard | PageCard;
type Forest = readonly CompositionNode[];

const MISTAKES = join(ROOT, 'examples', 'mistakes');

const childLists = (node: CompositionNode): [string, Forest][] => [...Object.entries(node.slots ?? {}).map(([slot, list]): [string, Forest] => [`slots.${slot}`, list]), ...(node.otherwise === undefined ? [] : [['otherwise', node.otherwise] as [string, Forest]])];

/** Each block, where it sits and what it is given, as the rule counts them. */
function linesOf(forest: Forest): string[] {
  const given = (record: object | undefined): string => Object.keys(record ?? {}).sort().join();
  const out: string[] = [];
  const add = (nodes: Forest, parent: string, slot: string): void => {
    for (const node of nodes) {
      out.push(JSON.stringify([parent, slot, node.use ?? ['outlet', node.outlet], given(node.props), given(node.text), given(node.on), node.each === undefined, node.when === undefined]));
      for (const [inner, children] of childLists(node)) add(children, node.use ?? 'outlet', inner);
    }
  };
  add(forest, '^', '');
  return out.sort();
}

/** Both lists are in order, so the lines in both are met side by side. */
function likeness(a: readonly string[], b: readonly string[]): number {
  let both = 0;
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    const [one, two] = [a[i] as string, b[j] as string];
    if (one === two) both += 1;
    if (one <= two) i += 1;
    if (two <= one) j += 1;
  }
  return both / (a.length + b.length - both);
}

interface Read {
  readonly body: string[];
  readonly parts: readonly { readonly lines: string[]; readonly where: string }[];
}
const readCards = new WeakMap<Card, Read>();

function read(card: Card): Read {
  let known = readCards.get(card);
  if (known === undefined) {
    const parts: { lines: string[]; where: string }[] = [];
    const visit = (forest: Forest, where: string): void => {
      if (forest.length > 1) parts.push({ lines: linesOf(forest), where });
      forest.forEach((node, index) => {
        parts.push({ lines: linesOf([node]), where: `${where}[${index}]` });
        for (const [slot, children] of childLists(node)) visit(children, `${where}[${index}].${slot}`);
      });
    };
    visit(card.composition ?? [], `${card.file}: composition`);
    known = { body: linesOf(card.composition ?? []), parts: parts.filter(part => part.lines.length >= 3) };
    readCards.set(card, known);
  }
  return known;
}

/** One card against one composite: "code | place | the two cards | how alike", or nothing. */
function compare(host: Card, composite: Card): string | undefined {
  const { body } = read(composite);
  if (body.length < 3) return undefined;
  const said = (code: string, where: string, score: number): string => [code, where, host.name, composite.name, score === 1 ? 100 : Math.round(score * 100)].join(' | ');
  const names = (one: Card, other: Card): boolean => {
    // One mistake writes it as something that is no list, which sets nothing apart.
    const apart: unknown = (one as BlockCard).distinctFrom;
    return Array.isArray(apart) && apart.some(item => (item as { name?: unknown } | null)?.name === other.name);
  };
  const distinct = names(host, composite) || names(composite, host);
  const whole = isComposite(host) ? likeness(read(host).body, body) : 0;
  // Two that are alike as a whole are said once, whichever way they are met.
  if (whole >= 0.75) return host.name < composite.name && (whole === 1 || !distinct) ? said('IR403', `${host.file} and ${composite.file}`, whole) : undefined;
  let best = { score: 0, where: '' };
  for (const part of read(host).parts) {
    const score = likeness(part.lines, body);
    if (score > best.score) best = { score, where: part.where };
  }
  if (best.score === 1) return said('IR401', best.where, 1);
  return best.score >= 0.75 && !distinct ? said('IR402', best.where, best.score) : undefined;
}

const isComposite = (card: Card): boolean => card.level !== 'page' && card.kind === 'composition';
const pairs = new WeakMap<Card, WeakMap<Card, { readonly said: string | undefined }>>();

/** Every card against every composite. A mistake changes a card or two, so a pair already compared is kept. */
function plainly(definition: Definition): string[] {
  const cards = Object.values(definition.entries) as Card[];
  return cards.flatMap(host => {
    const known = pairs.get(host) ?? new WeakMap<Card, { readonly said: string | undefined }>();
    pairs.set(host, known);
    return cards.filter(card => isComposite(card) && card.name !== host.name).flatMap(card => {
      if (!known.has(card)) known.set(card, { said: compare(host, card) });
      return known.get(card)?.said ?? [];
    });
  });
}

/** What was said of two alike. IR404 is about how one card's own mark is written, and compares nothing. */
const said = (problems: readonly Problem[]): string[] =>
  problems.filter(({ code }) => code !== 'IR404').map(({ code, where, message }) => {
    const names = [...message.matchAll(/"([^"]+)"/g)].map(match => match[1]);
    return [code, where, names[0], names[1], /(\d+)% alike/.exec(message)?.[1] ?? 100].join(' | ');
  });

/** The same answer from the same start each time. */
function dice(seed: number): (below: number) => number {
  let state = seed;
  return below => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state % below;
  };
}

const composite = (name: string, composition: Forest): Card => ({ name, level: 'block', kind: 'composition', purpose: 'Made for a test.', file: `compositions/${name}.json`, composition }) as unknown as Card;
const withCards = (cards: readonly Card[]): Definition => ({ ...SAMPLE, entries: { ...SAMPLE.entries, ...Object.fromEntries(cards.map(card => [card.name, card])) } });

describe('rebuilt blocks are found as if every pair were compared', () => {
  test('in the sample and in every mistake', () => {
    expect(said(checkDuplicates(SAMPLE))).toEqual(plainly(SAMPLE));
    let found = 0;
    for (const file of readdirSync(MISTAKES).filter(name => name.endsWith('.json'))) {
      const definition = applyOverlay(SAMPLE, readOverlay(join(MISTAKES, file)), file);
      const problems = said(checkDuplicates(definition));
      found += problems.length;
      expect(problems, file).toEqual(plainly(definition));
    }
    expect(found).toBeGreaterThan(0);
  });

  test('in arrangements made at random, many of them nearly alike', () => {
    const roll = dice(11);
    const names = ['stack', 'row', 'text', 'button', 'image', 'link'];
    const grow = (depth: number): CompositionNode => ({ use: names[roll(names.length)] as string, ...(depth > 0 && roll(3) > 0 ? { slots: { children: Array.from({ length: 1 + roll(3) }, () => grow(depth - 1)) } } : {}) });
    const cards: Card[] = [];
    for (let family = 0; family < 12; family += 1) {
      const first = Array.from({ length: 1 + roll(3) }, () => grow(3));
      cards.push(composite(`made-${family}-0`, first));
      for (let copy = 1; copy < 5; copy += 1) cards.push(composite(`made-${family}-${copy}`, [...first.slice(roll(2)), ...(roll(2) === 0 ? [grow(1)] : [])]));
    }
    const definition = withCards(cards);
    const wanted = plainly(definition);
    expect(new Set(wanted.map(line => line.slice(0, 5))).size).toBe(3);
    expect(said(checkDuplicates(definition))).toEqual(wanted);
  });
});

test('the closest names are the ones a full comparison gives', () => {
  const distance = (a: string, b: string): number => {
    const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) (rows[i] as number[])[j] = Math.min((rows[i - 1]?.[j] ?? 0) + 1, (rows[i]?.[j - 1] ?? 0) + 1, (rows[i - 1]?.[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    return rows[a.length]?.[b.length] ?? 0;
  };
  // One word and no parts, so spelling alone decides.
  const roll = dice(5);
  const word = (): string => Array.from({ length: 3 + roll(6) }, () => 'abcde'[roll(5)]).join('');
  for (let round = 0; round < 300; round += 1) {
    const existing = [...new Set(Array.from({ length: 30 }, word))];
    const wanted = `${word()}z`;
    const plain = existing
      .map(name => ({ name, score: 1 - distance(wanted, name) / Math.max(wanted.length, name.length) }))
      .filter(({ name, score }) => score >= 0.4 && !wanted.includes(name))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
      .slice(0, 3)
      .map(({ name }) => name);
    if (existing.some(name => wanted.includes(name))) continue;
    expect(closestNames(wanted, existing)).toEqual(plain);
  }
});

describe('a large change costs a few checks of the sample, not hundreds', () => {
  /** The least of three runs, so another program on the machine does not decide. */
  const cost = (definition: Definition): number => Math.min(...[1, 2, 3].map(() => {
    const from = performance.now();
    check(definition);
    return performance.now() - from;
  }));
  const page = (count: number, node: (index: number) => CompositionNode, more = {}): Definition => withCards([{ ...composite('wide', [{ use: 'stack', slots: { children: Array.from({ length: count }, (_, index) => node(index)) } }]), ...more } as Card]);

  // Told against the check of the sample on the same machine, so a slow one is not a failure. A change of this size takes about
  // three times that. When every card was held against every other it took hundreds of times.
  const shapes: Readonly<Record<string, (count: number) => Definition>> = {
    'many cards, each arranged its own way': count => withCards(Array.from({ length: count }, (_, index) => composite(`own-${index}`, [{ use: 'stack', slots: { children: [...index.toString(2).padStart(12, '0')].map(bit => ({ use: bit === '0' ? 'text' : 'button' })) } }, ...Array.from({ length: index % 40 }, () => ({ use: 'image' }))]))),
    'many blocks that do not exist': count => page(count * 4, index => ({ use: `nothing${index}` })),
    'many settings, each used': count => page(count * 4, index => ({ use: 'text', text: { text: { $bind: `props.p${index}` } } }), { props: { type: 'object', required: Array.from({ length: count * 4 }, (_, index) => `p${index}`), properties: Object.fromEntries(Array.from({ length: count * 4 }, (_, index) => [`p${index}`, { type: 'string' }])) } }),
  };
  for (const [name, make] of Object.entries(shapes)) {
    test(name, () => {
      const base = cost(SAMPLE);
      expect(cost(make(800)) - base).toBeLessThan(base * 12);
    });
  }
});

describe('a check given room', () => {
  const many = withCards(Array.from({ length: 40 }, (_, index) => composite(`same-${index}`, [{ use: 'stack', slots: { children: [{ use: 'text' }, { use: 'button' }, { use: 'image' }] } }])));

  test('stops once it has found more than fits', () => {
    expect(() => check(many, { room: { errors: 100, letters: 1_000_000 } })).toThrow(TooMuchFound);
    expect(() => check(many, { room: { errors: 1_000_000, letters: 1_000 } })).toThrow(TooMuchFound);
  });

  test('says the same as one without, when it all fits, and leaves nothing behind', () => {
    const problems = check(many);
    expect(problems.length).toBeGreaterThan(700);
    expect(check(many, { room: roomFor(problems) })).toEqual(problems);
    expect(check(many)).toEqual(problems);
  });
});
