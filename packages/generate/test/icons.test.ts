import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { iconUses, iconsUsed, loadDefinition } from '@inregister/definition';
import type { Definition, PageCard } from '@inregister/definition';
import type { WebIcons } from '../../web/src/definition.ts';
import { brandStylesheet, webBundle } from '../src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const icons = webBundle(SAMPLE).icons as WebIcons;
const css = brandStylesheet(SAMPLE);

/** The text of the block whose selector list contains `selector`. */
function blockOf(selector: string): string {
  const at = css.indexOf(selector);
  const open = css.indexOf('{', at);
  return css.slice(open, css.indexOf('}', open));
}

describe('the web bundle and its icons', () => {
  test('bundle carries only used icons', () => {
    // A set need not have the filled form of a switch's knob icon: the plain one is drawn in its place.
    const filled = new Set(iconUses(SAMPLE).filter(use => use.filledFor === 'knobicon').map(use => use.name));
    const carried = Object.keys(icons.sets['lucide']?.icons ?? {});
    expect(carried.filter(name => !iconsUsed(SAMPLE).includes(name))).toEqual([]);
    expect(iconsUsed(SAMPLE).filter(name => !carried.includes(name) && !filled.has(name))).toEqual([]);
    expect(icons.sets['lucide']?.icons['rocket']).toBeUndefined();
  });

  test('an icon named on a part, or picked from a fixed list, is in the set', () => {
    const chooser = {
      name: 'k-chooser',
      level: 'block',
      kind: 'composition',
      purpose: 'Draws an icon picked from a fixed list, or a default.',
      file: 'compositions/k-chooser.json',
      props: { type: 'object', properties: { kind: { type: 'string', enum: ['rocket', 'anchor'] }, other: { type: 'string', format: 'icon' } } },
      composition: [
        { use: 'icon', props: { name: { $bind: 'props.kind' } } },
        { use: 'icon', props: { name: { $bind: 'props.other', via: 'or', args: { else: 'bell' } } } },
        { use: 'icon', props: { name: { $bind: 'props.kind', via: 'match', args: { to: 'rocket', then: 'flag', else: 'gift' } } } },
      ],
    };
    const page = { name: 'k-page', level: 'page', kind: 'composition', file: 'pages/k-page.json', composition: [{ use: 'menu', reach: { trigger: { icon: 'columns-3' } } }] };
    const used = iconsUsed({ ...SAMPLE, entries: { ...SAMPLE.entries, 'k-chooser': chooser, 'k-page': page } } as unknown as Definition);
    for (const name of ['columns-3', 'rocket', 'anchor', 'bell', 'flag', 'gift']) expect(used).toContain(name);
  });

  test('the bundle carries the base set aliases, so an old name such as close is found as x', () => {
    expect(icons.aliases['close']).toBe('x');
    expect(icons.aliases['add']).toBe('plus');
    expect(Object.hasOwn(icons.aliases, 'constructor')).toBe(false);
  });

  test('a pinned icon turns round right to left when its set says so, under its full key', () => {
    const page = { name: 'pin-page', level: 'page', kind: 'composition', purpose: 'x', route: '/pin', composition: [{ use: 'icon', props: { name: 'material:chevron_right' } }] } as unknown as PageCard;
    const pinned = { ...SAMPLE, entries: { ...SAMPLE.entries, 'pin-page': page } } as Definition;
    const bundle = webBundle(pinned).icons as WebIcons;
    expect(bundle.sets['material']?.icons['material:chevron_right']).toBeDefined();
    expect(bundle.sets['material']?.flip).toContain('material:chevron_right');
    expect(bundle.sets['lucide']?.flip).not.toContain('material:chevron_right');
  });

  test('brands map to sets', () => {
    expect(icons.brands['a']).toBe('lucide');
    expect(icons.brands['b']).toBe('material');
    expect(icons.base).toBe('lucide');
  });

  test('stylesheet shows the brand set by inheritance', () => {
    const b = blockOf('[data-brand="b"]');
    expect(b).toContain('--ir-show-material: inline-flex');
    expect(b).toContain('--ir-show-lucide: none');
    expect(css).toContain('.ir-set-material{display:var(--ir-show-material,none)!important}');
    expect(css).toContain('.ir-set-pinned{display:inline-flex!important}');
    expect(css).not.toMatch(/\[data-brand[^{]*\.ir-set-/);
    expect(css).not.toMatch(/\.ir-set-[^{]*\[data-brand/);
  });

  test('brand C shows lucide', () => {
    expect(blockOf('[data-brand="c"]')).toContain('--ir-show-lucide: inline-flex');
  });

  test('the default brand block also carries the show variables', () => {
    expect(blockOf(':root:not([data-brand])')).toContain('--ir-show-lucide: inline-flex');
  });
});
