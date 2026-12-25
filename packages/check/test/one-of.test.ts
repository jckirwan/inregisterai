import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addComposite, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { $word: 'plans.choose' } as const;
const link = (to: string): CompositionNode => ({ use: 'link', props: { to }, text: { label: words } });

describe('one of two settings, and a fold within a container (0055)', () => {
  test('the sample passes, with the composed alert, breadcrumb and navbar', () => {
    expect(checkPage([])).toEqual([]);
  });

  test('IR170 an announce with neither text nor says, or both', () => {
    expect(checkPage([{ use: 'announce', text: { text: words } }])).toEqual([]);
    const neither = checkPage([{ use: 'announce' }]);
    expect(codes(neither)).toEqual(['IR170']);
    expect(neither[0]?.message).toBe('An "announce" in "test-page" is given neither "text" nor "says", so it has nothing to read aloud.');
    expect(codes(checkPage([{ use: 'announce', handle: 'x', props: { says: { $bind: 'handle.x' } }, text: { text: words } }]))).toEqual(['IR170']);
  });

  test('IR171 mark-current with neither current nor last, or both', () => {
    const list = (reads: Record<string, unknown>): CompositionNode => ({ use: 'list', behaviours: [{ use: 'mark-current', with: reads }], slots: { items: [link('/'), link('/atoms')] } });
    expect(checkPage([list({ last: true })])).toEqual([]);
    expect(checkPage([list({ current: '1' })])).toEqual([]);
    expect(codes(checkPage([list({})]))).toEqual(['IR171']);
    expect(codes(checkPage([list({ current: '1', last: true })]))).toEqual(['IR171']);
  });

  test('IR172 a fold within a container with no container around it in the same card', () => {
    const fold = (container: boolean): CompositionNode => ({
      use: 'stack',
      ...(container ? { container: true } : {}),
      slots: {
        items: [
          { use: 'button', handle: 'toggle', text: { label: words } },
          { use: 'row', behaviours: [{ use: 'fold-when-narrow', with: { toggle: { $bind: 'handle.toggle' }, open: false, within: 'container' } }], slots: { items: [link('/')] } },
        ],
      },
    });
    expect(checkPage([fold(true)])).toEqual([]);
    const bare = checkPage([fold(false)]);
    expect(codes(bare)).toEqual(['IR172']);
    expect(bare[0]?.fix).toContain('"container": true');
  });

  test('IR173 an icon with neither a name nor a tone', () => {
    expect(checkPage([{ use: 'icon', props: { tone: 'warning' } }])).toEqual([]);
    expect(checkPage([{ use: 'icon', props: { name: 'info' } }])).toEqual([]);
    expect(codes(checkPage([{ use: 'icon' }]))).toEqual(['IR173']);
    expect(codes(checkPage([{ use: 'icon', props: { tone: 'none' } }]))).toEqual(['IR173']);
  });

  test('IR223 an outside-link with no label and no picture with alt text: nothing names it (#268)', () => {
    const href = 'https://example.com/file.png';
    const picture = (name: string): CompositionNode => ({ use: 'image', props: { name } });
    expect(checkPage([{ use: 'outside-link', props: { href }, text: { label: words } }])).toEqual([]);
    expect(checkPage([{ use: 'outside-link', props: { href }, slots: { picture: [picture('landscape')] } }])).toEqual([]);
    const bare = checkPage([{ use: 'outside-link', props: { href } }]);
    expect(codes(bare)).toEqual(['IR223']);
    expect(bare[0]?.message).toBe('An "outside-link" in "test-page" has no label and holds no picture, so nothing names the link.');
    expect(codes(checkPage([{ use: 'outside-link', props: { href }, slots: { picture: [picture('no-such-picture')] } }]))).toContain('IR223');
    expect(codes(checkPage([{ use: 'linked-image', props: { name: 'no-such-picture' } }]))).toContain('IR223');
    expect(checkPage([{ use: 'linked-image', props: { name: 'landscape' } }])).toEqual([]);
  });

  test('IR219 an outside-link holds one image in its picture slot, and no icon-only beside it (#268)', () => {
    const href = 'https://example.com/file.png';
    const picture: CompositionNode = { use: 'image', props: { name: 'landscape' } };
    expect(codes(checkPage([{ use: 'outside-link', props: { href }, slots: { picture: [picture, picture] } }]))).toEqual(['IR219']);
    expect(codes(checkPage([{ use: 'outside-link', props: { href }, text: { label: words }, slots: { picture: [{ use: 'text', text: { text: words } }] } }]))).toEqual(['IR219']);
    expect(codes(checkPage([{ use: 'outside-link', props: { href, icon: 'next', show: 'icon-only' }, text: { label: words }, slots: { picture: [picture] } }]))).toEqual(['IR219']);
  });

  test('an icon in the picture slot is told how to write an icon as the whole link (#375)', () => {
    const href = 'https://example.com';
    const [problem] = checkPage([{ use: 'outside-link', props: { href }, text: { label: words }, slots: { picture: [{ use: 'icon', props: { name: 'next' } }] } }]);
    expect(problem?.code).toBe('IR219');
    expect(problem?.fix).toContain('"show": "icon-only"');
    expect(checkPage([{ use: 'outside-link', props: { href, icon: 'next', show: 'icon-only' }, text: { label: words } }])).toEqual([]);
  });

  test('the image old link settings are refused with a fix that names the linked-image recipe (#268)', () => {
    const old = checkPage([{ use: 'image', props: { name: 'landscape', fullsize: true, opens: 'new' }, text: { newwindowlabel: words } }]);
    expect(codes(old)).toEqual(['IR105', 'IR105', 'IR202']);
    for (const problem of old) expect(problem.fix).toContain('"linked-image"');
  });

  test('IR222 a button with an icon frame and neither an icon nor a move', () => {
    expect(checkPage([{ use: 'button', props: { iconframe: 'padded', move: 'up' }, text: { label: words } }])).toEqual([]);
    expect(checkPage([{ use: 'button', props: { iconframe: 'square', icon: 'close' }, text: { label: words } }])).toEqual([]);
    expect(checkPage([{ use: 'button', text: { label: words } }])).toEqual([]);
    const neither = checkPage([{ use: 'button', props: { iconframe: 'padded' }, text: { label: words } }]);
    expect(codes(neither)).toEqual(['IR222']);
    expect(neither[0]?.fix).toContain('"move"');
    expect(codes(checkPage([{ use: 'button', props: { iconframe: 'padded', icon: 'close', move: 'up' }, text: { label: words } }]))).toEqual(['IR136']);
  });

  test('slots.<name> says whether a use gave a slot anything, only in a composition with that slot', () => {
    const card = (when: string): Parameters<typeof addComposite>[1] => ({
      name: 'boxed',
      level: 'block',
      slots: ['extra'],
      composition: [{ use: 'stack', when: { $bind: when }, slots: { items: [{ outlet: 'extra' }] } }],
    });
    expect(checkWith(d => addComposite(d, card('slots.extra')))).toEqual([]);
    expect(codes(checkWith(d => addComposite(d, card('slots.other'))))).toEqual(['IR302']);
    expect(codes(checkPage([{ use: 'text', when: { $bind: 'slots.main' }, text: { text: words } }]))).toEqual(['IR301']);
  });
});
