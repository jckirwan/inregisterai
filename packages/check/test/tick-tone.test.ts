import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { dropContrastSides, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';
import type { CompositionNode } from '@inregister/definition';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A checkbox, radio or switch takes a tone for its filled part, held at 3 to 1 on whatever it can stand on. */
const tick = (tone: string, use = 'checkbox') => ({ use, props: { tone }, text: { label: 'Note' as never } });
const on = (nodes: readonly CompositionNode[], settings: Readonly<Record<string, string>> = {}) =>
  checkWith((d: Mutable<Definition>) => {
    dropContrastSides(d);
    // Only what a test draws is held: the page of more atoms draws toned ticks in places of its own.
    (d.entries as Record<string, { composition?: unknown[] }>)['atoms-more-page']!.composition = [];
    Object.assign(d.brands['a'] ?? {}, settings);
    (entry(d, 'home-page').composition ??= []).push(...(structuredClone(nodes) as Mutable<CompositionNode>[]));
  }).filter(one => one.code === 'IR505' || one.code === 'IR513' || one.code === 'IR533' || one.code === 'IR105');
/** The floors of a toned tick alone, as the surfaces they are read on. */
const fails = (nodes: readonly CompositionNode[], settings: Readonly<Record<string, string>>) =>
  [...new Set(on(nodes, settings).filter(one => one.message.includes('in a tone')).map(one => one.where.replace('brands/a.css: --color-danger on ', '')))];

const inside = (use: string, props: Record<string, unknown>, child: CompositionNode, slot = 'items'): CompositionNode => ({ use, props, slots: { [slot]: [child] } });
const RED = '--color-danger';

describe('a tick in a tone', () => {
  test('the tones the words hold pass, on the page', () => {
    for (const tone of ['action', 'success', 'danger']) expect(on([tick(tone)])).toEqual([]);
  });

  test('a data colour that is seen as a shape passes, though not as words', () => {
    expect(on([tick('data-2')], { '--data-2': '#c77700', '--data-2-text': '#000000' })).toEqual([]);
  });

  test('a data colour that cannot be seen is refused', () => {
    expect(codes(on([tick('data-2', 'switch')], { '--data-2': '#ffd666', '--data-2-text': '#000000' }))).toContain('IR513');
  });

  // Each place keeps the page's tones, so a fill there of the tone's own colour is refused, naming the brand.
  const places: readonly (readonly [string, readonly CompositionNode[], Record<string, string>, string])[] = [
    ['a footer bar', [tick('danger')], { '--footer-surface': `var(${RED})` }, '--footer-surface'],
    ['a disclosure', [tick('danger')], { '--disclosure-surface': `var(${RED})` }, '--disclosure-surface'],
    ['a table head', [tick('danger')], { '--table-head-surface': `var(${RED})` }, '--table-head-surface'],
    ['a card under a pointer', [tick('danger')], { '--card-hover-surface': `var(${RED})` }, '--card-hover-surface'],
    ['the halo under a pointer', [tick('danger')], { '--halo-tint': `var(${RED})` }, '--halo-tint'],
    ['a picked card with no words colour of its own', [inside('card', { picked: true }, tick('danger'))], { '--chosen-surface': `var(${RED})` }, '--chosen-surface'],
    ['a stack with a pale wash', [inside('stack', { wash: 'muted' }, tick('danger'))], { '--wash-muted': `var(${RED})` }, '--wash-muted'],
    ['a filled tag', [inside('tag', { fill: 'data-1' }, tick('danger'), 'end')], { '--data-1': `var(${RED})` }, '--data-1'],
  ];
  for (const [place, nodes, settings, surface] of places) {
    test(`IR505 on ${place}`, () => expect(fails(nodes, settings)).toContain(surface));
  }

  test('a data colour is held on a wash only where a tick in it stands there', () => {
    const settings = { '--data-2': '#c77700', '--data-2-text': '#000000', '--wash-danger': '#c77700' };
    const apart = [inside('stack', { wash: 'danger' }, tick('action')), tick('data-2')];
    expect(fails(apart, settings).join(' ')).not.toContain('--data-2');
    const under = on([inside('stack', { wash: 'danger' }, tick('data-2'))], settings);
    expect(under.some(one => one.where.includes('--data-2') && one.where.includes('--wash-danger'))).toBe(true);
  });

  test('a tone handed in by a composition is any tone, unless the composition lists the ones it offers', () => {
    const settings = { '--footer-surface': `var(${RED})` };
    const held = (tone: unknown): boolean =>
      checkWith((d: Mutable<Definition>) => {
        dropContrastSides(d);
        Object.assign(d.brands['a'] ?? {}, settings);
        (d.entries as Record<string, unknown>)['toned-frame'] = { name: 'toned-frame', level: 'block', kind: 'composition', purpose: 'A frame.', file: 'x', props: { type: 'object', properties: { tone } }, composition: [{ use: 'checkbox', props: { tone: { $bind: 'props.tone' } }, text: { label: 'Note' } }] };
      }).some(one => one.message.includes('in a tone') && one.where.includes('--color-disabled'));
    expect(held({ type: 'string', enum: ['action', 'disabled'] })).toBe(true);
    expect(held({ type: 'string', enum: ['action', 'success'] })).toBe(false);
  });

  test('the disabled grey is held too: the sample footer bar is too close to it', () => {
    expect(fails([tick('disabled')], {})).toContain('brands/a.css: --color-disabled on --footer-surface');
  });

  test('none of those is held where the tick has no tone, or no page draws the place', () => {
    const plain = { use: 'checkbox', text: { label: 'Note' as never } };
    expect(fails([plain], { '--footer-surface': `var(${RED})` })).toEqual([]);
    expect(fails([tick('danger')], { '--wash-muted': `var(${RED})`, '--data-1': `var(${RED})` })).toEqual([]);
  });

  test('a picked card with --chosen-text gives its ticks that colour, held by the card floor', () => {
    expect(fails([inside('card', { picked: true }, tick('danger'))], { '--chosen-text': '#ffffff', '--chosen-surface': `var(${RED})` })).toEqual([]);
  });

  test('IR533: a data colour in a filled stack is not drawn there, as a text tone is not', () => {
    for (const wash of ['action', 'scrim']) expect(codes(on([inside('stack', { wash }, tick('data-1'))]))).toContain('IR533');
  });
});
