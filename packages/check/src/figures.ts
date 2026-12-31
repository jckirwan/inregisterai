import { isBind } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';

/** The atoms whose lists hold words as well as figures (0180, 0182), and the settings those lists are given in. */
const BOUND: Readonly<Record<string, readonly string[]>> = { plot: ['rows'], schedule: ['events', 'resources'], 'data-tree': ['items', 'data'] };
const NAMES = ['nameone', 'nametwo', 'namethree', 'namefour', 'namefive', 'namesix', 'nameseven', 'nameeight'] as const;
const TOOLS = ['earlier', 'later', 'back', 'forward', 'shorter', 'longer'] as const;
const ZOOM = ['zoomin', 'zoomout', 'earlier', 'later'] as const;

/**
 * The plots a use of a block draws, by the setting their series come from: for each series in turn, the texts that name it.
 * They are joined for each setting, never listed one by one, so blocks nested in blocks add to the work and do not multiply it.
 */
type Charts = ReadonlyMap<string, readonly ReadonlySet<string>[]>;

/** The atom's own, or those in a composition that hands on the series it is given. */
function chartsFor(definition: Definition): (use: string) => Charts {
  const known = new Map<string, Charts>([['plot', new Map([['series', NAMES.map(name => new Set([name]))]])]]);
  const handed = (value: unknown, from: string): string | undefined => (isBind(value) && value.$bind.startsWith(`${from}.`) ? value.$bind.slice(from.length + 1) : undefined);
  const chartsOf = (use: string): Charts => {
    const seen = known.get(use);
    if (seen !== undefined) return seen;
    const found = new Map<string, Set<string>[]>();
    // Set first, so a block that holds itself, which another rule refuses, ends here.
    known.set(use, found);
    const card = Object.hasOwn(definition.entries, use) ? definition.entries[use] : undefined;
    if (card === undefined || card.level !== 'block' || card.composition === undefined) return found;
    const words = card.text ?? {};
    walkCard(definition, card, ({ node }) => {
      if (node.use === undefined || node.use === use) return;
      for (const [series, names] of chartsOf(node.use)) {
        const from = handed(node.props?.[series], 'props');
        if (from === undefined) continue;
        const mine = found.get(from) ?? NAMES.map(() => new Set<string>());
        found.set(from, mine);
        names.forEach((texts, at) => {
          for (const name of texts) {
            const given = node.text?.[name];
            const word = handed(given, 'text');
            // A name the block never hands on is asked for by the name the plot has for it. One it gives by itself, or
            // asks for with a rule of its own, is there.
            if (given === undefined) mine[at]?.add(name);
            else if (word !== undefined && !(Object.hasOwn(words, word) && words[word]?.required === true)) mine[at]?.add(word);
          }
        });
      }
    });
    return found;
  };
  return chartsOf;
}

/**
 * Charts and schedules (0180, 0182).
 *
 * IR242 the rows of a plot, or the events or resources of a schedule, are typed into the page, words and all
 * IR243 a schedule that can be edited has no button for something a drag does
 * IR244 a series of a plot has no name, so its colour, pattern and shape are all that tell it from the others,
 *       in the plot itself or in a block that hands its series on
 * IR283 a plot that can be zoomed has no button for something a pinch or a drag does
 */
export function checkFigures(definition: Definition): Problem[] {
  const out = problemList();
  const chartsOf = chartsFor(definition);
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => {
      const { use, props = {}, text = {}, slots = {} } = visit.node;
      if (use === undefined) return;
      for (const name of Object.hasOwn(BOUND, use) ? BOUND[use]! : []) {
        if (props[name] !== undefined && !isBind(props[name])) {
          out.push(error('IR242', `"${card.name}" types the "${name}" of a ${use} into the page, so the words in it are in no language's content.`, `${visit.where}.props.${name}`, `Put the list in the page's content, or take it from an answer, and bind it, such as { "$bind": "content.${name}" }.`));
        }
      }
      if (use === 'schedule' && props['edit'] !== undefined && props['edit'] !== false) {
        const missing = TOOLS.filter(slot => (slots[slot] ?? []).length === 0);
        if (missing.length > 0) {
          out.push(error('IR243', `"${card.name}" lets a schedule be edited with no button in ${missing.map(slot => `"${slot}"`).join(', ')}, so some of it can only be done by dragging or with keys.`, `${visit.where}.slots`, 'Put a button in each of the slots earlier, later, back, forward, shorter and longer.'));
        }
      }
      if (use === 'plot' && props['zoom'] !== undefined && props['zoom'] !== false) {
        const missing = ZOOM.filter(slot => (slots[slot] ?? []).length === 0);
        if (missing.length > 0) {
          out.push(error('IR283', `"${card.name}" lets a plot be zoomed with no button in ${missing.map(slot => `"${slot}"`).join(', ')}, so some of it can only be done by pinching, dragging or with keys.`, `${visit.where}.slots`, 'Put a button in each of the slots zoomin, zoomout, earlier and later.'));
        }
      }
      for (const [series, names] of chartsOf(use)) {
        const given = props[series];
        if (!Array.isArray(given)) continue;
        const unnamed = [...new Set(names.slice(0, given.length).flatMap(texts => [...texts]))].filter(name => text[name] === undefined);
        if (unnamed.length > 0) {
          out.push(error('IR244', `"${card.name}" draws a series of a plot with no name, so its key and its table cannot say what it is.`, `${visit.where}.text`, `Give ${unnamed.map(name => `"${name}"`).join(', ')} from words or content.`));
        }
      }
    });
  }
  return out;
}
