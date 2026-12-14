import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

/** What `dom/tabs-sortable.dom.ts` saw. */
let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'tabs-sortable.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
}, 60_000);

describe('the tabs, a composition of a row, buttons, select-one and roving-focus (#174)', () => {
  test('a tab list named by its label, each tab tied to its panel, one stop for Tab, only the chosen panel shown', () => {
    expect(seen['tabsAria']).toEqual({
      name: 'Plan',
      roles: 'tab,tab,tab',
      selected: 'true,false,false',
      stops: '0,-1,-1',
      panels: 'tabpanel:0:true,tabpanel:0:true,tabpanel:0:true',
      shown: 'x--',
      words: 'Tab a,Tab b,Tab c',
      held: true,
    });
  });

  test('the looks are on the row, as steps: pill, numbers and their tone and gap, scroll, room per screen; the words on the buttons', () => {
    expect(seen['tabsLooks']).toEqual({
      row: ['ir:[&_button[aria-selected=true]]:bg-ir-highlight', 'ir:flex-nowrap', 'ir:overflow-x-auto', 'ir:ir-tabs-numbered', 'ir-gap-0', 'ir:sm:ir-gap-1', 'ir-tabpadding-2', 'ir:sm:ir-tabpadding-3', 'ir-numbergap-1', 'ir:sm:ir-numbergap-2', 'ir-numbertone-accent'],
      buttons: ['upper:wider:code:small', 'upper:wider:code:small', 'upper:wider:code:small'],
      faces: ['ir-face-code', 'ir-face-code', 'ir-face-code'],
      scroll: ['ir:[&>*]:shrink-0', 'ir:[&_button]:whitespace-nowrap'],
      plain: ['ir:border-ir-line', 'ir:flex-wrap'],
    });
  });

  test('Right, Left, End and Home choose at once and focus follows; the ends wrap; a click is raised as change', () => {
    expect(seen['tabsKeys']).toEqual({
      walk: ['false,true,false|1', 'false,false,true|2', 'true,false,false|0', 'false,false,true|2', 'false,false,true|2', 'true,false,false|0'],
      clicked: 'false,false,true',
      shown: '--x',
      heard: [{ selected: 3, key: 'c' }],
      shownPicture: { src: true, held: false },
    });
  });

  test('a picture in a hidden panel holds its address, and one drawn again while hidden is held too', () => {
    expect(seen['tabsPictures']).toEqual({ hiddenBefore: { src: false, held: true }, hiddenRedrawn: { src: false, held: true } });
  });

  test('a page that gives selected owns the choice; a tab that goes passes the choice to the one in its place', () => {
    expect(seen['tabsOwned']).toEqual({
      start: 'false,true,false',
      clicked: 'false,true,false',
      followed: 'false,false,true',
      gone: { owned: 'false,false,true', own: 'false,false,true', words: 'Tab a,Tab b,Tab d' },
      reordered: 'Tab d,Tab a,Tab b|true,false,false',
    });
  });

  test('Left and Right turn round in a language read right to left', () => {
    expect(seen['tabsRtl']).toEqual(['false,true,false', 'true,false,false', 'false,false,true']);
  });

  test('a dialog that resets its tabs opens on the first tab each time', () => {
    expect(seen['tabsReset']).toEqual({ picked: 'false,false,true', after: 'true,false,false' });
  });
});

describe('the sortable list, a composition of a list, icon buttons, announce and reorder (#174)', () => {
  test('a named list of items, each with move buttons named by its words; the end ones are inert in place', () => {
    expect(seen['sortableStart']).toEqual({
      name: 'Plan',
      items: 'A,B,C',
      roles: true,
      labels: 'Move up A,Move down A,Move up B,Move down B,Move up C,Move down C',
      reach: '-dudu-',
      taps: 'compact|roomy',
      symbols: 'true,false',
    });
  });

  test('a move keeps focus on the button used, or the other one at an end, says the new place, and raises reorder', () => {
    expect(seen['sortableMoves']).toEqual({
      afterPress: { items: 'B,A,C', reach: '-dudu-', focus: 'Move down A', spoken: 'Position 2 of 3', heard: { key: 'a', from: 1, to: 2, order: ['b', 'a', 'c'] } },
      atEnd: { items: 'B,C,A', reach: '-dudu-', focus: 'Move up A', spoken: 'Position 3 of 3' },
      byKey: { items: 'B,A,C', focus: 'Move up A', spoken: 'Position 2 of 3' },
      changed: 'A,C,D',
      reachChanged: '-dudu-',
    });
  });

  test('a page that gives order owns it: a move asks, and the list follows the page', () => {
    expect(seen['sortableOwned']).toEqual({ start: 'C,A,D', asked: 'C,A,D', heard: { key: 'c', from: 1, to: 2, order: ['a', 'c', 'd'] }, followed: 'A,C,D' });
  });

  test('nothing is said on the console', () => {
    expect(seen['errors']).toEqual([]);
  });
});
