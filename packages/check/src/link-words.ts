import { childLists, handledParts, isBind, ownValue } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { variantSettings } from './variants.ts';
import { allCards } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * IR197: a link with no line at rest stands among words on one line, where only its colour would mark it (WCAG 1.4.1, 0272).
 *
 * A link that stands alone, such as a card's title, a link of a navigation or one of a list of links, is found by its place, the
 * pointer and the focus ring, so it may drop its line at any weight and in any tone. In running words it may not, unless it is
 * bold or heavy. The words of a line are read through what is on it: a row or an inline list, the compositions placed there and
 * what fills their slots. A stack, a card or any other block starts lines of its own, so nothing in it is beside what is outside.
 */

/** The atoms whose words are part of a sentence when a link stands beside them. */
const WORDS = ['text', 'highlight', 'inline-code', 'key', 'quote'];
const HEAVY = ['bold', 'heavy'];
/** The most parts read. A definition that passes it is held on what was read. */
const MOST_WORK = 200_000;

type Settings = Readonly<Record<string, unknown>>;

/** Where a part stands: the values of the composition it is in, what reaches into its parts, and what fills its slots. */
interface Scope {
  readonly props: Settings | undefined;
  readonly reach: Readonly<Record<string, Settings>>;
  readonly slots: Readonly<Record<string, readonly CompositionNode[]>>;
  /** The scope the slot contents were written in. */
  readonly outer: Scope | undefined;
  readonly card: Card;
  readonly open: ReadonlySet<string>;
}

interface Bare {
  readonly card: Card;
  readonly where: string;
  readonly block: string;
}

interface Line {
  words: boolean;
  readonly bare: Bare[];
}

/** What a setting may be drawn as: its value, both answers of a match, or `unknown` for any other bind. */
function possible(value: unknown, scope: Scope): readonly unknown[] | 'unknown' {
  if (!isBind(value)) return [value];
  if (value.via === 'match') {
    const answers = [value.args?.['then'], value.args?.['else']].map(one => possible(one, scope));
    return answers.includes('unknown') ? 'unknown' : answers.flatMap(one => one as unknown[]);
  }
  const from = value.via === undefined && value.as === undefined ? /^props\.([^.]+)$/.exec(value.$bind)?.[1] : undefined;
  // A composition read on its own has no use to say what its settings hold. Each use is read with its own.
  if (from !== undefined && scope.props !== undefined) return [ownValue(scope.props, from)];
  return from !== undefined ? [undefined] : 'unknown';
}

/** Whether the link may be drawn with no line at rest and not be heavier than the words round it. */
function mayBeBare(settings: Settings, scope: Scope): boolean {
  const underline = possible(settings['underline'], scope);
  if (underline !== 'unknown' && !underline.some(one => one === 'none' || one === 'hover')) return false;
  const weight = possible(settings['weight'], scope);
  return weight === 'unknown' || !weight.every(one => HEAVY.includes(String(one)));
}

const isLine = (node: CompositionNode): boolean => node.use === 'row' || (node.use === 'list' && node.props?.['kind'] === 'inline');

export function checkLinkWords(definition: Definition): Problem[] {
  // Nothing drops a line anywhere: nothing to read.
  const placed = Object.values(definition.entries).map(card => ('composition' in card ? card.composition : undefined));
  if (!JSON.stringify([placed, definition.variants]).includes('"underline"')) return [];
  let work = 0;
  const found = new Map<string, Bare>();

  /** Reads one part. `line` is the line it stands on, when it is on one. */
  const read = (node: CompositionNode, where: string, scope: Scope, line: Line | undefined): void => {
    if ((work += 1) > MOST_WORK) return;
    // A slot of the composition: what the use put there stands here, on this line.
    if (node.outlet !== undefined && scope.outer !== undefined) {
      for (const [index, child] of (scope.slots[node.outlet] ?? []).entries()) read(child, `${where}.${node.outlet}[${index}]`, scope.outer, line);
    }
    const name = node.use;
    if (name === undefined) {
      for (const [slot, children] of childLists(node)) children.forEach((child, index) => read(child, `${where}.${slot}[${index}]`, scope, line));
      return;
    }
    const reached = node.handle === undefined ? undefined : ownValue(scope.reach, node.handle);
    const own: Settings = { ...node.props, ...reached };
    const settings: Settings = { ...variantSettings(definition, name, own['variant']), ...own };
    if (line !== undefined && WORDS.includes(name) && settings['unseen'] !== true) line.words = true;
    const linkish = name === 'link' || (name === 'outside-link' && settings['look'] !== 'button') || (name === 'heading' && (settings['to'] !== undefined || settings['href'] !== undefined));
    if (line !== undefined && linkish && mayBeBare(settings, scope)) line.bare.push({ card: scope.card, where, block: name });

    const used = ownValue(definition.entries, name);
    if (used !== undefined && used.kind !== 'coded') {
      if (scope.open.has(used.name)) return;
      const parts = handledParts(used.composition);
      const given: Record<string, unknown> = {};
      for (const [setting, value] of Object.entries(settings)) {
        const answers = possible(value, scope);
        given[setting] = answers === 'unknown' || answers.length !== 1 ? value : answers[0];
      }
      const reach = Object.fromEntries(Object.entries((node.reach ?? {}) as Record<string, Settings>).filter(([handle]) => parts.has(handle)));
      const inner: Scope = { props: given, reach, slots: node.slots ?? {}, outer: scope, card: used, open: new Set([...scope.open, used.name]) };
      (used.composition ?? []).forEach((child, index) => read(child, `composition[${index}]`, inner, line));
      return;
    }
    const starts = isLine(node);
    const on = starts ? (line ?? { words: false, bare: [] }) : name === 'list' ? line : undefined;
    for (const [slot, children] of childLists(node)) children.forEach((child, index) => read(child, `${where}.${slot}[${index}]`, scope, on));
    if (starts && line === undefined && on?.words === true) for (const one of on.bare) found.set(`${one.card.name} ${one.where}`, one);
  };

  for (const card of allCards(definition)) {
    if ('kind' in card && card.kind === 'coded') continue;
    const scope: Scope = { props: undefined, reach: {}, slots: {}, outer: undefined, card, open: new Set([card.name]) };
    (card.composition ?? []).forEach((child, index) => read(child, `composition[${index}]`, scope, undefined));
  }

  const out = problemList();
  for (const { card, where, block } of found.values()) {
    out.push(error('IR197', `"${card.name}" places ${block === 'outside-link' ? 'an' : 'a'} "${block}" with no line under it among words on one line, where only its colour would mark it (WCAG 1.4.1).`, `${card.file}: ${where}`, `Keep the line ("underline": "line"), draw the link bold ("weight": "bold"), or give it a line of its own, such as under the words in a stack.`));
  }
  return out;
}
