import { childLists, stepSetting } from '@inregister/definition';
import type { CompositionNode, Definition, Floor } from '@inregister/definition';
import { allCards } from './walk.ts';

/**
 * The floors a menu's rows are held to (0176): a row with a tone, and the quiet words at a row's far end, on the fill under a
 * pointer or focus and on the menu's own surface. Only for what some menu asks for, so no brand is held to a look nobody draws.
 */
/** The blocks that are a menu: the ones whose own composition carries the `menu-role` behaviour, whatever they are called. */
function menusOf(definition: Definition): ReadonlySet<string> {
  const isMenu = (nodes: readonly CompositionNode[]): boolean => nodes.some(node => hasRole(node) || childLists(node).some(([, children]) => isMenu(children)));
  return new Set(allCards(definition).filter(card => isMenu(card.composition ?? [])).map(card => card.name));
}

const hasRole = (node: CompositionNode): boolean => (node.behaviours ?? []).some(one => one.use === 'menu-role');

export function menuFloors(definition: Definition): Floor[] {
  const tones = new Set<string>();
  let hint = false;
  const scale = definition.scales['tone'];
  const menus = menusOf(definition);
  const visit = (nodes: readonly CompositionNode[], inMenu: boolean): void => {
    for (const node of nodes) {
      const within = inMenu || hasRole(node) || (node.use !== undefined && menus.has(node.use));
      if (node.use === 'button') {
        hint ||= within && node.text?.['hint'] !== undefined;
        const tone = node.props?.['tone'];
        if (within && typeof tone === 'string' && scale !== undefined && scale.steps.map(String).includes(tone)) tones.add(stepSetting(scale, tone));
      }
      for (const [, children] of childLists(node)) visit(children, within);
    }
  };
  for (const card of allCards(definition)) visit(card.composition ?? [], false);
  const floors: Floor[] = [];
  for (const on of ['--highlight-surface', '--color-overlay']) {
    for (const text of tones) floors.push({ text, on, min: 4.5, kind: 'text', why: 'A menu row with a tone must be readable, also under a pointer.' });
    if (hint) floors.push({ text: '--color-muted', on, min: 4.5, kind: 'text', why: 'The words at the far end of a menu row must be readable, also under a pointer.' });
  }
  return floors;
}
