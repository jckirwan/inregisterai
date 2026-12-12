import type { Definition } from '@inregister/definition';
import { checkAssets, checkFonts } from './assets.ts';
import { checkBrands } from './brands.ts';
import { checkContract } from './contract.ts';
import { checkImages } from './images.ts';
import { checkPictures } from './pictures.ts';
import { checkDuplicates } from './duplicates.ts';
import { checkFields } from './fields.ts';
import { checkHelpers } from './helpers.ts';
import type { Problem } from './problem.ts';
import { checkRegistry } from './registry.ts';
import { checkScales } from './scales.ts';
import { checkStructure } from './structure.ts';
import { checkText } from './text.ts';

export type { Problem } from './problem.ts';
export { AREAS, areaOf } from './problem.ts';
export { MIN_NODES, NEAR_MATCH } from './duplicates.ts';
export { MAX_SET_BYTES, SET_NAME } from './assets.ts';
export { unsafeBrandText } from './brands.ts';
export { applyOverlay, readOverlay } from './overlay.ts';
export type { Overlay } from './overlay.ts';
export { formatReport, summarize } from './report.ts';
export type { Summary } from './report.ts';

/**
 * Checks a whole definition against every rule.
 * Returns what is wrong, in plain words. An empty list means the definition is good.
 */
export function check(definition: Definition): Problem[] {
  const problems = [
    ...checkStructure(definition),
    ...checkFields(definition),
    ...checkText(definition),
    ...checkHelpers(definition),
    ...checkDuplicates(definition),
    ...checkBrands(definition),
    ...checkScales(definition),
    ...checkContract(definition),
    ...checkRegistry(definition),
    ...checkAssets(definition),
    ...checkFonts(definition),
    ...checkImages(definition),
    ...checkPictures(definition),
  ];
  return problems.sort((a, b) => a.code.localeCompare(b.code));
}
