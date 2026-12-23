import { brandIconSet, parseColour, ownValue } from '@inregister/definition';
import type { Definition, Tokens } from '@inregister/definition';
import { quoteList, warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';

/**
 * A brand is a whole look a site or a customer chooses, never a way to restyle one part (0059).
 *
 * IR240 (warning) a `brand-section` names a brand that differs from another brand in fewer than one in ten of its settings,
 *       so it is a restyle of that brand made for one part, not a whole look. Said once per brand, at its first use.
 *       Of two near copies, the copy is the one listed later in inregister.json, and the default brand is never the copy.
 *
 * IR241 (warning) four or more brands are near copies of one brand and bring no colour, typeface, icon set or picture of their
 *       own, so they are restyles made to be switched between, however a page names them. Read from the list of brands alone.
 *       Four, so that a light and dark pair, a second brand, and a dense or large look or two beside the site's own pass.
 *
 * A brand bound to a value is passed over by IR240: what it names is known only while the site runs, which is why IR241 reads
 * the list. A brand the definition does not have is the shared list's to refuse, not this rule's.
 */
export function checkBrandSections(definition: Definition): Problem[] {
  const named = new Map<string, string>();
  for (const card of allCards(definition)) {
    walkCard(definition, card, ({ node, where }) => {
      const brand = node.use === 'brand-section' ? node.props?.['brand'] : undefined;
      if (typeof brand === 'string' && !named.has(brand)) named.set(brand, where);
    });
  }
  const out = problemList();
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
  return [...out, ...checkRestyles(definition, new Set(out.length === 0 ? [] : [...named.keys()]))];
}

/** How many restyles of one brand are too many to be looks a site chooses (0059). */
const RESTYLES = 4;

function checkRestyles(definition: Definition, said: ReadonlySet<string>): Problem[] {
  const { brands: listed, defaultBrand } = definition.manifest;
  // The default brand came first, then the rest as listed. A copy of a copy counts as a copy of the first.
  const order = [defaultBrand, ...listed.filter(id => id !== defaultBrand)];
  const originals = new Map<string, string>();
  const copies = new Map<string, string[]>();
  for (const [index, brand] of order.entries()) {
    const own = Object.hasOwn(definition.brands, brand) ? definition.brands[brand] : undefined;
    if (own === undefined) continue;
    const before = Object.fromEntries(order.slice(0, index).flatMap(id => (Object.hasOwn(definition.brands, id) ? [[id, definition.brands[id] as Tokens]] : [])));
    const nearest = nearestBrand(brand, own, before);
    if (nearest === undefined || nearest.differ * 10 >= Object.keys(own).length) continue;
    const original = originals.get(nearest.id) ?? nearest.id;
    if (bringsItsOwn(definition, brand, original)) continue;
    originals.set(brand, original);
    copies.set(original, [...(copies.get(original) ?? []), brand]);
  }
  return [...copies]
    .filter(([, brands]) => brands.length >= RESTYLES && brands.some(brand => !said.has(brand)))
    .map(([original, brands]) =>
      warning(
        'IR241',
        `Brands ${quoteList(brands)} are near copies of brand "${original}" with no colour, typeface, icon set or picture of their own. A brand is a whole look a site chooses, not a way to restyle one part.`,
        'inregister.json: brands',
        `Remove these brands and give each part its look with the block's own settings, each a step from the brand's scales (such as "tone", "size", "round" or "gap"). If no step gives the look, record it as a gap. See docs/decisions/0059-a-brand-is-a-whole-look-never-one-per-part.md.`,
      ),
    );
}

/** Whether a brand has something to be known by that the original has not: a colour, a typeface, an icon set or a picture. */
function bringsItsOwn(definition: Definition, brand: string, original: string): boolean {
  const tokens = (id: string): Tokens => ownValue(definition.brands, id) ?? {};
  const theirs = coloursIn(tokens(original));
  if ([...coloursIn(tokens(brand))].some(colour => !theirs.has(colour))) return true;
  if (['--font-heading', '--font-body', '--font-code'].some(name => ownValue(tokens(brand), name) !== ownValue(tokens(original), name))) return true;
  if (brandIconSet(definition, brand) !== brandIconSet(definition, original)) return true;
  return Object.values(definition.images).some(image => Object.hasOwn(image.variants ?? {}, brand));
}

const WRITTEN_COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch)\([^()]*\)/gi;

/** Every colour written out in a brand's settings, in one form, so `#FFF` and `#ffffff` are the same one, and so is a colour at another strength, as a shadow draws it. */
function coloursIn(tokens: Tokens): Set<string> {
  const out = new Set<string>();
  for (const value of Object.values(tokens)) {
    for (const written of [value.trim(), ...(value.match(WRITTEN_COLOUR) ?? [])]) {
      const colour = parseColour(written);
      if (colour !== undefined && colour.alpha > 0) out.add(colour.rgb.join(' '));
    }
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
    for (const name of names) if (ownValue(own, name) !== ownValue(tokens, name)) differ += 1;
    if (nearest === undefined || differ < nearest.differ) nearest = { id: other, differ };
  }
  return nearest;
}
