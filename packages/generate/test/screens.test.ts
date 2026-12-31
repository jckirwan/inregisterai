import { describe, expect, test } from 'bun:test';
import { join, resolve } from 'node:path';
import { loadDefinition, withScreens } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { atomsSheetName, scaleRules } from '../src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A site moves where the screen steps start (0220). */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const SCREENS = { sm: '37.5rem', md: '56.25rem', lg: '75rem', xl: '96rem', '2xl': '120rem' };
const MOVED = { ...SAMPLE, manifest: { ...SAMPLE.manifest, screens: SCREENS } } as Definition;

describe('screen widths in the output', () => {
  test("the brand stylesheet's step classes sit under the site's widths", () => {
    const css = scaleRules(MOVED);
    expect(css).toContain('@media (width >= 56.25rem){');
    expect(css).not.toContain('@media (width >= 48rem){');
  });

  test('every screen query of the built atoms stylesheet is one the swap knows', async () => {
    const built = await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), blockElementNames(SAMPLE), (SAMPLE.manifest.registerFrom ?? []).map(folder => resolve(SAMPLE.root, folder)));
    // Each width moved by a thousandth, so no usual width is left behind unseen.
    const css = withScreens(built, { sm: '40.001rem', md: '48.001rem', lg: '64.001rem', xl: '80.001rem', '2xl': '96.001rem' });
    expect([...css.matchAll(/@media[^{]*?(?:40|48|64|80|96)rem\)/g)].map(found => found[0])).toEqual([]);
    expect(css).not.toMatch(/breakpoint-(?:sm|md|lg|xl|2xl):(?:40|48|64|80|96)rem/);
    expect(css).toContain('max-width:48.001rem');
  });

  test('a moved sheet takes a name of its own, and an unmoved one keeps its name', () => {
    expect(atomsSheetName('a', SAMPLE)).toBe('ir-atoms.css');
    expect(atomsSheetName('a', MOVED)).toMatch(/^ir-atoms\.screens-[0-9a-f]{10}\.css$/);
  });
});
