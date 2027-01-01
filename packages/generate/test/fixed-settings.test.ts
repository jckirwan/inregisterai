import { describe, expect, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { siteMixes } from '../src/fixed-mixes.ts';
import { neverWritten, settingsGiven, trimStylesheet, type ClassNeeds, type Reach } from '../src/fixed.ts';

/** Which rules a site fixed at build time keeps by the settings it gives (0089, 0221). */
const needs: ClassNeeds = {
  always: ['ir:pressed'],
  behaviours: { spin: ['spinning'] },
  atoms: {
    button: { '': ['ir:plain'], emphasis: ['ir:loud'], size: ['ir:big'], 'size tone': ['ir:big-toned'], spinning: ['ir:spins'], waiting: ['ir:pressed', 'ir:waits', 'ir:own-says'] },
    text: { tone: ['ir:toned'] },
  },
};

function dropped(uses: object[], more: { variants?: object; behaviours?: object; own?: string; code?: string; keep?: string[] } = {}): (name: string) => boolean {
  const definition = { manifest: { fixedAtBuild: more.keep === undefined ? true : { keep: more.keep } } } as unknown as Definition;
  const bundle = { entries: { home: { composition: uses } }, variants: more.variants ?? {}, behaviours: more.behaviours ?? {} };
  const own = more.own ?? '';
  return neverWritten(needs, settingsGiven(definition, bundle, {} as Reach, more.code ?? '', own, needs), ['button', 'text'], own);
}

const button = (props: object = {}) => ({ use: 'button', props });

describe('the settings a site gives', () => {
  test('a setting nobody gives takes its rules, and one that is given keeps them', () => {
    const never = dropped([button({ emphasis: 'strong', size: false })]);
    expect(never('ir:loud')).toBe(false);
    expect(never('ir:plain')).toBe(false);
    expect(never('ir:big')).toBe(true);
  });

  test('a setting given only through a variant keeps its rules, for the variant a use picks', () => {
    const variants = { button: { loud: { emphasis: 'strong' }, large: { size: 'large' } } };
    const picked = dropped([button({ variant: 'loud' })], { variants });
    expect(picked('ir:loud')).toBe(false);
    expect(picked('ir:big')).toBe(true);
    // Bound to data, so it may be either.
    const bound = dropped([button({ variant: { $bind: 'props.look' } })], { variants });
    expect(bound('ir:loud')).toBe(false);
    expect(bound('ir:big')).toBe(false);
  });

  test('a setting bound to data counts, and settings bound as a whole count as every one', () => {
    expect(dropped([button({ size: { $bind: 'props.size' } })])('ir:big')).toBe(false);
    expect(dropped([{ use: 'button', props: { $bind: 'props.all' } }])('ir:big-toned')).toBe(false);
  });

  test('a setting a behaviour says keeps its rules only where the site has the behaviour', () => {
    expect(dropped([button()])('ir:spins')).toBe(true);
    expect(dropped([button()], { behaviours: { spin: {} } })('ir:spins')).toBe(false);
  });

  test('a setting the code sets, and an atom the site places in code of its own, keep their rules', () => {
    expect(dropped([button()], { code: "el.setAttribute('size', 'large')" })('ir:big')).toBe(false);
    expect(dropped([button()], { keep: ['button'] })('ir:big')).toBe(false);
    expect(dropped([button()], { own: 'host.innerHTML = "<ir-button></ir-button>"' })('ir:big')).toBe(false);
    expect(dropped([button()], { own: "'ir:own-says'" })('ir:own-says')).toBe(false);
  });

  test('a class that takes two settings needs both, from one use or from two', () => {
    expect(dropped([button({ size: 'large' })])('ir:big-toned')).toBe(true);
    expect(dropped([button({ size: 'large' }), button({ tone: 'quiet' })])('ir:big-toned')).toBe(false);
  });

  test('what the runtime puts on, and what the release does not list, stay', () => {
    const never = dropped([button()]);
    expect(never('ir:pressed')).toBe(false);
    expect(never('ir:unlisted')).toBe(false);
  });

  test("the stylesheet loses the rules by class, and by the product's own attributes and classes", () => {
    const css = '.ir\\:big{a:b}.ir\\:plain{c:d}[data-ir-gone]{e:f}[data-ir-here]{g:h}:not([data-ir-gone]) .ir-kept{i:j}';
    const kept = "'data-ir-here'; 'ir-kept'; ir:big ir:plain";
    const lean = trimStylesheet(css, kept, `dataset.irGone; ${kept}`, dropped([button()]));
    expect(lean).not.toContain('ir\\:big');
    expect(lean).not.toContain('e:f');
    expect(lean).toContain('ir\\:plain');
    expect(lean).toContain('g:h');
    expect(lean).toContain('i:j');
  });
});

describe("the site's own mixes of three or more settings", () => {
  const card = { kind: 'coded', props: { properties: { tone: { enum: ['quiet', 'loud'] }, size: { enum: ['large'] }, emphasis: { enum: ['strong'] }, count: { type: 'number' } } }, text: { label: {} } };
  const definition = { entries: { button: card }, locked: ['button'] } as unknown as Definition;
  const mixed = (uses: object[], variants: object = {}) => siteMixes(definition, { entries: { home: { composition: uses } }, variants });
  const three = { use: 'button', props: { tone: 'loud', size: 'large' }, text: { label: 'Buy' } };

  test('each is drawn once, and two settings are not drawn at all', () => {
    const { mixes, whole } = mixed([three, three, { use: 'button', props: { tone: 'loud', size: 'large' } }]);
    expect(mixes).toEqual([{ use: 'button', props: { tone: 'loud', size: 'large' }, text: { label: 'Word' } }]);
    expect(whole.size).toBe(0);
  });

  test("a variant's settings count, and a bound one is drawn with each of its values", () => {
    const variants = { button: { big: { size: 'large', emphasis: 'strong' } } };
    expect(mixed([{ use: 'button', props: { variant: 'big', tone: 'loud' } }], variants).mixes.map(mix => mix.props)).toEqual([{ size: 'large', emphasis: 'strong', tone: 'loud' }]);
    const bound = mixed([{ use: 'button', props: { tone: { $bind: 'props.tone' }, size: 'large', emphasis: 'strong' } }]);
    expect(bound.mixes.map(mix => mix.props['tone'])).toEqual(['quiet', 'loud']);
  });

  test('where the values cannot be listed, the atom keeps all its classes', () => {
    const { whole } = mixed([{ use: 'button', props: { count: { $bind: 'props.count' }, size: 'large', emphasis: 'strong' } }]);
    expect([...whole]).toEqual(['button']);
  });

  test('a class that takes three settings is kept where the site gives that mix, though the list puts it down to another', () => {
    const list: ClassNeeds = { always: [], behaviours: {}, atoms: { button: { variant: ['ir:three'] } } };
    const given = settingsGiven({ manifest: {} } as unknown as Definition, { entries: { home: { composition: [three] } } }, {} as Reach, '', '', list);
    expect(neverWritten(list, given, ['button'], '')('ir:three')).toBe(true);
    expect(neverWritten(list, given, ['button'], '', new Set(['ir:three']))('ir:three')).toBe(false);
  });
});
