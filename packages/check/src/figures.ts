import { isBind } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';

/** The atoms whose lists hold words as well as figures (0180, 0182), and the settings those lists are given in. */
const BOUND: Readonly<Record<string, readonly string[]>> = { plot: ['rows'], schedule: ['events', 'resources'] };
const NAMES = ['nameone', 'nametwo', 'namethree', 'namefour', 'namefive', 'namesix', 'nameseven', 'nameeight'] as const;
const TOOLS = ['earlier', 'later', 'back', 'forward', 'shorter', 'longer'] as const;

/** A plot, as the use of a block sees it: the setting its series come from, and the text that names each one. */
interface Chart {
  readonly series: string | undefined;
  readonly names: readonly string[];
}
/** Stands for a name the block gives by itself, or asks for with a rule of its own. */
const NAMED = '';

/** The plots a use draws: the atom's own, or those in a composition that hands on the series it is given. */
function chartsFor(definition: Definition): (use: string) => readonly Chart[] {
  const known = new Map<string, readonly Chart[]>([['plot', [{ series: 'series', names: NAMES }]]]);
  const handed = (value: unknown, from: string): string | undefined => (isBind(value) && value.$bind.startsWith(`${from}.`) ? value.$bind.slice(from.length + 1) : undefined);
  const chartsOf = (use: string): readonly Chart[] => {
    const seen = known.get(use);
    if (seen !== undefined) return seen;
    // Set first, so a block that holds itself, which another rule refuses, ends here.
    known.set(use, []);
    const card = Object.hasOwn(definition.entries, use) ? definition.entries[use] : undefined;
    const found: Chart[] = [];
    if (card !== undefined && card.level === 'block' && card.composition !== undefined) {
      const words = card.text ?? {};
      walkCard(definition, card, ({ node }) => {
        if (node.use === undefined) return;
        for (const { series, names } of chartsOf(node.use)) {
          const from = series === undefined ? undefined : handed(node.props?.[series], 'props');
          if (from === undefined) continue;
          found.push({
            series: from,
            names: names.map(name => {
              if (name === NAMED) return NAMED;
              const word = handed(node.text?.[name], 'text');
              // A name the block never hands on is asked for by the name the plot has for it.
              if (word === undefined) return node.text?.[name] === undefined ? name : NAMED;
              return Object.hasOwn(words, word) && words[word]?.required === true ? NAMED : word;
            }),
          });
        }
      });
    }
    known.set(use, found);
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
      for (const { series, names } of chartsOf(use)) {
        const given = series === undefined ? undefined : props[series];
        if (!Array.isArray(given)) continue;
        const unnamed = names.slice(0, given.length).filter(name => name !== NAMED && text[name] === undefined);
        if (unnamed.length > 0) {
          out.push(error('IR244', `"${card.name}" draws a series of a plot with no name, so its key and its table cannot say what it is.`, `${visit.where}.text`, `Give ${unnamed.map(name => `"${name}"`).join(', ')} from words or content.`));
        }
      }
    });
  }
  return out;
}
