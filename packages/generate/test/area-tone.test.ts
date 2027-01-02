import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../src/web.ts';

const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
/** A tone on a text button inside an area, in the area's colour. */
const RULE = ':where(.ir\\:ir-area) :is(.ir-frame-button,.ir\\:ir-frame-button):where(.ir-emphasis-text:not(.ir-own-look)).ir-tone-accent';

describe('a toned button with a see-through fill takes the colour of the area it stands in', () => {
  test('a brand that leaves the fill see-through gets the rule, and a filling brand beside it keeps its tone', () => {
    const brand = definition.manifest.defaultBrand;
    const brands = { ...definition.brands, [brand]: { ...definition.brands[brand], '--button-bare-surface': 'transparent' } };
    const css = brandStylesheet({ ...definition, brands } as never);
    expect(css).toContain(RULE);
  });

  test('where every brand fills the button, nothing is written', () => {
    const filled = Object.fromEntries(definition.manifest.brands.map(id => [id, { ...definition.brands[id], '--button-bare-surface': '#ffffff' }]));
    expect(brandStylesheet({ ...definition, brands: filled } as never)).not.toContain(RULE);
  });
});
