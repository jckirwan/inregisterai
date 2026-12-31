import { isBind } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';

/** The atoms whose lists hold words as well as figures (0180, 0182), and the settings those lists are given in. */
const BOUND: Readonly<Record<string, readonly string[]>> = { plot: ['rows'], schedule: ['events', 'resources'] };
const NAMES = ['nameone', 'nametwo', 'namethree', 'namefour', 'namefive', 'namesix', 'nameseven', 'nameeight'] as const;
const TOOLS = ['earlier', 'later', 'back', 'forward', 'shorter', 'longer'] as const;

/**
 * Charts and schedules (0180, 0182).
 *
 * IR242 the rows of a plot, or the events or resources of a schedule, are typed into the page, words and all
 * IR243 a schedule that can be edited has no button for something a drag does
 * IR244 a series of a plot has no name, so its colour, pattern and shape are all that tell it from the others
 */
export function checkFigures(definition: Definition): Problem[] {
  const out = problemList();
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
      if (use === 'plot' && Array.isArray(props['series'])) {
        const unnamed = NAMES.slice(0, props['series'].length).filter(name => text[name] === undefined);
        if (unnamed.length > 0) {
          out.push(error('IR244', `"${card.name}" draws a series of a plot with no name, so its key and its table cannot say what it is.`, `${visit.where}.text`, `Give ${unnamed.map(name => `"${name}"`).join(', ')} from words or content.`));
        }
      }
    });
  }
  return out;
}
