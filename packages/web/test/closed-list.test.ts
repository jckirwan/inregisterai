import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'closed-list.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen['errors'] === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

describe('the behaviours that finish the closed list (0165)', () => {
  test('draw and act with no warning', () => {
    expect(seen['errors']).toEqual([]);
  });

  test('tree-keys: each item says its role, level, place and state, and one is a stop for Tab', () => {
    expect(seen['tree'].first).toEqual({
      name: 'Files',
      // role, aria-level, aria-posinset, aria-setsize, aria-expanded, tabindex, aria-current
      docs: 'treeitem 1 1 2 false -1 -',
      guide: 'treeitem 2 1 2 - -1 -',
      notes: 'treeitem 3 1 1 - -1 -',
      readme: 'treeitem 1 2 2 - 0 true',
      groups: 2,
    });
    expect(seen['tree'].stops).toBe(1);
  });

  test('tree-keys: the arrows open, enter, leave and fold a branch, and a letter jumps', () => {
    expect(seen['tree'].path).toEqual([
      'ArrowUp button:docs',
      'ArrowRight button:docs',
      'ArrowRight button:guide',
      'ArrowDown button:old',
      'ArrowRight button:old',
      'ArrowRight button:notes',
      'ArrowLeft button:old',
      'ArrowLeft button:old',
      'Home button:docs',
      'End button:readme',
      'd button:docs',
    ]);
    expect(seen['tree'].open).toBe('false');
    expect(seen['tree'].picked).toEqual(['pick "guide"']);
  });

  test('tick-range: Shift with a press gives the rows between the answer of the one pressed', () => {
    expect(seen['range']).toEqual(['1000', '1110', '1000', '1001']);
  });

  test('tag-entry: Enter or a comma makes a tag, once, and empties the field', () => {
    expect(seen['tags'].one).toEqual({ tags: ['Remove red'], field: '', said: ['add ["red"]'] });
    expect(seen['tags'].three).toEqual(['Remove red', 'Remove blue', 'Remove green']);
    expect(seen['tags'].back).toBe('button:Remove green');
  });

  test('remove-item: a tag goes by key or button, and focus goes to one beside it, then to the field', () => {
    expect(seen['tags'].afterLast).toEqual({ tags: ['Remove red', 'Remove blue'], at: 'button:Remove blue', said: ['drop "green"'] });
    expect(seen['tags'].afterFirst).toEqual({ tags: ['Remove blue'], at: 'button:Remove blue' });
    expect(seen['tags'].none).toEqual({ tags: [], at: 'input:tag' });
  });

  test('open-context: a second press opens the menu, and a link keeps the menu of the browser', () => {
    expect(seen['context'].link).toEqual({ held: false, shown: false, at: '(nothing)' });
    expect(seen['context'].second).toEqual({ held: true, shown: true, at: 'button:Rename' });
    expect(seen['context'].closed).toEqual({ shown: false, at: 'button:Actions' });
    expect(seen['context'].byKey).toBe(true);
  });

  test('open-context: a finger held down opens it, a tap does not, and letting go leaves it open', () => {
    expect([seen['context'].tap, seen['context'].hold, seen['context'].after]).toEqual([false, true, true]);
  });

  test('fold-overflow: what does not fit is in the menu, which counts the room the menu takes', () => {
    expect(seen['fold'].all).toEqual({ row: ['Do a', 'Do b', 'Do c', 'Do d', 'Do e'], more: false, menu: [] });
    expect(seen['fold'].again).toEqual({ row: ['Do a', 'Do b'], more: true, menu: ['Do c', 'Do d', 'Do e'], picked: ['pick "c"'] });
  });

  test('pan-zoom: buttons and keys size and move it, and never past its edge', () => {
    expect(seen['zoom']).toEqual({
      start: { role: 'group', name: 'Plan', stop: 0, drawn: '' },
      larger: 'scale(2) translate(0%, 0%)',
      moved: 'scale(2) translate(-5%, 0%)',
      edge: 'scale(2) translate(-25%, 0%)',
      smaller: 'scale(1.5) translate(-16.7%, 0%)',
      whole: '',
    });
  });

  test('move-between: a button or Alt with an arrow sends a card on, and focus goes with it', () => {
    expect(seen['board'].first).toEqual({ state: 'Paint+Sand||Plan', back: true, on: true });
    expect(seen['board'].on).toEqual({ state: 'Sand|Paint|Plan', at: 'button:On Paint' });
    expect(seen['board'].byKey).toEqual({ state: 'Sand||Plan+Paint', at: 'button:Back Paint' });
    expect(seen['board'].home).toEqual({ state: 'Sand+Paint||Plan', at: 'button:On Paint' });
    expect(seen['board'].moves).toEqual(['move "x" "todo" "doing"', 'move "x" "doing" "done"', 'move "x" "done" "doing"', 'move "x" "doing" "todo"']);
  });

  test('resize-parts: the handle says its size and limits, and stays within them', () => {
    expect(seen['split'].first).toEqual({ tag: 'button', name: 'Width', now: '50 0 0 50%', least: '20', most: '80', sizes: true });
    expect([seen['split'].wider, seen['split'].least, seen['split'].held, seen['split'].button]).toEqual(['55 0 0 55%', '20 0 0 20%', '20 0 0 20%', '30 0 0 30%']);
  });

  test('count-left: words are read out only near the end and past it, and past it is wrong', () => {
    expect(seen['count']).toEqual({
      first: { words: ['7 left'], said: '', invalid: null },
      near: { words: ['1 left'], said: 'Few left', invalid: null },
      over: { words: ['2 too many'], said: 'Too many', invalid: 'true' },
    });
  });

  test('hold-unsaved: a link away asks first once something changed, and a place on the page does not', () => {
    expect(seen['unsaved'].clean).toEqual({ unload: false, words: false });
    expect(seen['unsaved'].dirty).toEqual({ unload: true, words: true });
    expect(seen['unsaved'].part).toEqual({ held: false, asks: false });
    expect(seen['unsaved'].other).toEqual({ held: true, asks: true, to: '/other' });
    expect(seen['unsaved'].stayed).toEqual({ asks: false, unload: true });
  });

  test('hold-unsaved: a save, or a yes to leaving, lets go', () => {
    expect(seen['unsaved'].saved).toEqual({ unload: false, said: ['save'] });
    expect(seen['unsaved'].left).toEqual({ unload: false });
  });

  test('mark-in-view: the link to the section in view is marked, one at a time', () => {
    expect(seen['inView']).toEqual({ first: 'location - -', second: '- location -', last: '- - location' });
  });

  test('time-left: it warns, gives more time when asked, and says when it is done', () => {
    expect(seen['time'].first).toBe(false);
    expect(seen['time'].warned).toEqual({ shown: true, words: true });
    expect(seen['time'].more).toEqual({ shown: false, said: ['more'] });
    expect(seen['time'].done).toEqual({ shown: false, said: ['done'] });
  });

  test('full-screen: the button is inside the part, follows the browser, and is gone where it cannot be done', () => {
    expect(seen['stage'].big).toEqual({ inside: true, words: true });
    expect(seen['stage'].small).toBe(true);
    expect(seen['stage'].without).toBe(true);
  });

  test('keep-awake: the button says whether the screen is held, not only that it was asked', () => {
    expect(seen['stage'].on).toEqual({ pressed: 'true', held: 1 });
    expect(seen['stage'].off).toEqual({ pressed: 'false', released: true });
    expect(seen['stage'].refused).toBe('false');
  });

  test('keep-apart: neither end passes the other', () => {
    expect(seen['apart']).toEqual({
      first: '20 to 60 euros',
      past: '55 60 55 to 60 euros',
      under: '55 60 55 to 60 euros',
      free: '10 60 10 to 60 euros',
      said: 'change 10 60',
    });
  });

  test('edit-keys: Escape leaves the words as they were, Enter saves them, and focus goes back to the button', () => {
    expect(seen['edit'].open).toEqual({ at: 'input:title', chosen: [0, 3] });
    expect(seen['edit'].gone).toEqual({ field: true, at: 'button:Change Old', said: [] });
    expect(seen['edit'].saved).toEqual({ field: true, at: 'button:Change Old', said: ['save "New"'] });
    expect(seen['edit'].byButton).toEqual({ said: ['save "Newer"'], at: 'button:Change Old' });
  });

  test('drop-files: a file goes into the field, as many and of the kinds it takes, and the rest are refused', () => {
    expect(seen['drop'].over).toBe('true');
    expect(seen['drop'].dropped).toEqual({ names: ['a.png'], said: 'change "a.png"', over: 'false', refused: true });
    expect(seen['drop'].wrong).toEqual({ names: ['a.png'], refused: true });
  });

  test('drop-files: a file let go beside the card is not opened in place of the page', () => {
    expect(seen['drop'].beside).toBe(true);
    expect(seen['drop'].kept).toEqual(['a.png']);
  });

  test('gather-errors: every field that is not right is listed, focus goes to the list, and a press to the field', () => {
    expect(seen['gather'].refused.list.map((one: string) => one.split(' ')[0])).toEqual(['Name', 'Town']);
    expect(seen['gather'].refused.at).toBe(true);
    expect(seen['gather'].refused.invalid).toEqual(['true', 'true']);
    expect(seen['gather'].picked).toBe(true);
    expect(seen['gather'].fixed).toEqual({ invalid: ['true', null], list: 2 });
    expect(seen['gather'].sent).toEqual({ list: [], said: ['send'] });
  });

  test('show-added: focus goes to the first new one when a person asked, and stays when they did not', () => {
    expect(seen['added']).toEqual({ byItself: true, onWords: true, stop: false });
  });

  test('a password is shown in the same field, with what was typed', () => {
    expect(seen['password']).toEqual({ hidden: 'password', shown: 'text', kept: 'secret', same: true });
  });
});
