import { describe, expect, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { SAMPLE, addComposite, checkPage as checkAnyPage, checkWith, codes } from './helpers.ts';
import type { Problem } from '../src/index.ts';

/** A test page that activates the owner of the sample overlay's state. */
const checkPage = (nodes: readonly CompositionNode[]): Problem[] => checkAnyPage(nodes, { activates: ['atoms'] });

const open = { $bind: 'state.atoms.overlayOpen' } as const;
const words = { $word: 'plans.choose' } as const;
/** An overlay on the test page with these behaviours, answering `dismiss` with an action that closes it. */
const overlay = (behaviours: NonNullable<CompositionNode['behaviours']>, on: NonNullable<CompositionNode['on']> = { dismiss: { action: 'atoms.closeOverlay' } }): CompositionNode => ({
  use: 'overlay',
  props: { open },
  text: { label: words },
  behaviours,
  on,
  slots: { body: [{ use: 'button', text: { label: words } }] },
});

describe('behaviours (0053)', () => {
  test('the sample has ten behaviours and its seven sample compositions pass', () => {
    expect(Object.keys(SAMPLE.behaviours ?? {}).sort()).toEqual(['anchor-position', 'disclose', 'dismiss', 'focus-restore', 'fold-when-narrow', 'mark-current', 'reorder', 'roving-focus', 'select-one', 'trap-focus']);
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

  test('IR151 a behaviour that is not registered, on something that is not an atom, on the wrong control, or missing what it needs', () => {
    expect(codes(checkPage([overlay([{ use: 'trap-focuss', with: { active: open } }], {})]))).toEqual(['IR151']);
    expect(checkPage([overlay([{ use: 'trap-focuss' }], {})])[0]?.fix).toContain('"trap-focus"');
    expect(codes(checkPage([{ use: 'person-row', behaviours: [{ use: 'dismiss', with: { active: open } }] } as CompositionNode]))).toContain('IR151');
    // disclose sits on a button, not on an overlay's dialog.
    expect(codes(checkPage([overlay([{ use: 'dismiss', with: { active: open } }, { use: 'disclose', with: { open, panel: { $bind: 'handle.x' } } }])]))).toContain('IR151');
    expect(codes(checkPage([overlay([{ use: 'dismiss' }])]))).toEqual(['IR151']);
  });

  test('IR152 two behaviours on one atom take one key, or keep one ARIA attribute true at one place', () => {
    const twice = checkPage([overlay([{ use: 'dismiss', with: { active: open } }, { use: 'dismiss', with: { active: open } }])]);
    expect(codes(twice)).toEqual(['IR152']);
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
    const none = checkPage([overlay([{ use: 'trap-focus', with: { active: open } }], {})]);
    expect(codes(none)).toEqual(['IR153']);
    expect(none[0]?.fix).toContain('"dismiss"');
    // dismiss beside it, answered.
    expect(checkPage([overlay([{ use: 'dismiss', with: { active: open } }, { use: 'trap-focus', with: { active: open } }])])).toEqual([]);
    // dismiss beside it, but nothing answers it.
    expect(codes(checkPage([overlay([{ use: 'dismiss', with: { active: open } }, { use: 'trap-focus', with: { active: open } }], {})]))).toEqual(['IR153']);
    // A press inside whose action sets it to false.
    const pressOut: CompositionNode = { ...overlay([{ use: 'trap-focus', with: { active: open } }], {}), slots: { body: [{ use: 'button', text: { label: words }, on: { press: { action: 'atoms.closeOverlay' } } }] } };
    expect(checkPage([pressOut])).toEqual([]);
  });

  test('IR154 a behaviour on an atom whose remakes setting is bound', () => {
    const problems = checkWith(d => {
      addComposite(d, {
        name: 'ranked',
        level: 'molecule',
        props: { type: 'object', properties: { rank: { enum: [2, 3] }, current: { type: 'string' } } },
        composition: [{ use: 'heading', props: { rank: { $bind: 'props.rank' } }, text: { text: words }, behaviours: [{ use: 'focus-restore', with: { active: true } }] }],
      });
    });
    expect(codes(problems)).toEqual(['IR154']);
  });

  test('IR155 a value a behaviour does not read, and an event a composition says it raises that nothing raises', () => {
    expect(codes(checkPage([overlay([{ use: 'dismiss', with: { active: open, speed: 3 } }, { use: 'trap-focus', with: { active: open } }])]))).toEqual(['IR155']);
    const problems = checkWith(d => {
      addComposite(d, { name: 'quiet', level: 'molecule', events: { dismiss: { type: 'object' } }, composition: [{ use: 'text', text: { text: words } }] });
    });
    expect(codes(problems)).toEqual(['IR155']);
    expect(problems[0]?.message).toBe('"quiet" says it raises "dismiss", but nothing in it raises that event.');
  });

  test('IR109 an event a behaviour on the node raises is heard, and one nothing raises is not', () => {
    // No dismiss beside it, so nothing raises "dismiss". The action that answers it still sets the value false, so there is a way out.
    expect(codes(checkPage([overlay([{ use: 'trap-focus', with: { active: open } }], { dismiss: { action: 'atoms.closeOverlay' } })]))).toEqual(['IR109']);
  });

  test('IR156 tabs without a panel per tab, and without roving-focus beside them', () => {
    const tabs = (panelEach: string | undefined, roving: boolean): unknown => ({
      name: 'bad-tabs',
      level: 'molecule',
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
