import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { AREA_TONES, checkButtonFills } from '../src/button-floors.ts';
import { FILLED_SETTINGS } from '../../web/test/dark-area-settings.ts';
import { checkWith, codes, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const set = (id: string, settings: Readonly<Record<string, string>>) => checkWith((d: Mutable<Definition>) => Object.assign(d.brands[id] ?? {}, settings));

/** A quiet button inside a filled stack and inside an inverse panel, so their fills are held there. */
const quietInside = (d: Mutable<Definition>): void => {
  const quiet = { use: 'button', props: { emphasis: 'quiet' }, text: { label: 'Go' } };
  const composition = [
    { use: 'stack', props: { wash: 'action' }, slots: { items: [quiet] } },
    { use: 'band', props: { tone: 'inverse' }, slots: { body: [quiet] } },
  ];
  (d.entries as Record<string, unknown>)['dark'] = { name: 'dark', kind: 'composition', level: 'block', file: 'compositions/dark.json', purpose: 'x', props: {}, slots: [], composition };
};
const setInside = (id: string, settings: Readonly<Record<string, string>>) =>
  checkWith((d: Mutable<Definition>) => {
    quietInside(d);
    // Without the sample's dark side (0130), so each fill is measured once.
    delete (d as { sides?: unknown }).sides;
    Object.assign(d.brands[id] ?? {}, settings);
    // The card is bare, so only this rule is read.
  }).filter(one => one.code === 'IR528');

describe('a button that keeps its own fill (#350)', () => {
  test('the sample passes: every tone it names is read on its button, and every fill is solid', () => {
    expect(codes(set('a', {}))).toEqual([]);
  });

  test('IR528: a tone that cannot be read on the fill of the button that names it, said once for each use', () => {
    const problems = set('a', { '--button-secondary-surface': 'var(--palette-ink)', '--button-secondary-text': 'var(--palette-white)' });
    expect(codes(problems)).toEqual(['IR528', 'IR528']);
    expect(problems[0]?.message).toContain('the tone "danger" on a secondary button');
    expect(problems[0]?.where).toEndWith('.props.tone');
    expect(problems[0]?.fix).toContain('--button-secondary-surface');
    // A tone taken from a value may be any step, and they are listed together.
    expect(problems[1]?.message).toContain('the tones "text", "muted"');
  });

  test('IR528: a see-through fill lets an inverse panel or a filled section show through, at rest, under a pointer and pressed', () => {
    const problems = setInside('a', { '--button-quiet-surface': 'transparent', '--button-quiet-hover-surface': 'transparent' });
    expect(codes(problems)).toEqual(['IR528', 'IR528', 'IR528']);
    expect(problems.map(one => one.where)).toEqual(['brands/a.css: --button-quiet-surface', 'brands/a.css: --button-quiet-hover-surface', 'brands/a.css: --button-quiet-press-surface']);
    expect(problems[0]?.fix).toContain('var(--color-surface)');
    expect(problems[0]?.message).toContain('inside an inverse panel');
    expect(problems[0]?.message).toContain('inside a stack with "wash": "action"');
  });

  test('IR528: a quiet button on an inverse panel takes settings of its own, held on the panel (0110)', () => {
    const own = setInside('a', { '--inverse-quiet-surface': 'transparent', '--inverse-quiet-text': 'var(--color-text)' });
    expect(codes(own)).toContain('IR528');
    expect(own[0]?.message).toContain('"--inverse-quiet-text" has a contrast');
    // Words that read on the panel leave only a button that names a page tone, which keeps that tone over a see-through fill.
    const light = setInside('a', { '--inverse-quiet-surface': 'transparent', '--inverse-quiet-text': 'var(--color-surface)' });
    expect(light.filter(one => one.message.includes('"--inverse-quiet-text"'))).toEqual([]);
  });

  test('IR528: a stack filled with the action colour is held on its own, with nothing drawn inverse', () => {
    const problems = checkWith((d: Mutable<Definition>) => {
      /** Takes every inverse surface and backing out, so only the filled stack is left to fail. */
      const lighten = (value: unknown): void => {
        if (typeof value !== 'object' || value === null) return;
        const record = value as Record<string, unknown>;
        for (const [key, one] of Object.entries(record)) {
          if (one === 'inverse') record[key] = 'page';
          else lighten(one);
        }
      };
      for (const card of Object.values(d.entries)) lighten(card.composition);
      const composition = [{ use: 'stack', props: { wash: 'action' }, slots: { items: [{ use: 'button', props: { emphasis: 'quiet' }, text: { label: 'Go' } }] } }];
      (d.entries as Record<string, unknown>)['filled'] = { name: 'filled', kind: 'composition', level: 'block', file: 'compositions/filled.json', purpose: 'x', props: {}, slots: [], composition };
      Object.assign(d.brands['a'] ?? {}, { '--button-quiet-surface': 'transparent' });
    });
    const said = problems.filter(one => one.code === 'IR528').map(one => one.message).join(' ');
    expect(said).toContain('inside a stack with "wash": "action"');
    expect(said).not.toContain('inside an inverse panel');
  });

  describe('IR528: a see-through fill is measured only where a button of that emphasis can be inside', () => {
    type Node = Record<string, unknown>;
    /** The sample with no dark area of its own, a clear quiet fill in brand "a", and these cards. */
    const drawn = (cards: Record<string, { composition: Node[]; slots?: string[]; level?: string }>) =>
      checkWith((d: Mutable<Definition>) => {
        const lighten = (value: unknown): void => {
          if (typeof value !== 'object' || value === null) return;
          const record = value as Record<string, unknown>;
          for (const [key, one] of Object.entries(record)) {
            if (one === 'inverse') record[key] = 'page';
            else if (key === 'wash' && (one === 'action' || one === 'scrim' || (typeof one === 'object' && one !== null))) delete record[key];
            else lighten(one);
          }
        };
        for (const card of Object.values(d.entries)) lighten(card.composition);
        Object.assign(d.brands['a'] ?? {}, { '--button-quiet-surface': 'transparent' });
        for (const [name, card] of Object.entries(cards)) {
          (d.entries as Record<string, unknown>)[name] = { name, kind: 'composition', level: 'block', file: `compositions/${name}.json`, purpose: 'x', props: {}, slots: [], ...card };
        }
      }).filter(one => one.code === 'IR528');
    const button: Node = { use: 'button', props: { emphasis: 'quiet' }, text: { label: 'Go' } };
    const filled = (...children: Node[]): Node => ({ use: 'stack', props: { wash: 'action' }, slots: { items: children } });
    const box = (...children: Node[]) => ({ slots: ['action'], composition: [filled(...children)] });

    test('a filled stack with no such button in it refuses nothing', () => {
      expect(drawn({ filled: { composition: [filled({ use: 'button', props: { emphasis: 'primary' } })] } })).toEqual([]);
      expect(drawn({ open: box({ outlet: 'action' }), page: { composition: [{ use: 'open', slots: { action: [] } }, button] } })).toEqual([]);
    });

    test('a button in it, in a composition in it, or in a slot of it is refused', () => {
      expect(drawn({ filled: { composition: [filled(button)] } })).toHaveLength(1);
      expect(drawn({ inner: { composition: [button] }, filled: { composition: [filled({ use: 'inner' })] } })).toHaveLength(1);
      expect(drawn({ open: box({ outlet: 'action' }), page: { composition: [{ use: 'open', slots: { action: [button] } }] } })).toHaveLength(1);
      // Through two compositions, each handing its own slot on.
      expect(drawn({ open: box({ outlet: 'action' }), middle: { slots: ['action'], composition: [{ use: 'open', slots: { action: [{ outlet: 'action' }] } }] }, page: { composition: [{ use: 'middle', slots: { action: [button] } }] } })).toHaveLength(1);
    });

    test('a use that reaches a part inside it into that emphasis is refused', () => {
      const card = { composition: [filled({ use: 'button', handle: 'go', props: { emphasis: 'primary' } })] };
      expect(drawn({ filled: card })).toEqual([]);
      expect(drawn({ filled: card, page: { composition: [{ use: 'filled', reach: { go: { emphasis: 'quiet' } } }] } })).toHaveLength(1);
    });

    test('a box in it with a fill of its own is the ground of what is in it', () => {
      const boxed = (use: string, props: Node, ...more: Node[]): Node => ({ use, props, slots: { [use === 'stack' ? 'items' : 'body']: [button] }, ...more[0] });
      for (const wash of ['muted', 'danger', 'info', 'pale', 'faint', 'data-1']) expect(drawn({ filled: { composition: [filled(boxed('stack', { wash }))] } })).toEqual([]);
      for (const use of ['card', 'bar']) expect(drawn({ filled: { composition: [filled(boxed(use, { wash: 'muted' }))] } })).toEqual([]);
      const either = { $bind: 'props.on', via: 'match', args: { to: true, then: 'muted', else: 'info' } };
      expect(drawn({ filled: { composition: [filled(boxed('stack', { wash: either }))] } })).toEqual([]);
      // One that may have no fill, or a fill of the area's own, still shows the area.
      for (const props of [{}, { wash: 'clear' }, { wash: 'muted', hoverwash: 'clear' }, { wash: 'muted', surface: 'raised' }, { wash: { ...either, args: { to: true, then: 'muted' } } }, { wash: { ...either, args: { to: true, then: 'muted', else: 'clear' } } }]) {
        expect(drawn({ filled: { composition: [filled(boxed('stack', props))] } })).toHaveLength(1);
      }
      // A use that reaches it may take its fill away.
      const handled = { composition: [filled(boxed('stack', { wash: 'muted' }, { handle: 'box' }))] };
      expect(drawn({ filled: handled })).toEqual([]);
      expect(drawn({ filled: handled, page: { composition: [{ use: 'filled', reach: { box: { wash: 'clear' } } }] } })).toHaveLength(1);
      // A dark box in it is an area itself.
      expect(drawn({ filled: { composition: [filled(boxed('stack', { wash: 'danger-solid' }))] } })[0]?.message).toContain('"danger-solid"');
    });

    test('a bar filled with a dark wash is an area as a stack is', () => {
      expect(drawn({ filled: { composition: [{ use: 'bar', props: { wash: 'action' }, slots: { body: [button] } }] } })).toHaveLength(1);
    });

    test('an emphasis chosen by a match is each step the match can give', () => {
      const chosen = (then: unknown, other: unknown): Node => ({ use: 'button', props: { emphasis: { $bind: 'props.on', via: 'match', args: { to: true, then, else: other } } }, text: { label: 'Go' } });
      expect(drawn({ filled: { composition: [filled(chosen('primary', 'danger'))] } })).toEqual([]);
      expect(drawn({ filled: { composition: [filled(chosen('primary', null))] } })).toEqual([]);
      expect(drawn({ filled: { composition: [filled(chosen('primary', 'quiet'))] } })).toHaveLength(1);
      expect(drawn({ filled: { composition: [filled({ use: 'button', props: { emphasis: { $bind: 'props.on' } }, text: { label: 'Go' } })] } })).toHaveLength(1);
    });

    test("a page's own outlet in it is the site's to fill, so any button the definition draws counts", () => {
      expect(drawn({ page: { level: 'page', slots: ['extra'], composition: [filled({ outlet: 'extra' }), button] } })).toHaveLength(1);
    });
  });

  test('cards that use each other twice over are read once each, so the work does not double at every step', () => {
    const plain = { kind: 'composition', level: 'block', purpose: 'x', props: {}, slots: [] };
    const chain = (steps: number) => (d: Mutable<Definition>): void => {
      for (let at = 0; at < steps; at += 1) {
        const next = at + 1 === steps ? { use: 'text', props: { tone: 'accent' }, text: { text: { $bind: 'words.example.title' } } } : { use: `twice-${at + 1}` };
        Object.assign(d.entries, { [`twice-${at}`]: { ...plain, name: `twice-${at}`, file: `compositions/twice-${at}.json`, composition: [next, next] } });
      }
      Object.assign(d.entries, { outer: { ...plain, name: 'outer', file: 'compositions/outer.json', composition: [{ use: 'stack', props: { wash: 'action' }, slots: { items: [{ use: 'twice-0' }] } }] } });
    };
    const definition = structuredClone(SAMPLE) as Mutable<Definition>;
    chain(40)(definition);
    const from = performance.now();
    const out = checkButtonFills(definition as Definition);
    expect(performance.now() - from).toBeLessThan(2_000);
    // The last card in the chain is still read.
    expect(out.filter(one => one.code === 'IR533').map(one => one.message)).toEqual([expect.stringContaining('"twice-39" gives "text" the tone "accent"')]);
  });

  test('IR533: a tone on something in a filled stack is said, by the block and the setting, and nothing else is', () => {
    const found = checkWith((d: Mutable<Definition>) => {
      const words = (tone: string) => ({ use: 'text', props: { tone }, text: { text: { $bind: 'words.example.title' } } });
      const inner = { name: 'toned', kind: 'composition', level: 'block', file: 'compositions/toned.json', purpose: 'x', props: {}, slots: [], composition: [words('accent')] };
      const filled = (wash: string, ...items: unknown[]) => ({ use: 'stack', props: { wash }, slots: { items } });
      const outer = { ...inner, name: 'outer', file: 'compositions/outer.json', composition: [filled('action', { use: 'toned' }, words('text'), words('data-1'), { use: 'button', props: { emphasis: 'quiet', tone: 'danger' } }), filled('quiet', words('success'))] };
      Object.assign(d.entries, { toned: inner, outer });
    }).filter(one => one.code === 'IR533');
    expect(found.map(one => one.severity)).toEqual(['warning']);
    expect(found[0]?.message).toContain('"toned" gives "text" the tone "accent" (tone) inside a stack with "wash": "action"');
  });

  test('the tones IR533 names are those the web points at the words colour', () => {
    expect([...AREA_TONES].sort()).toEqual(
      Object.entries(FILLED_SETTINGS)
        .filter(([, value]) => value === 'var(--ir-area-words)')
        .flatMap(([name]) => (name.startsWith('--color-') ? [name.slice('--color-'.length)] : []))
        .filter(step => ['muted', 'secondary', 'action', 'accent', 'danger', 'success', 'warning'].includes(step))
        .sort(),
    );
  });
});

describe('the corner of an overlay (0275)', () => {
  /** A button in the corner of a window, in a brand with these settings. */
  const inCorner = (props: Readonly<Record<string, unknown>>, settings: Readonly<Record<string, string>> = {}) =>
    checkWith((d: Mutable<Definition>) => {
      const button = { use: 'button', props, text: { label: 'Go' } };
      const composition = [{ use: 'overlay', props: { backdrop: 'scrim' }, slots: { corner: [button] } }];
      (d.entries as Record<string, unknown>)['lightbox'] = { name: 'lightbox', kind: 'composition', level: 'block', file: 'compositions/lightbox.json', purpose: 'x', props: {}, slots: [], composition };
      delete (d as { sides?: unknown }).sides;
      Object.assign(d.brands['a'] ?? {}, settings);
    }).filter(one => one.code === 'IR528' && one.message.includes('corner'));

  test('a button that fills nothing is drawn in the scrim\'s words, so black words of its own are no fault', () => {
    for (const emphasis of ['quiet', 'secondary', 'text']) {
      const base = `--button-${emphasis === 'text' ? 'bare' : emphasis}`;
      expect(inCorner({ emphasis }, { [`${base}-surface`]: 'transparent', [`${base}-text`]: '#000000' })).toEqual([]);
    }
  });

  test('IR528: a pale fill the scrim shows through cannot be read in the scrim\'s pale words', () => {
    const problems = inCorner({ emphasis: 'quiet' }, { '--button-quiet-surface': 'rgb(255 255 255 / 0.9)', '--button-quiet-text': '#000000' });
    expect(codes(problems)).toEqual(['IR528']);
    expect(problems[0]?.message).toContain('"--wash-scrim-text"');
  });

  test('IR528: a button that keeps its own look and fills nothing cannot be read there', () => {
    const problems = inCorner({ emphasis: 'quiet', ownlook: true }, { '--button-quiet-surface': 'transparent', '--button-quiet-text': '#000000' });
    expect(codes(problems)).toEqual(['IR528']);
  });
});
