import { composite, contrastOfColours, ownValue, parseColour, resolveToken, sideFile, sideOf, stepSetting, withSide } from '@inregister/definition';
import type { Colour, Definition, Tokens } from '@inregister/definition';
import { warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';

/**
 * IR547 (warning): a dark side leaves a fill as large as a section or a panel to its brand, and there it comes out light (0146).
 *
 * The floors cannot see it: dark words on a light panel read well, and a dark page still gets a light slab in the middle. The
 * usual cause is `--inverse-panel`, which is the page's text colour until a brand says otherwise.
 *
 * It is about a look nobody chose, so a side that writes the fill itself is never warned, light or not.
 */

const PANEL = '--inverse-panel';
const RAISED = '--inverse-raised';
const BLACK: Colour = { rgb: [0, 0, 0], alpha: 1 };

/** The washes some page or composition fills a stack with. On a badge or a button a wash is small. A scrim lies on a picture. */
function sectionWashes(definition: Definition): string[] {
  const scale = definition.scales['wash'];
  if (scale === undefined) return [];
  const steps = new Set(scale.steps.map(String).filter(step => step !== 'scrim'));
  const found = new Set<string>();
  for (const card of allCards(definition)) {
    walkCard(definition, card, ({ node }) => {
      const wash = node.use === 'stack' ? node.props?.['wash'] : undefined;
      if (typeof wash === 'string' && steps.has(wash)) found.add(stepSetting(scale, wash));
    });
  }
  return [...found].sort();
}

/** Whether a fill on a dark page is a light one: lighter than the page, and nearer to its words than to it. */
function isLight(fill: Colour, page: Colour, words: Colour): boolean {
  const light = (colour: Colour): number => contrastOfColours(colour, BLACK);
  const drawn = fill.alpha < 1 ? composite(fill, page) : fill;
  return light(words) > light(page) && light(drawn) > light(page) && contrastOfColours(drawn, page) > contrastOfColours(drawn, words);
}

/** IR547 for the dark side of one brand. */
export function lightFills(definition: Definition, brand: string): Problem[] {
  const own = sideOf(definition, brand, 'dark') ?? {};
  const merged: Tokens = ownValue(withSide(definition, brand, 'dark').brands, brand) ?? {};
  const read = (name: string): string | undefined => resolveToken(name, merged, definition.sharedTokens);
  const [page, words] = ['--color-surface', '--color-text'].map(name => parseColour(read(name) ?? ''));
  // What cannot be measured, the floors already say.
  if (page === undefined || words === undefined || page.alpha < 1) return [];
  const fills = [PANEL, RAISED, ...sectionWashes(definition)];
  /** The fill one takes its colour from: a card follows its panel until a brand says otherwise, and is told of once with it. */
  const source = (name: string, seen: readonly string[] = []): string => {
    const [, followed] = /^var\((--[a-z0-9-]+)\)$/.exec((ownValue(merged, name) ?? '').trim()) ?? [];
    return Object.hasOwn(own, name) || followed === undefined || !fills.includes(followed) || seen.includes(followed) ? name : source(followed, [...seen, name]);
  };
  const file = sideFile(brand, 'dark');
  return [...new Set(fills.map(name => source(name)))].flatMap(name => {
    const value = read(name);
    const fill = parseColour(value ?? '');
    if (Object.hasOwn(own, name) || fill === undefined || !isLight(fill, page, words)) return [];
    const its = name === PANEL || name === RAISED ? '--inverse-text' : `${name}-text`;
    return [
      warning(
        'IR547',
        `The dark side of brand "${brand}" does not say what "${name}" is, and it comes out light (${value}): a light slab on a dark page.`,
        `${file}: ${name}`,
        `Set "${name}" in ${file} to a deep colour, with light words in "${its}". If the brand wants it light, say so there: "${name}: ${ownValue(merged, name) ?? value};".`,
      ),
    ];
  });
}
