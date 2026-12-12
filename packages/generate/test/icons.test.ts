import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { iconsUsed, loadDefinition } from '@inregister/definition';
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
    expect(Object.keys(icons.sets['lucide']?.icons ?? {}).length).toBe(iconsUsed(SAMPLE).length);
    expect(icons.sets['lucide']?.icons['rocket']).toBeUndefined();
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
