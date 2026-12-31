import { childLists, isBind } from '@inregister/definition';
import type { CompositionNode, Definition, Floor, Tokens } from '@inregister/definition';
import { allCards } from './walk.ts';

/** The words that stay the page's own on the faint wash, so each is held on it. */
const PAGE_WORDS = ['--color-text', '--color-muted', '--color-secondary', '--color-action', '--color-accent', '--color-danger', '--color-success', '--color-warning'];

/** Whether a wash given as `value` can be the faint one. A value from state counts only where it names the step. */
const namesFaint = (value: unknown): boolean => value === 'faint' || (isBind(value) && JSON.stringify(value).includes('"faint"'));

/** Whether any page, composition or variant asks for the faint wash. */
export function faintAsked(definition: Definition): boolean {
  const asks = (node: CompositionNode): boolean =>
    namesFaint(node.props?.['wash']) ||
    Object.values(node.reach ?? {}).some(settings => namesFaint((settings as Readonly<Record<string, unknown>> | undefined)?.['wash'])) ||
    childLists(node).some(([, children]) => children.some(asks));
  return (
    allCards(definition).some(card => (card.composition ?? []).some(asks)) ||
    Object.values(definition.variants ?? {}).some(set => Object.values(set.variants ?? {}).some(body => namesFaint(body?.settings?.['wash'])))
  );
}

/**
 * The floors of the fills a page or a brand asks for: the page's own words on the faint wash, where it is drawn or the brand
 * sets it, and the words of a selected tree item on a fill the brand gives it. A brand is not held to a look no page draws.
 */
export function fillFloors(definition: Definition, tokens: Tokens, asked: boolean): readonly Floor[] {
  const own = (name: string): boolean => tokens[name] !== undefined && tokens[name] !== definition.optionalSettings[name]?.default;
  const floors: Floor[] = [];
  if (asked || own('--wash-faint')) {
    const why = 'The page keeps its own words on the faint wash, so each must be readable on it. A lighter "--wash-faint" is the usual fix.';
    for (const text of PAGE_WORDS) floors.push({ text, on: '--wash-faint', min: 4.5, kind: 'text', why });
    for (const text of ['--field-line', '--pick-line']) floors.push({ text, on: '--wash-faint', min: 3, kind: 'non-text', why: 'The edge of a field or a tick must be seen on the faint wash.' });
  }
  if (own('--tree-selected-surface')) floors.push({ text: '--color-text', on: '--tree-selected-surface', min: 4.5, kind: 'text', why: 'The words of a selected tree item must be readable on its fill.' });
  return floors;
}
