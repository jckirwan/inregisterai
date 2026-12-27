import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition, PageCard } from '@inregister/definition';
import { check } from '../src/index.ts';
import type { Problem } from '../src/index.ts';

export const ROOT = join(import.meta.dir, '..', '..', '..');

/**
 * How long one test may run. Each test here runs the whole check over the whole sample, once or a few times. That is real
 * work: about a fifth of a second on a quiet machine, and many times that on a busy one, so bun's five seconds are not
 * enough there. Nothing here waits on a clock; the limit only ends a test that has stuck. Each file sets it for itself
 * with `setDefaultTimeout(WHOLE_CHECK_LIMIT)`, as bun keeps the limit per file.
 */
export const WHOLE_CHECK_LIMIT = 60_000;

/** The sample definition, read once. Tests clone it and never change it. */
export const SAMPLE: Definition = loadDefinition(join(ROOT, 'definition'));

/** The same shape with every `readonly` taken off, so a test can change one thing. */
export type Mutable<T> = T extends object ? { -readonly [K in keyof T]: Mutable<T[K]> } : T;

/** Clones the sample, lets the test change it, and returns what the check says. */
export function checkWith(change: (definition: Mutable<Definition>) => void): Problem[] {
  const copy = structuredClone(SAMPLE) as Mutable<Definition>;
  change(copy);
  return check(copy as Definition);
}

/**
 * Takes the sample's more contrast sides off a test's own copy (0130). A test that writes a brand's settings straight into
 * the definition leaves them marked as filled, so a side laid over it fills them again, which no loader or door does.
 */
export function dropContrastSides(definition: Mutable<Definition>): void {
  const sides = definition.sides as Record<string, unknown> | undefined;
  delete sides?.['more-contrast'];
  delete sides?.['dark.more-contrast'];
}

export function codes(problems: readonly Problem[]): string[] {
  return problems.map(problem => problem.code);
}

/** Finds an entry by name, or fails the test. */
export function entry(definition: Mutable<Definition>, name: string): Mutable<BlockCard | PageCard> {
  const found = definition.entries[name];
  if (found === undefined) throw new Error(`no entry called ${name}`);
  return found;
}

/** Follows slot names and indexes down from a card's first node. `nodeAt(card, 'main', 0)` is the first node in the root's "main" slot. */
export function nodeAt(card: Mutable<BlockCard | PageCard>, ...path: readonly (string | number)[]): Mutable<CompositionNode> {
  let node = card.composition?.[0];
  for (let index = 0; index < path.length; index += 2) {
    node = node?.slots?.[String(path[index])]?.[Number(path[index + 1])];
  }
  if (node === undefined) throw new Error(`no node at ${path.join('.')} in ${card.name}`);
  return node;
}

/** Adds a page called "test-page" that puts the given nodes in the page shell. */
export function addPage(definition: Mutable<Definition>, nodes: readonly CompositionNode[], extra: Partial<Omit<PageCard, 'file'>> = {}): void {
  const page: PageCard = {
    name: 'test-page',
    level: 'page',
    kind: 'composition',
    route: '/test',
    purpose: 'A page made by a test.',
    composition: [{ use: 'page-shell', slots: { main: nodes } }],
    file: 'pages/test.json',
    ...extra,
  };
  definition.entries[page.name] = structuredClone(page) as Mutable<PageCard>;
}

/** Adds a composite card made by a test. */
export function addComposite(definition: Mutable<Definition>, card: Omit<BlockCard, 'file' | 'kind' | 'purpose'>): void {
  const full: BlockCard = { kind: 'composition', purpose: 'A composite made by a test.', file: `compositions/${card.name}.json`, ...card };
  definition.entries[full.name] = structuredClone(full) as Mutable<BlockCard>;
}

/** What the check says about the sample with one page added. */
export function checkPage(nodes: readonly CompositionNode[], extra: Partial<Omit<PageCard, 'file'>> = {}): Problem[] {
  return checkWith(definition => addPage(definition, nodes, extra));
}
