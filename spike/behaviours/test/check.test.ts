import { describe, expect, test } from 'bun:test';
import { checkComposition } from '../src/check.ts';
import type { CompositionCard, Node } from '../src/compose.ts';
import dialog from '../compositions/dialog.json' with { type: 'json' };
import tabs from '../compositions/tabs.json' with { type: 'json' };

const dialogCard = dialog as unknown as CompositionCard;
const tabsCard = tabs as unknown as CompositionCard;
const codes = (card: CompositionCard): string[] => checkComposition(card, 'compositions/x.json').map(problem => problem.code);
/** A copy of a card with its first node changed. */
const withRoot = (card: CompositionCard, change: (root: Node) => Node): CompositionCard => ({ ...card, composition: [change(structuredClone(card.composition[0]) as Node)] });

describe('spike check rules for composed molecules', () => {
  test('the composed dialog and tabs pass', () => {
    expect(codes(dialogCard)).toEqual([]);
    expect(codes(tabsCard)).toEqual([]);
  });

  test('IR143: trap-focus with no dismiss and no close press has no way out', () => {
    const noWayOut = withRoot(dialogCard, root => {
      const stripped = JSON.parse(JSON.stringify(root).replaceAll('{"set":{"local.open":false}},', '')) as Node;
      return { ...stripped, behaviours: (stripped.behaviours ?? []).filter(one => one.use !== 'dismiss'), on: {} };
    });
    expect(codes(noWayOut)).toEqual(['IR143']);
  });

  test('IR143 is satisfied by a close press alone', () => {
    const pressOnly = withRoot(dialogCard, root => ({ ...root, behaviours: (root.behaviours ?? []).filter(one => one.use !== 'dismiss'), on: {} }));
    expect(codes(pressOnly)).toEqual([]);
  });

  test('IR144: tabs whose panels are not one per control', () => {
    const noPanels = JSON.parse(JSON.stringify(tabsCard).replace('"ref":"panel",', '')) as CompositionCard;
    expect(codes(noPanels)).toContain('IR144');
  });

  test('IR145: two behaviours on one atom that take the same keys', () => {
    const twice = JSON.parse(JSON.stringify(tabsCard).replace('{"use":"roving-focus","with":{"current":"@local.selected"}}', '{"use":"roving-focus","with":{"current":"@local.selected"}},{"use":"roving-focus","with":{"current":"@local.selected"}}')) as CompositionCard;
    expect(codes(twice).filter(code => code === 'IR145').length).toBeGreaterThan(0);
  });

  test('IR146: a value a behaviour does not read, and an event nothing raises', () => {
    const wrong = withRoot(dialogCard, root => ({ ...root, behaviours: [...(root.behaviours ?? []), { use: 'dismiss', with: { open: '@local.open' } }], on: { ...root.on, toggle: { set: { 'local.open': true } } } }));
    expect(codes(wrong)).toEqual(expect.arrayContaining(['IR146', 'IR146', 'IR145']));
  });

  test('IR304: setting or reading a local the card does not declare', () => {
    const undeclared = JSON.parse(JSON.stringify(dialogCard).replaceAll('local.open', 'local.shown')) as CompositionCard;
    expect(codes(undeclared)).toContain('IR304');
  });
});
