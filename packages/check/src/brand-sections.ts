import type { Definition, Tokens } from '@inregister/definition';
import { warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';

/**
 * A brand is a whole look a site or a customer chooses, never a way to restyle one part (0059).
 *
 * IR240 (warning) a `brand-section` names a brand that differs from another brand in fewer than one in ten of its settings,
 *       so it is a restyle of that brand made for one part, not a whole look. Said once per brand, at its first use.
 *       Of two near copies, the copy is the one listed later in inregister.json, and the default brand is never the copy.
 *
 * A brand bound to a value is passed over: what it names is known only while the site runs. A brand the definition does not
 * have is the shared list's to refuse, not this rule's.
 */
export function checkBrandSections(definition: Definition): Problem[] {
  const named = new Map<string, string>();
  for (const card of allCards(definition)) {
    walkCard(definition, card, ({ node, where }) => {
      const brand = node.use === 'brand-section' ? node.props?.['brand'] : undefined;
      if (typeof brand === 'string' && !named.has(brand)) named.set(brand, where);
    });
  }
  const out: Problem[] = [];
  const { brands: listed, defaultBrand } = definition.manifest;
  for (const [brand, where] of named) {
    const own = Object.hasOwn(definition.brands, brand) ? definition.brands[brand] : undefined;
    if (own === undefined || brand === defaultBrand) continue;
    // Of two brands that are near copies, the copy is the one listed later: the default brand, or one listed before it, came first.
    const before = Object.fromEntries(Object.entries(definition.brands).filter(([id]) => id === defaultBrand || listed.indexOf(id) < listed.indexOf(brand)));
    const nearest = nearestBrand(brand, own, before);
    const settings = Object.keys(own).length;
    if (nearest === undefined || nearest.differ * 10 >= settings) continue;
    out.push(
      warning(
        'IR240',
        `"brand-section" puts a part in brand "${brand}", which differs from brand "${nearest.id}" in only ${nearest.differ} of its ${settings} settings. A brand is a whole look a site chooses, not a way to restyle one part.`,
        where,
        `Take the part out of "brand-section" and give it its look with the block's own settings, each a step from the brand's scales (such as "tone", "size", "round" or "gap"). If no step gives the look, record it as a gap. Keep "brand-section" for showing a whole brand. See docs/decisions/0059-a-brand-is-a-whole-look-never-one-per-part.md.`,
      ),
    );
  }
  return out;
}

/** The other brand with the fewest settings that differ from `own`, and how many differ. */
function nearestBrand(id: string, own: Tokens, brands: Readonly<Record<string, Tokens>>): { id: string; differ: number } | undefined {
  let nearest: { id: string; differ: number } | undefined;
  for (const [other, tokens] of Object.entries(brands)) {
    if (other === id) continue;
    const names = new Set([...Object.keys(own), ...Object.keys(tokens)]);
    let differ = 0;
    for (const name of names) if (own[name] !== tokens[name]) differ += 1;
    if (nearest === undefined || differ < nearest.differ) nearest = { id: other, differ };
  }
  return nearest;
}
