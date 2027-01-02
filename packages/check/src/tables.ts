import type { CompositionNode, Definition } from '@inregister/definition';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';

/**
 * Tables that could not be drawn as written (0186).
 *
 * IR247 a `table` puts nothing in `headers` and has no `columncount`, so it has no columns and draws nothing
 * IR248 `groupspans`, the `groups` slot and the column heads do not fit each other
 */
export function checkTables(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    if (definition.locked.includes(card.name)) continue;
    walkCard(definition, card, ({ node, where }) => {
      if (node.use !== 'table') return;
      const heads = node.slots?.['headers'] ?? [];
      // A table with no column heads says how many columns it has (0253).
      if (heads.length === 0 && node.props?.['columncount'] !== undefined) return;
      if (heads.length === 0) {
        out.push(error('IR247', `A "table" in "${card.name}" has no headers, so it draws nothing.`, `${where}.slots`, 'Put one block for each column in its "headers" slot.'));
        return;
      }
      grouped(card.name, node, heads, where, out);
    });
  }
  return out;
}

/** Whether a list of nodes is one block for each entry: none is repeated or drawn only sometimes. */
const counted = (nodes: readonly CompositionNode[]): boolean => nodes.every(node => node.use !== undefined && node.each === undefined && node.when === undefined);

function grouped(card: string, node: CompositionNode, heads: readonly CompositionNode[], where: string, out: Problem[]): void {
  const written = node.props?.['groupspans'];
  const groups = node.slots?.['groups'] ?? [];
  const wrong = (message: string, fix: string): void => void out.push(error('IR248', `A "table" in "${card}" ${message}.`, `${where}.props.groupspans`, fix));
  if (written === undefined) {
    // Keys, one for each column, name the groups from data (0218), so nothing is counted here.
    if (groups.length > 0 && node.props?.['groupkeys'] === undefined) wrong('has groups and no "groupspans", so nothing says which columns each group names', 'Add "groupspans", such as "2 3": the number of columns under each group.');
    return;
  }
  if (typeof written !== 'string') return;
  const entries = written.split(/\s+/).filter(entry => entry !== '');
  if (entries.some(entry => entry !== '-' && !/^[1-9]\d*$/.test(entry))) {
    wrong(`has the groupspans "${written}", which is not numbers and "-"`, 'Write a number of columns for each group and "-" for a column with none, such as "- 2 3".');
    return;
  }
  const named = entries.filter(entry => entry !== '-').length;
  if (counted(groups) && groups.length !== named) wrong(`names ${named} groups in "groupspans" and has ${groups.length} in "groups"`, 'Give one block in "groups" for each number in "groupspans".');
  const columns = entries.reduce((sum, entry) => sum + (entry === '-' ? 1 : Number(entry)), 0);
  if (counted(heads) && columns !== heads.length) wrong(`has groupspans over ${columns} columns and ${heads.length} column heads`, 'Make the numbers, with one for each "-", add up to the number of blocks in "headers".');
}
