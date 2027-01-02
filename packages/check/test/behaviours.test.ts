import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { SAMPLE, addComposite, addPage, checkPage as checkAnyPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Problem } from '../src/index.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A test page that activates the owner of the sample overlay's state. */
const checkPage = (nodes: readonly CompositionNode[]): Problem[] => checkAnyPage(nodes, { activates: ['atoms'] });

/** Whether the test overlay is open: the overlay stack owns it (0053). */
const open = { $bind: 'open.sheet' } as const;
const words = { $word: 'plans.choose' } as const;
/** An overlay on the overlay stack, on the test page, with these behaviours. The stack closes it when it is dismissed. */
const overlay = (behaviours: NonNullable<CompositionNode['behaviours']>, on: NonNullable<CompositionNode['on']> = {}): CompositionNode => ({
  use: 'overlay',
  handle: 'sheet',
  text: { label: words },
  behaviours,
  ...(Object.keys(on).length === 0 ? {} : { on }),
  slots: { body: [{ use: 'button', text: { label: words } }] },
});
/** A panel that is not an overlay, shown by shared state, with these behaviours. */
const shown = { $bind: 'state.atoms.moreOpen' } as const;
const panel = (behaviours: NonNullable<CompositionNode['behaviours']>, on: NonNullable<CompositionNode['on']> = {}, inside: readonly CompositionNode[] = [{ use: 'button', text: { label: words } }]): CompositionNode => ({
  use: 'stack',
  behaviours,
  ...(Object.keys(on).length === 0 ? {} : { on }),
  slots: { items: inside },
});

describe('behaviours (0053)', () => {
  test('the sample has these behaviours and its seven sample compositions pass', () => {
    expect(Object.keys(SAMPLE.behaviours ?? {}).sort()).toEqual(['active-descendant', 'advance-value', 'anchor-position', 'check-on-leave', 'colour-entry', 'colour-scheme', 'copy-text', 'count-left', 'dialog-role', 'dictate', 'disclose', 'dismiss', 'double-press', 'drop-files', 'edit-keys', 'field-helper', 'filter', 'focus-place', 'focus-restore', 'fold-overflow', 'fold-when-narrow', 'format-text', 'full-screen', 'gather-errors', 'grid-cells', 'grid-list', 'hold-focus', 'hold-page', 'hold-place', 'hold-together', 'hold-unsaved', 'hover-tip', 'join-form', 'keep-apart', 'keep-awake', 'list-files', 'live-region', 'live-value', 'mark-busy', 'mark-current', 'mark-in-view', 'marquee', 'mentions', 'menu-role', 'menubar-role', 'move-between', 'move-panel', 'one-track', 'open-at-last', 'open-by-itself', 'open-context', 'pan-zoom', 'pick-one', 'pick-option', 'pick-screen-colour', 'press-one', 'print-part', 'print-when-asked', 'reading-direction', 'remove-item', 'reorder', 'resize-parts', 'reveal', 'revert-after', 'roving-focus', 'save-file', 'scroll-strip', 'scroll-to', 'scroll-to-top', 'select-one', 'send-on-enter', 'send-when-full', 'share-box', 'share-link', 'shortcut', 'show-added', 'skip-offscreen', 'slide-mark', 'slides', 'swipe-dismiss', 'tag-entry', 'tell-arrival', 'tell-pointed', 'tick-all', 'tick-range', 'tilt', 'time-left', 'timed-dismiss', 'toolbar-role', 'trap-focus', 'tree-keys', 'type-ahead', 'unfold-cut', 'unpick-file', 'watch-in-view', 'watch-value', 'watch-width', 'within-count']);
    expect(checkPage([overlay([{ use: 'dismiss', with: { active: open } }, { use: 'trap-focus', with: { active: open } }])])).toEqual([]);
  });

  test('IR150 a behaviour card with no purpose, an unknown read, a place it cannot reach, no criterion and no code', () => {
    const problems = checkWith(d => {
      d.behaviours = {
        ...d.behaviours,
        wobble: { name: 'wobble', kind: 'behaviour', purpose: '', reads: { size: { type: 'colour' as 'string', description: 'How big.' } }, aria: { somewhere: ['aria-hidden'] }, motion: ['motion-wobble'], wcag: [], file: 'behaviours/wobble.json' },
      };
    });
    expect(codes(problems)).toEqual(['IR150', 'IR150', 'IR150', 'IR150', 'IR150', 'IR150']);
    expect(problems.map(problem => problem.message)).toContain('"wobble" reads the motion setting "motion-wobble", which no brand sets.');
  });

  test('grid-cells keeps ARIA on the cells of a table, and sits only on a table (#229)', () => {
    expect(SAMPLE.behaviours?.['grid-cells']?.aria).toEqual({ control: ['role'], cells: ['role', 'tabindex', 'aria-sort'] });
    const words = { $word: 'plans.choose' };
    const table = { use: 'table', text: { caption: words }, slots: { headers: [{ use: 'text', text: { text: words } }] }, behaviours: [{ use: 'grid-cells', with: { sortcolumn: 1, direction: 'ascending' } }] } as CompositionNode;
    expect(checkPage([table])).toEqual([]);
    expect(codes(checkPage([{ use: 'stack', behaviours: [{ use: 'grid-cells' }] } as CompositionNode]))).toEqual(['IR151']);
  });

  test('IR151 a behaviour that is not registered, on something that is not an atom, on the wrong control, or missing what it needs', () => {
    expect(codes(checkPage([overlay([{ use: 'trap-focuss', with: { active: open } }], {})]))).toEqual(['IR151']);
    expect(checkPage([overlay([{ use: 'trap-focuss' }], {})])[0]?.fix).toContain('"trap-focus"');
    expect(codes(checkPage([{ use: 'person-row', behaviours: [{ use: 'dismiss', with: { active: open } }] } as CompositionNode]))).toContain('IR151');
    // disclose sits on a button, not on an overlay's dialog.
    expect(codes(checkPage([overlay([{ use: 'dismiss', with: { active: open } }, { use: 'disclose', with: { open, panel: { $bind: 'handle.x' } } }])]))).toContain('IR151');
    expect(codes(checkPage([overlay([{ use: 'dismiss' }])]))).toEqual(['IR151']);
  });

  test('IR159 one character or a key that moves stands alone only with "within" (0243)', () => {
    const button = (keys: string, within?: unknown): CompositionNode => ({ use: 'button', text: { label: { $word: 'plans.choose' } }, behaviours: [{ use: 'shortcut', with: { keys, ...(within === undefined ? {} : { within }) } as never }] }) as CompositionNode;
    const row = (node: CompositionNode): CompositionNode => ({ use: 'row', handle: 'box', slots: { items: [node] } }) as CompositionNode;
    for (const keys of ['a', '1', 'ArrowRight', 'Home']) {
      expect(codes(checkPage([row(button(keys, { $bind: 'handle.box' }))]))).toEqual([]);
      expect(codes(checkPage([button(keys)]))).toEqual(['IR159']);
    }
    expect(codes(checkPage([row(button('Escape', { $bind: 'handle.box' }))]))).toEqual(['IR159']);
  });

  test('a read of words takes a shared word (#227); a word that does not exist, or one given to a read that is not words, is refused', () => {
    const group = (label: unknown): CompositionNode => ({
      use: 'option-group',
      text: { label: words },
      behaviours: [{ use: 'pick-one', with: { label } as never }],
      slots: { options: [{ use: 'radio', props: { name: 'plan', value: 'a' }, text: { label: words } }] },
    });
    expect(checkPage([group(words)])).toEqual([]);
    const missing = checkPage([group({ $word: 'plans.nothing' })]);
    expect(codes(missing)).toEqual(['IR204']);
    expect(missing[0]?.where).toContain('behaviours[0].with.label');
    const wrong = checkPage([panel([{ use: 'roving-focus', with: { orientation: words } as never }])]);
    expect(codes(wrong)).toEqual(['IR151']);
    expect(wrong[0]?.message).toContain('a word');
  });

  test('IR152 two behaviours on one atom take one key, or keep one ARIA attribute true at one place', () => {
    const twice = checkPage([overlay([{ use: 'dismiss', with: { active: open } }, { use: 'dismiss', with: { active: open } }])]);
    expect(codes(twice)).toEqual(['IR152', 'IR152', 'IR152']);
    expect(twice[0]?.message).toBe('"dismiss" and "dismiss" on one "overlay" in "test-page" both take the Escape key.');
  });

  test('IR152 one ARIA attribute claimed twice on one atom', () => {
    const problems = checkWith(d => {
      d.behaviours = {
        ...d.behaviours,
        'own-modal': { name: 'own-modal', kind: 'behaviour', purpose: 'Marks a modal.', reads: {}, targets: { web: 'own-modal.ts' }, aria: { control: ['aria-modal'] }, wcag: [{ criterion: '4.1.2', name: 'Name, Role, Value', how: 'Says it is modal.' }], file: 'behaviours/own-modal.json' },
      };
      d.behaviourSources = { ...d.behaviourSources, 'own-modal': { web: 'export {}' } };
      d.entries['test-page'] = {
        name: 'test-page', level: 'page', kind: 'composition', route: '/test', purpose: 'A page made by a test.', file: 'pages/test.json',
        activates: ['atoms'],
        composition: [{ use: 'page-shell', slots: { main: [overlay([{ use: 'dismiss', with: { active: open } }, { use: 'trap-focus', with: { active: open } }, { use: 'own-modal' }])] } }] as never,
      };
    });
    expect(codes(problems)).toEqual(['IR152']);
    expect(problems[0]?.message).toContain('both keep aria-modal true on its control');
  });

  test('IR153 trap-focus with no way out, and with each way out', () => {
    const none = checkPage([overlay([{ use: 'trap-focus', with: { active: open } }])]);
    expect(codes(none)).toEqual(['IR153']);
    expect(none[0]?.fix).toContain('"dismiss"');
    // dismiss beside it, on the overlay stack: the stack closes it.
    expect(checkPage([overlay([{ use: 'dismiss', with: { active: open } }, { use: 'trap-focus', with: { active: open } }])])).toEqual([]);
    // A press inside that asks the stack to close it.
    const closeOut: CompositionNode = { ...overlay([{ use: 'trap-focus', with: { active: open } }]), slots: { body: [{ use: 'button', text: { label: words }, on: { press: { close: 'sheet' } } }] } };
    expect(checkPage([closeOut])).toEqual([]);
    // Not an overlay: dismiss beside it, answered, and not answered.
    const held = [{ use: 'dismiss', with: { active: shown } }, { use: 'trap-focus', with: { active: shown } }];
    expect(checkPage([panel(held, { dismiss: { action: 'atoms.showMore', args: { open: false } } })])).toEqual([]);
    expect(codes(checkPage([panel(held)]))).toEqual(['IR153']);
    // A press inside whose action sets it to false.
    // The sample's own close actions went with the dialog and drawer (0056), so the test gives the owner one that sets false.
    const hiding = checkWith(definition => {
      const owner = definition.owners['atoms'] as unknown as { actions: Record<string, unknown> };
      owner.actions = { ...owner.actions, 'atoms.hideMore': { purpose: 'Hides it.', sets: { 'atoms.moreOpen': false } } };
      const contract = definition.contract as unknown as { actions: Record<string, unknown> };
      contract.actions = { ...contract.actions, 'atoms.hideMore': { purpose: 'Hides it.', sets: { 'atoms.moreOpen': false } } };
      addPage(definition, [panel([{ use: 'trap-focus', with: { active: shown } }], {}, [{ use: 'button', text: { label: words }, on: { press: { action: 'atoms.hideMore' } } }])], { activates: ['atoms'] });
    });
    expect(hiding).toEqual([]);
  });

  test('IR153 a note the page shows goes by a press inside that raises an event the page answers (#226)', () => {
    const note = (inside: CompositionNode[]): ReturnType<typeof checkWith> =>
      checkWith(d => {
        addComposite(d, {
          name: 'note',
          level: 'block',
          props: { type: 'object', properties: { shown: { type: 'boolean' } } },
          events: { dismiss: { type: 'object', properties: { reason: { type: 'string' } } } },
          composition: [{ use: 'card', behaviours: [{ use: 'timed-dismiss', with: { active: { $bind: 'props.shown' } } }], on: { dismiss: { raise: 'dismiss' } }, slots: { body: inside } }],
        });
      });
    // Going by itself is no way out a person chose: a press inside must ask the page to put it away.
    expect(codes(note([{ use: 'text', text: { text: words } }]))).toEqual(['IR153']);
    expect(note([{ use: 'button', props: { iconframe: 'square', icon: 'close' }, text: { label: words }, on: { press: { raise: 'dismiss' } } }])).toEqual([]);
  });

  test('IR154 a behaviour on an atom whose remakes setting is bound', () => {
    const problems = checkWith(d => {
      addComposite(d, {
        name: 'ranked',
        level: 'block',
        props: { type: 'object', properties: { rank: { enum: [2, 3] }, current: { type: 'string' } } },
        composition: [{ use: 'heading', props: { rank: { $bind: 'props.rank' } }, text: { text: words }, behaviours: [{ use: 'focus-restore', with: { active: true } }] }],
      });
    });
    expect(codes(problems)).toEqual(['IR154']);
  });

  test('IR155 a value a behaviour does not read, and an event a composition says it raises that nothing raises', () => {
    expect(codes(checkPage([overlay([{ use: 'dismiss', with: { active: open, speed: 3 } }, { use: 'trap-focus', with: { active: open } }])]))).toEqual(['IR155']);
    const problems = checkWith(d => {
      addComposite(d, { name: 'quiet', level: 'block', events: { dismiss: { type: 'object' } }, composition: [{ use: 'text', text: { text: words } }] });
    });
    expect(codes(problems)).toEqual(['IR155']);
    expect(problems[0]?.message).toBe('"quiet" says it raises "dismiss", but nothing in it raises that event.');
  });

  test('IR109 an event a behaviour on the node raises is heard, and one nothing raises is not', () => {
    // No dismiss beside it, so nothing raises "dismiss". What answers it still closes the overlay, so there is a way out.
    expect(codes(checkPage([overlay([{ use: 'trap-focus', with: { active: open } }], { dismiss: { close: 'sheet' } })]))).toEqual(['IR109']);
  });

  test('IR156 tabs without a panel per tab, and without roving-focus beside them', () => {
    const tabs = (panelEach: string | undefined, roving: boolean): unknown => ({
      name: 'bad-tabs',
      level: 'block',
      props: { type: 'object', properties: { tabs: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, label: { type: 'string' } } } }, other: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' } } } } } },
      composition: [
        {
          use: 'stack',
          slots: {
            items: [
              {
                use: 'row',
                behaviours: [{ use: 'select-one', with: { selected: 'a', panels: { $bind: 'handle.panel' } } }, ...(roving ? [{ use: 'roving-focus' }] : [])],
                slots: { items: [{ use: 'button', each: { $bind: 'props.tabs' }, as: 'tab', key: { $bind: 'tab.key' }, text: { label: { $bind: 'tab.label' } } }] },
              },
              { use: 'stack', handle: 'panel', ...(panelEach === undefined ? {} : { each: { $bind: panelEach }, as: 'tab', key: { $bind: 'tab.key' } }) },
            ],
          },
        },
      ],
    });
    const run = (card: unknown): string[] => codes(checkWith(d => addComposite(d, card as never)));
    expect(run(tabs('props.tabs', true))).toEqual([]);
    expect(run(tabs('props.other', true))).toEqual(['IR156']);
    expect(run(tabs(undefined, true))).toEqual(['IR156']);
    expect(run(tabs('props.tabs', false))).toEqual(['IR156']);
  });
});

describe('IR158 buttons held together (0093)', () => {
  const save = { action: 'team.invite' } as const;
  const button: CompositionNode = { use: 'button', text: { label: words }, on: { press: save } };
  const star: CompositionNode = { use: 'toggle-button', text: { label: words }, on: { change: save } };
  const together = (items: readonly CompositionNode[]): CompositionNode => ({ use: 'row', behaviours: [{ use: 'hold-together' }], slots: { items } });
  const found = (nodes: readonly CompositionNode[]): string[] => checkAnyPage(nodes, { activates: ['team.invite'], data: { team: { call: 'team.list' } } }).filter(problem => problem.code === 'IR158').map(problem => problem.message);
  const each = { each: { $bind: 'data.team' }, as: 'person', key: { $bind: 'person.id' } } as const;

  test('a pair in each row of a list passes, and so does one button repeated, which is a choice', () => {
    expect(found([{ ...together([star, button]), ...each }])).toEqual([]);
    expect(found([together([{ ...button, ...each }])])).toEqual([]);
  });

  test('buttons inside compositions are counted, however deep', () => {
    const made = (inside: readonly CompositionNode[]) =>
      checkWith(d => {
        addComposite(d, { name: 'one-mark', composition: [button] } as never);
        addComposite(d, { name: 'held-marks', composition: [together(inside)] } as never);
      }).filter(problem => problem.code === 'IR158');
    expect(made([{ use: 'one-mark' }, { use: 'one-mark' }])).toEqual([]);
    expect(made([{ use: 'one-mark' }])).toHaveLength(1);
  });

  test('one button, no button, and a button that only takes the place of another are refused', () => {
    expect(found([together([button])])[0]).toContain('one button');
    expect(found([together([{ use: 'divider' }])])[0]).toContain('no button');
    expect(found([together([{ ...button, when: { $bind: 'state.team.none' }, otherwise: [star] }])])).toHaveLength(1);
  });

  test('round a list whose rows have buttons of their own, and round a control that saves and cannot be held', () => {
    expect(found([together([{ use: 'row', ...each, slots: { items: [star, button] } }])])[0]).toContain('hold them all');
    expect(found([together([star, button, { use: 'checkbox', props: { name: 'all' }, text: { label: words }, on: { change: save } }])])[0]).toContain('a "checkbox" inside it that saves');
  });

  test('a list, or a control that cannot be held, inside a composition is found as well', () => {
    const tick: CompositionNode = { use: 'checkbox', props: { name: 'all' }, text: { label: words }, on: { change: { raise: 'marked' } } };
    const made = (parts: readonly CompositionNode[], use: Partial<CompositionNode>) =>
      checkWith(d => {
        addComposite(d, { name: 'marks', events: { marked: { type: 'object', properties: {} } }, composition: parts } as never);
        addComposite(d, { name: 'held-marks', composition: [together([{ use: 'marks', ...use }])] } as never);
      }).filter(problem => problem.code === 'IR158').map(problem => problem.message);
    expect(made([{ use: 'stack', each: { $bind: 'props.rows' }, as: 'row', key: { $bind: 'row.id' }, slots: { items: [star, button] } }], {})[0]).toContain('hold them all');
    expect(made([tick, star, button], { on: { marked: save } })[0]).toContain('a "checkbox" inside it that saves with "team.invite"');
    // Tied to no save, or raised by a button, there is nothing to say.
    expect(made([tick, star, button], {})).toEqual([]);
    expect(made([{ ...star, on: { change: { raise: 'marked' } } }, button], { on: { marked: save } })).toEqual([]);
  });
});
