import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

let seen: Record<string, Record<string, unknown>> & { errors: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'structure-composed.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('the structure group is composed (0055)', () => {
  test('alert, breadcrumb and navbar are recipes (0062), with their public words, settings and slots kept', () => {
    const card = (name: string) => SAMPLE.entries[name];
    expect(['alert', 'breadcrumb', 'navbar'].map(name => [name, card(name)?.kind, card(name)?.level, card(name)?.file])).toEqual([
      ['alert', 'composition', 'molecule', '../recipes/alert/blocks/alert.json'],
      ['breadcrumb', 'composition', 'molecule', '../recipes/breadcrumb/blocks/breadcrumb.json'],
      ['navbar', 'composition', 'organism', '../recipes/navbar/blocks/navbar.json'],
    ]);
    expect(Object.keys(card('alert')?.props?.properties ?? {}).sort()).toEqual(['announce', 'tone']);
    expect(Object.keys(card('alert')?.text ?? {}).sort()).toEqual(['headline', 'toneword']);
    expect(card('alert')?.slots).toEqual(['body', 'actions']);
    expect(Object.keys(card('breadcrumb')?.text ?? {})).toEqual(['separator', 'label']);
    expect(card('breadcrumb')?.slots).toEqual(['items']);
    expect(Object.keys(card('navbar')?.props?.properties ?? {})).toEqual(['toggletap']);
    expect(Object.keys(card('navbar')?.text ?? {}).sort()).toEqual(['label', 'togglelabel']);
    expect(card('navbar')?.slots).toEqual(['brand', 'links', 'actions']);
    for (const name of ['alert', 'breadcrumb', 'navbar']) expect({ name, passes: (card(name) as { passes?: unknown }).passes }).toEqual({ name, passes: undefined });
  });

  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });
});

describe('alert, composed', () => {
  test('a named group, its tone as a symbol, an edge and a word, with a headline, a quiet body and actions', () => {
    expect(seen['alert']).toMatchObject({ role: 'group', named: true, edge: true, icon: 'danger', symbol: 'close', word: 'Error', headline: 'Payment failed', body: true, action: 'Retry' });
  });

  test('no live region unless asked; info when no tone is given; an empty slot takes no room', () => {
    expect(seen['alert']).toMatchObject({ liveRegions: 0, defaultTone: 'info', emptySlots: 0 });
  });

  test('with announce, it says the tone word, the headline and the body a moment after it arrives', () => {
    expect(seen['alert']?.['spoken']).toEqual({ urgency: 'now', words: 'Info Saved' });
  });
});

describe('breadcrumb, composed', () => {
  test('a labelled navigation holding a list, the last link marked by mark-current, one hidden symbol between two links, kept off paper', () => {
    expect(seen['breadcrumb']).toEqual({ list: 'list', items: ['listitem', 'listitem', 'listitem'], current: [null, null, 'page'], separators: [1, 1, 0], print: 'hide' });
  });
});

describe('navbar, composed', () => {
  test('a header that is a size container, holding the brand, a labelled navigation of links folding within it, the actions and the menu button', () => {
    expect(seen['navbarShape']).toEqual({
      header: true,
      container: 'inline-size',
      navLabel: 'Main',
      controls: true,
      toggleLabel: 'Menu',
      toggleIcon: 'menu',
      fold: ['2xl', '2xl'],
      links: ['Home', 'Atoms', 'Here'],
      // The link to the page being shown marks itself: no behaviour owns aria-current in a bar.
      current: [null, 'page', null],
      look: true,
      brand: true,
      action: 'Sign in',
      print: 'hide',
      // Compact until the page gives toggletap, then that step.
      tap: ['compact', 'roomy'],
    });
  });

  test('the links start folded, the button says so, and opens them', () => {
    expect(seen['navbarClosed']).toEqual({ expanded: 'false', open: false });
    expect(seen['navbarOpen']).toEqual({ expanded: 'true', open: true });
  });

  test('Escape in the links, or on the button, folds them, and focus goes back to the button', () => {
    expect(seen['navbarEscape']).toEqual({ expanded: 'false', open: false, focusBack: true });
    expect(seen['navbarEscapeOnButton']).toEqual({ expanded: 'false', open: false });
  });

  test('a redraw keeps every element and brings only the words that changed up to date', () => {
    expect(seen['redraw']).toEqual({ same: true, before: 110, after: 110, spoken: 'Note' });
  });

  test('a page drawn on a server is folded before any script: the marks the CSS reads, and the button closed', () => {
    expect(seen['server']).toEqual({ fold: '2xl', open: false, toggle: '2xl', expanded: 'false', current: [null, null, 'page'] });
  });
});
