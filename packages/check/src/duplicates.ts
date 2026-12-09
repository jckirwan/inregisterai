import { isPage } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { error } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * Duplicates: the defence against rebuilding something that already exists.
 *
 * IR401 part of a page or composite arranges blocks exactly the way an existing composite does
 * IR402 part of a page or composite arranges blocks nearly the way an existing composite does
 * IR403 two composites have bodies that match each other, exactly or nearly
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

interface Candidate {
  readonly forest: Forest;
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
    for (const [name, children] of Object.entries(node.slots ?? {})) {
      if (Array.isArray(children)) addLines(children, node.use ?? 'outlet', name, into);
    }
  }
}

function linesOf(forest: Forest): Lines {
  const lines = new Map<string, number>();
  addLines(forest, '^', '', lines);
  return lines;
}

function size(lines: Lines): number {
  let total = 0;
  for (const count of lines.values()) total += count;
  return total;
}

/** Lines in both, divided by lines in either. */
export function likeness(a: Lines, b: Lines): number {
  let both = 0;
  for (const [line, count] of a) both += Math.min(count, b.get(line) ?? 0);
  const either = size(a) + size(b) - both;
  return either === 0 ? 0 : both / either;
}

/** Every part of a card that could be a rebuilt composite: each node with what is under it, and each list of siblings. */
function partsOf(card: Card): Candidate[] {
  const parts: Candidate[] = [];
  const visit = (forest: Forest, where: string): void => {
    if (forest.length > 1) parts.push({ forest, where });
    forest.forEach((node, index) => {
      const here = `${where}[${index}]`;
      parts.push({ forest: [node], where: here });
      for (const [slot, children] of Object.entries(node.slots ?? {})) {
        if (Array.isArray(children)) visit(children, `${here}.slots.${slot}`);
      }
    });
  };
  visit(card.composition ?? [], `${card.file}: composition`);
  return parts;
}

function isComposite(card: Card): boolean {
  return !isPage(card) && (card.composition ?? []).length > 0;
}

function saysDistinct(card: Card, other: Card): boolean {
  return (card.distinctFrom ?? []).some(entry => entry.name === other.name && typeof entry.reason === 'string' && entry.reason.trim() !== '');
}

function percent(score: number): string {
  return `${Math.round(score * 100)}%`;
}

function distinctHint(card: Card, other: Card): string {
  return `If it really is a different thing, add "distinctFrom" to the card of "${card.name}", naming "${other.name}" and giving the reason.`;
}

function twinProblem(host: Card, composite: Card, score: number): Problem | undefined {
  if (host.name > composite.name) return undefined;
  const where = `${host.file} and ${composite.file}`;
  if (score === 1) {
    return error('IR403', `"${host.name}" and "${composite.name}" arrange the same blocks in the same way. They are the same thing under two names.`, where, 'Keep one of them and use it in both places.');
  }
  if (saysDistinct(host, composite) || saysDistinct(composite, host)) return undefined;
  return error(
    'IR403',
    `"${host.name}" and "${composite.name}" arrange their blocks in nearly the same way (${percent(score)} alike).`,
    where,
    `Keep one of them and use it in both places. ${distinctHint(host, composite)}`,
  );
}

function bestPart(parts: readonly Candidate[], body: Lines): { part: Candidate; score: number } | undefined {
  let best: { part: Candidate; score: number } | undefined;
  for (const part of parts) {
    const lines = linesOf(part.forest);
    if (size(lines) < MIN_NODES) continue;
    const score = likeness(lines, body);
    if (best === undefined || score > best.score) best = { part, score };
  }
  return best;
}

function copyProblem(host: Card, composite: Card, part: Candidate, score: number): Problem | undefined {
  if (score === 1) {
    return error(
      'IR401',
      `Part of "${host.name}" arranges blocks exactly the way "${composite.name}" already does. It has been rebuilt from scratch.`,
      part.where,
      `Use "${composite.name}" here. ${composite.purpose}`,
    );
  }
  if (saysDistinct(host, composite)) return undefined;
  return error(
    'IR402',
    `Part of "${host.name}" arranges blocks nearly the way "${composite.name}" already does (${percent(score)} alike). It looks rebuilt from scratch, slightly differently.`,
    part.where,
    `Use "${composite.name}" here. ${distinctHint(host, composite)}`,
  );
}

function compare(host: Card, parts: readonly Candidate[], composite: Card): Problem | undefined {
  const body = linesOf(composite.composition ?? []);
  if (size(body) < MIN_NODES) return undefined;
  if (isComposite(host)) {
    const whole = likeness(linesOf(host.composition ?? []), body);
    if (whole >= NEAR_MATCH) return twinProblem(host, composite, whole);
  }
  const best = bestPart(parts, body);
  if (best === undefined || best.score < NEAR_MATCH) return undefined;
  return copyProblem(host, composite, best.part, best.score);
}

export function checkDuplicates(definition: Definition): Problem[] {
  const out: Problem[] = [];
  const cards = allCards(definition);
  const composites = cards.filter(isComposite);
  for (const host of cards) {
    const parts = partsOf(host);
    for (const composite of composites) {
      if (composite.name === host.name) continue;
      const problem = compare(host, parts, composite);
      if (problem !== undefined) out.push(problem);
    }
  }
  return out;
}
