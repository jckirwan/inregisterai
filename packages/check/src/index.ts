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
import { checkHandedColumns } from './formats.ts';
import { checkUnreached } from './unreached.ts';
import { checkRichText } from './rich-text.ts';
import { checkPicks } from './picks.ts';
import { checkReach } from './reach.ts';
import { checkDuplicates } from './duplicates.ts';
import { checkFields } from './fields.ts';
import { checkFileNames } from './file-names.ts';
import { checkForms } from './forms.ts';
import { checkHelpers } from './helpers.ts';
import { checkFormatters } from './formatters.ts';
import type { Problem, Room } from './problem.ts';
import { problemList, within } from './problem.ts';
import { checkLinkWords } from './link-words.ts';
import { checkRegistry } from './registry.ts';
import { checkScales, wordSettings } from './scales.ts';
export { wordSettings };
import { checkVariants } from './variants.ts';
import { checkStructure } from './structure.ts';
import { checkTables } from './tables.ts';
import { checkFigures } from './figures.ts';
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

interface Rule {
  readonly run: (definition: Definition) => readonly Problem[];
  /** It reads what a brand sets, so a brand change may change what it finds. `brand-change.test.ts` holds this to what each rule reads. */
  readonly readsBrands?: true;
}

/** Every rule, in the order it is run. */
export const RULES: readonly Rule[] = [
  { run: checkStructure },
  { run: checkFileNames },
  { run: checkBehaviours, readsBrands: true },
  { run: checkOneOf },
  { run: checkPicks },
  { run: checkTables },
  { run: checkOwn },
  { run: checkFields },
  { run: checkReach },
  { run: checkText },
  { run: checkFigures },
  { run: checkHelpers },
  { run: checkFormatters },
  { run: checkDuplicates },
  { run: checkBrands, readsBrands: true },
  { run: checkBrandSections, readsBrands: true },
  { run: checkBrandSides, readsBrands: true },
  { run: checkCoarseTap, readsBrands: true },
  { run: checkScales, readsBrands: true },
  { run: checkVariants },
  { run: checkContract },
  { run: checkConstraints },
  { run: checkRegistry },
  { run: assetProblems, readsBrands: true },
  { run: checkPictures },
  { run: checkHandedColumns },
  { run: checkUnreached },
  { run: checkRichText },
  { run: checkLinkWords },
];

/** What a check found: the problems to say, and what each rule gave, in the order of `RULES`. */
export interface Checked {
  readonly problems: Problem[];
  readonly byRule: readonly (readonly Problem[])[];
}

/**
 * Checks a whole definition against every rule, and keeps what each rule gave. `brandsChangedSince` is what a check found
 * before a change that only set values of brands the definition already had: a rule that reads no brand would find the same
 * again, so what it gave is used and it is not run. The answer is the same as without it.
 */
export function checkByRule(given: Definition, options: { readonly room?: Room; readonly brandsChangedSince?: Checked } = {}): Checked {
  const { problems: forms, readable } = checkForms(given);
  // What the rules look up once is held for this very object, so each check starts from nothing.
  const definition = { ...readable };
  const byRule = within(options.room, () =>
    RULES.map((rule, index) => {
      const had = rule.readsBrands === true ? undefined : options.brandsChangedSince?.byRule[index];
      if (had === undefined) return rule.run(definition);
      // Put in a list of this check, so it counts toward the room as it would if the rule had run.
      const again = problemList();
      again.push(...had);
      return again;
    }),
  );
  return { problems: ownRuleFirst([...forms, ...byRule.flat()]).sort((a, b) => a.code.localeCompare(b.code)), byRule };
}

/**
 * Checks a whole definition against every rule.
 * Returns what is wrong, in plain words. An empty list means the definition is good.
 * With `room`, a check that finds more than fits throws `TooMuchFound`.
 */
export function check(given: Definition, options: { readonly room?: Room } = {}): Problem[] {
  return checkByRule(given, options).problems;
}
