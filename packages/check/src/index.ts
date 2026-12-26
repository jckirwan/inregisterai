import type { Definition } from '@inregister/definition';
import { checkAssets, checkFonts } from './assets.ts';
import { checkBehaviours } from './behaviours.ts';
import { checkOwn } from './own.ts';
import { checkOneOf } from './one-of.ts';
import { checkBrandSections } from './brand-sections.ts';
import { checkBrandSides } from './brand-sides.ts';
import { checkBrands, ownRuleFirst } from './brands.ts';
import { checkCoarseTap } from './coarse-tap.ts';
import { checkConstraints } from './constraints.ts';
import { checkContract } from './contract.ts';
import { checkImages } from './images.ts';
import { checkPictures } from './pictures.ts';
import { checkRichText } from './rich-text.ts';
import { checkPicks } from './picks.ts';
import { checkReach } from './reach.ts';
import { checkDuplicates } from './duplicates.ts';
import { checkFields } from './fields.ts';
import { checkForms } from './forms.ts';
import { checkHelpers } from './helpers.ts';
import { checkFormatters } from './formatters.ts';
import type { Problem, Room } from './problem.ts';
import { within } from './problem.ts';
import { checkRegistry } from './registry.ts';
import { checkScales } from './scales.ts';
import { checkVariants } from './variants.ts';
import { checkStructure } from './structure.ts';
import { checkText } from './text.ts';
import { checkUnusedAssets } from './unused-assets.ts';

export type { Problem, Room } from './problem.ts';
export { AREAS, TooMuchFound, areaOf, roomFor } from './problem.ts';
export { nestsTooDeep } from './structure.ts';
export { MIN_NODES, NEAR_MATCH } from './duplicates.ts';
export { MAX_SET_BYTES, SET_NAME } from './assets.ts';
export { unsafeBrandText } from './brands.ts';
export { applyOverlay, readOverlay } from './overlay.ts';
export type { Overlay } from './overlay.ts';
export { formatReport, summarize } from './report.ts';
export type { Summary } from './report.ts';

/**
 * The asset rules. What nothing uses is said only once every asset is sound: a broken asset is fixed or removed first,
 * and saying it is also unused would only be noise.
 */
function assetProblems(definition: Definition): Problem[] {
  const found = [...checkAssets(definition), ...checkFonts(definition), ...checkImages(definition)];
  return found.some(problem => problem.severity === 'error') ? found : [...found, ...checkUnusedAssets(definition)];
}

/**
 * Checks a whole definition against every rule.
 * Returns what is wrong, in plain words. An empty list means the definition is good.
 * With `room`, a check that finds more than fits throws `TooMuchFound`.
 */
export function check(given: Definition, options: { readonly room?: Room } = {}): Problem[] {
  const { problems: forms, readable } = checkForms(given);
  // What the rules look up once is held for this very object, so each check starts from nothing.
  const definition = { ...readable };
  const problems = within(options.room, () => [
    ...forms,
    ...checkStructure(definition),
    ...checkBehaviours(definition),
    ...checkOneOf(definition),
    ...checkPicks(definition),
    ...checkOwn(definition),
    ...checkFields(definition),
    ...checkReach(definition),
    ...checkText(definition),
    ...checkHelpers(definition),
    ...checkFormatters(definition),
    ...checkDuplicates(definition),
    ...checkBrands(definition),
    ...checkBrandSections(definition),
    ...checkBrandSides(definition),
    ...checkCoarseTap(definition),
    ...checkScales(definition),
    ...checkVariants(definition),
    ...checkContract(definition),
    ...checkConstraints(definition),
    ...checkRegistry(definition),
    ...assetProblems(definition),
    ...checkPictures(definition),
    ...checkRichText(definition),
  ]);
  return ownRuleFirst(problems).sort((a, b) => a.code.localeCompare(b.code));
}
