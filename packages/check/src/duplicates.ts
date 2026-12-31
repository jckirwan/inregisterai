import { childLists, isPage } from '@inregister/definition';
import type { CompositionNode, Definition, DistinctFrom } from '@inregister/definition';
import { error, problemList, warning } from './problem.ts';
import { partsOf as handledPartsOf } from './reach.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * Duplicates: the defence against rebuilding something that already exists.
 *
 * IR401 part of a page or composite arranges blocks exactly the way an existing composite does
 * IR402 part of a page or composite arranges blocks nearly the way an existing composite does
 * IR403 two composites have bodies that match each other, exactly or nearly. A warning when either card says it is a
 *       site's own, with `"own": true` (0188)
 * IR404 a card's mark for this is not written as one: `own` that is not true or false, or `distinctFrom` that is not a list
 *       of `{ "name", "reason" }`
 *
 * How two arrangements are compared
 * ---------------------------------
 * Each node is turned into one line that says: which block holds it and in which slot, which block it is,
 * which settings and text slots it fills (names only), whether it repeats (`each`), whether it is
 * conditional (`when`), and which events it listens for. Literal values and binding paths are left out,
 * so `rank: 2` and `rank: 3`, or `content.title` and `text.title`, look the same.
 *
 * The likeness of two arrangements is the share of lines they have in common:
 * lines in both, divided by lines in either (Jaccard likeness, counting repeats).
 * 1 means the same arrangement. NEAR_MATCH and above counts as "nearly the same".
 * With 0.75, a six-node composite rebuilt with one node dropped, added or changed is still caught (5/6 = 0.83, 5/7 = 0.71 is not),
 * while the sample's own card-with-heading composites, which share only their first three or four nodes, score under 0.45.
 *
 * Arrangements with fewer than MIN_NODES nodes are ignored, since tiny trees match by chance.
 */
export const NEAR_MATCH = 0.75;
export const MIN_NODES = 3;

type Forest = readonly CompositionNode[];
type Lines = ReadonlyMap<string, number>;

/** An arrangement, its lines, and how many there are. */
interface Arrangement {
  readonly lines: Lines;
  readonly size: number;
}

/** Part of a card that could be a rebuilt composite. */
interface Part extends Arrangement {
  readonly where: string;
}

function names(record: Readonly<Record<string, unknown>> | undefined): string {
  return Object.keys(record ?? {}).sort().join(',');
}

function lineFor(node: CompositionNode, parent: string, slot: string): string {
  const what = node.use ?? `outlet:${node.outlet ?? ''}`;
  const parts = [
    `${parent}.${slot}>${what}`,
    `props:${names(node.props)}`,
    `text:${names(node.text)}`,
    `on:${names(node.on)}`,
    node.each === undefined ? '' : 'each',
    node.when === undefined ? '' : 'when',
  ];
  return parts.join('|');
}

function addLines(forest: Forest, parent: string, slot: string, into: Map<string, number>): void {
  for (const node of forest) {
    const line = lineFor(node, parent, slot);
    into.set(line, (into.get(line) ?? 0) + 1);
    for (const [name, children] of childLists(node)) addLines(children, node.use ?? 'outlet', name, into);
  }
}

function arrangementOf(forest: Forest): Arrangement {
  const lines = new Map<string, number>();
  addLines(forest, '^', '', lines);
  let size = 0;
  for (const count of lines.values()) size += count;
  return { lines, size };
}

/** Lines in both, divided by lines in either. */
function likeness(a: Arrangement, b: Arrangement): number {
  let both = 0;
  for (const [line, count] of a.lines) both += Math.min(count, b.lines.get(line) ?? 0);
  const either = a.size + b.size - both;
  return either === 0 ? 0 : both / either;
}

/** Every part of a card big enough to compare: each node with what is under it, and each list of siblings. */
function partsOf(card: Card): Part[] {
  const parts: Part[] = [];
  const add = (forest: Forest, where: string): void => {
    const part = arrangementOf(forest);
    if (part.size >= MIN_NODES) parts.push({ ...part, where });
  };
  const visit = (forest: Forest, where: string): void => {
    if (forest.length > 1) add(forest, where);
    forest.forEach((node, index) => {
      const here = `${where}[${index}]`;
      add([node], here);
      for (const [slot, children] of childLists(node)) visit(children, children === node.otherwise ? `${here}.otherwise` : `${here}.slots.${slot}`);
    });
  };
  visit(card.composition ?? [], `${card.file}: composition`);
  return parts;
}

function isComposite(card: Card): boolean {
  return !isPage(card) && (card.composition ?? []).length > 0;
}

function saysDistinct(card: Card, other: Card): boolean {
  return statedDistinct(card).some(entry => entry.name === other.name && typeof entry.reason === 'string' && entry.reason.trim() !== '');
}

const isEntry = (value: unknown): value is DistinctFrom => typeof value === 'object' && value !== null && !Array.isArray(value) && typeof (value as { name?: unknown }).name === 'string';

/** The entries of a card's `distinctFrom` that are written as one. A card is plain JSON, so it may be anything (IR404). */
function statedDistinct(card: Card): readonly DistinctFrom[] {
  const written: unknown = card.distinctFrom;
  return Array.isArray(written) ? written.filter(isEntry) : [];
}

function checkMarks(card: Card, out: Problem[]): void {
  const written: unknown = card.distinctFrom;
  if (written !== undefined && (!Array.isArray(written) || !written.every(isEntry))) {
    out.push(error('IR404', `The "distinctFrom" of "${card.name}" is not a list of names and reasons.`, `${card.file}: distinctFrom`, 'Write it as a list, even for one: "distinctFrom": [{ "name": "the-other-card", "reason": "why it is a different thing" }].'));
  }
  const own: unknown = (card as { own?: unknown }).own;
  if (own !== undefined && typeof own !== 'boolean') {
    out.push(error('IR404', `The "own" of "${card.name}" is not true or false.`, `${card.file}: own`, 'Write "own": true on a block that is the site\'s own, or take "own" off.'));
  }
}

const isOwnCard = (card: Card): boolean => (card as { own?: unknown }).own === true;

function percent(score: number): string {
  return `${Math.round(score * 100)}%`;
}

function distinctHint(card: Card, other: Card): string {
  return `If it really is a different thing, add "distinctFrom" to the card of "${card.name}", naming "${other.name}" and giving the reason.`;
}

/** Said when the composite names its parts: another look of a part is set on the use, so it needs no copy (0053). */
function partHint(composite: Card): string {
  const [handle] = handledPartsOf(composite).keys();
  return handle === undefined ? '' : ` A different look for one of its parts is set on the use, as "${handle}.<setting>", so it needs no copy.`;
}

function twinProblem(host: Card, composite: Card, score: number): Problem | undefined {
  if (host.name > composite.name) return undefined;
  const where = `${host.file} and ${composite.file}`;
  // A site's own block may sit close to another: it is said, and nothing is refused (0188).
  const say = isOwnCard(host) || isOwnCard(composite) ? warning : error;
  if (score === 1) {
    return say('IR403', `"${host.name}" and "${composite.name}" arrange the same blocks in the same way. They are the same thing under two names.`, where, `Keep one of them and use it in both places.${partHint(composite)}`);
  }
  if (saysDistinct(host, composite) || saysDistinct(composite, host)) return undefined;
  return say(
    'IR403',
    `"${host.name}" and "${composite.name}" arrange their blocks in nearly the same way (${percent(score)} alike).`,
    where,
    `Keep one of them and use it in both places. ${distinctHint(host, composite)}`,
  );
}

function copyProblem(host: Card, composite: Card, part: Part, score: number): Problem | undefined {
  if (score === 1) {
    return error(
      'IR401',
      `Part of "${host.name}" arranges blocks exactly the way "${composite.name}" already does. It has been rebuilt from scratch.`,
      part.where,
      `Use "${composite.name}" here.${partHint(composite)} ${composite.purpose}`,
    );
  }
  if (saysDistinct(host, composite)) return undefined;
  return error(
    'IR402',
    `Part of "${host.name}" arranges blocks nearly the way "${composite.name}" already does (${percent(score)} alike). It looks rebuilt from scratch, slightly differently.`,
    part.where,
    `Use "${composite.name}" here.${partHint(composite)} ${distinctHint(host, composite)}`,
  );
}

/** A composite, and how its body is arranged. */
interface Body extends Arrangement {
  readonly card: Card;
}

/**
 * The bodies an arrangement could be like, found without looking at every one.
 *
 * Put the lines of every arrangement in one order, the rarest first. Two that are NEAR_MATCH alike share at least that much of
 * the larger, so they cannot differ in all of the first few: at least one line is in the first quarter, and one more, of both.
 * So each body is listed under those of its lines only, and only those of a part are looked up. None that is alike is missed,
 * and `likeness` still has the last word.
 */
class Bodies {
  readonly #common = new Map<string, number>();
  readonly #under = new Map<string, number[]>();

  constructor(readonly all: readonly Body[]) {
    for (const { lines } of all) for (const line of this.#each(lines)) this.#common.set(line, (this.#common.get(line) ?? 0) + 1);
    all.forEach((body, index) => {
      for (const line of this.#rarest(body)) {
        const listed = this.#under.get(line);
        if (listed === undefined) this.#under.set(line, [index]);
        else listed.push(index);
      }
    });
  }

  /** Each line once for each time it is there, the second and later with their number, so repeats count. */
  *#each(lines: Lines): Generator<string> {
    for (const [line, count] of lines) {
      yield line;
      for (let time = 2; time <= count; time += 1) yield `${line}\n${time}`;
    }
  }

  #rarest(given: Arrangement): string[] {
    const enough = given.size - Math.ceil(NEAR_MATCH * given.size) + 1;
    const lines = [...this.#each(given.lines)].map(line => ({ line, common: this.#common.get(line) ?? 0 }));
    return lines
      .sort((a, b) => a.common - b.common || (a.line < b.line ? -1 : 1))
      .slice(0, enough)
      .map(({ line }) => line);
  }

  /** The likeness of each body that is at least NEAR_MATCH alike, by its place in `all`. */
  like(given: Arrangement): Map<number, number> {
    const found = new Map<number, number>();
    const seen = new Set<number>();
    for (const line of this.#rarest(given)) {
      for (const index of this.#under.get(line) ?? []) {
        if (seen.has(index)) continue;
        seen.add(index);
        const body = this.all[index] as Body;
        if (Math.min(given.size, body.size) < NEAR_MATCH * Math.max(given.size, body.size)) continue;
        const score = likeness(given, body);
        if (score >= NEAR_MATCH) found.set(index, score);
      }
    }
    return found;
  }
}

export function checkDuplicates(definition: Definition): Problem[] {
  const out = problemList();
  const cards = allCards(definition);
  const bodies = new Bodies(
    cards
      .filter(isComposite)
      .map(card => ({ card, ...arrangementOf(card.composition ?? []) }))
      .filter(body => body.size >= MIN_NODES),
  );
  for (const host of cards) {
    checkMarks(host, out);
    // A composite that is a twin of another as a whole is said to be one, whatever its parts are like.
    const twins = isComposite(host) ? bodies.like(arrangementOf(host.composition ?? [])) : new Map<number, number>();
    // The part most like each body, the first of them where several are as like.
    const best = new Map<number, { part: Part; score: number }>();
    for (const part of partsOf(host)) {
      for (const [index, score] of bodies.like(part)) {
        const held = best.get(index);
        if (held === undefined || score > held.score) best.set(index, { part, score });
      }
    }
    for (const index of [...new Set([...twins.keys(), ...best.keys()])].sort((a, b) => a - b)) {
      const composite = (bodies.all[index] as Body).card;
      if (composite.name === host.name) continue;
      const whole = twins.get(index);
      const { part, score } = best.get(index) ?? { part: undefined, score: 0 };
      const problem = whole !== undefined ? twinProblem(host, composite, whole) : part === undefined ? undefined : copyProblem(host, composite, part, score);
      if (problem !== undefined) out.push(problem);
    }
  }
  return out;
}
