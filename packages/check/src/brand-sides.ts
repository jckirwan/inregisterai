import { heldKinds, ownValue, parseColour, resolveToken, sideFile, sideOf, withSide } from '@inregister/definition';
import type { Definition, KindRule, SideName, Tokens } from '@inregister/definition';
import { checkBrands, unsafeBrandText, unsafeValueProblem } from './brands.ts';
import { checkImages } from './images.ts';
import { error, problemList, quoteList } from './problem.ts';
import type { Problem } from './problem.ts';
import { checkScales } from './scales.ts';

/**
 * A brand's sides (0130).
 *
 * IR538 a side names a brand that does not exist
 * IR539 a side sets a setting its brand does not have (a raw value of its own starts with `--palette-`)
 * IR540 a dark side sets a setting that is not a colour, a gradient, a shadow or an image
 * IR541 a dark side does not leave `--color-scheme` at dark
 *
 * Each side is then laid over its brand and the brand rules run on the result. What they find there and not on the brand
 * itself is said of the side.
 */

/** The kinds a dark side may set (0129). */
const DARK_KINDS = new Set(['colour', 'gradient', 'shadow', 'image']);
/**
 * Paper is never dark, and a side changes no scale: a floor measured in print, or a warning about `scales.json`, is not said
 * of a side. No filter may be the only word on a value, so what a side writes is refused or passed in `checkBrandSides`
 * first, and the brand rules run only when every value of it passed.
 */
const ofASide = (problem: Problem): boolean => !problem.where.endsWith(', in print') && !problem.where.includes(': --print-') && !(problem.severity === 'warning' && problem.where.startsWith('brands/scales.json'));

/** What is wrong with the kind of one setting of a dark side, or undefined. `value` is what it comes to on the side. */
function darkFault(held: ReadonlyMap<string, readonly KindRule[]>, name: string, light: string | undefined, value: string | undefined): string | undefined {
  if (name === '--color-scheme') return undefined;
  const kinds = held.get(name)?.map(rule => rule.kind);
  if (kinds !== undefined) {
    const other = kinds.find(kind => kind !== undefined && !DARK_KINDS.has(kind));
    return other === undefined ? undefined : `is a ${other}, not a colour, a gradient, a shadow or an image`;
  }
  if (name.endsWith('-shadow')) return undefined;
  // A light value that is unsafe is told of the brand (IR514), and says nothing about what the setting is.
  // A light value that cannot be worked out is told of the brand (IR503, IR504), and says nothing about what the setting is.
  if (light !== undefined && parseColour(light) === undefined && unsafeBrandText(name, light) === undefined) return 'is not a colour, a gradient, a shadow or an image';
  return value === undefined || parseColour(value) !== undefined ? undefined : `is "${value}", which is not a colour`;
}

function brandRules(definition: Definition): Problem[] {
  return [...checkBrands(definition), ...checkScales(definition), ...checkImages(definition)];
}

/** What the brand rules find with the side laid over its brand, and not without it. */
function rulesOnSide(definition: Definition, brand: string, side: SideName): Problem[] {
  const alone = (one: Definition): Definition => ({ ...one, brands: { [brand]: one.brands[brand] as Tokens } });
  const key = (problem: Problem): string => `${problem.code} ${problem.message}`;
  const already = new Set(brandRules(alone(definition)).map(key));
  return brandRules(alone(withSide(definition, brand, side)))
    .filter(problem => !already.has(key(problem)) && ofASide(problem))
    .map(problem => onSide(problem, brand, side));
}

/** A problem of a brand with a side laid over it, said of the side's file. */
function onSide(problem: Problem, brand: string, side: SideName): Problem {
  const [lightFile, file] = [`brands/${brand}.css`, sideFile(brand, side)];
  return {
    ...problem,
    message: problem.message.startsWith(`In brand "${brand}", `) ? problem.message.replace('In brand', `On the ${side} side of brand`) : `On the ${side} side of brand "${brand}": ${problem.message}`,
    where: problem.where.replace(lightFile, file),
    ...(problem.fix === undefined ? {} : { fix: problem.fix.replaceAll(lightFile, file) }),
  };
}

export function checkBrandSides(definition: Definition): Problem[] {
  const out = problemList();
  const held = heldKinds(definition);
  for (const brand of Object.keys(definition.sides?.dark ?? {}).sort()) {
    const file = sideFile(brand, 'dark');
    const own = ownValue(definition.brands, brand);
    if (own === undefined) {
      out.push(error('IR538', `"${file}" is a side of "${brand}", which is not a brand.`, file, `Name the file after a brand (${quoteList(definition.manifest.brands)}), or add the brand to inregister.json first.`));
      continue;
    }
    const differs = sideOf(definition, brand, 'dark') ?? {};
    const merged = withSide(definition, brand, 'dark').brands[brand] as Tokens;
    let refused = false;
    for (const [name, written] of Object.entries(differs)) {
      const where = `${file}: ${name}`;
      const refuse = (problem: Problem): void => {
        refused = true;
        out.push(problem);
      };
      const wrong = (fault: string): void => refuse(error('IR540', `The dark side of brand "${brand}" sets "${name}", which ${fault}.`, where, `Take "${name}" out of ${file}. A look that changes it is another brand.`));
      if (name.startsWith('--print-')) {
        wrong('is read on paper only, and paper is never dark');
        continue;
      }
      if (!name.startsWith('--palette-') && !Object.hasOwn(own, name)) {
        refuse(error('IR539', `The dark side of brand "${brand}" sets "${name}", which the brand does not have.`, where, `Set only what brands/${brand}.css has, or name a raw value of the side's own "--palette-...".`));
        continue;
      }
      const unsafe = unsafeValueProblem(brand, `brands/${brand}.css`, name, written, merged, definition);
      if (unsafe !== undefined) {
        refuse(onSide(unsafe, brand, 'dark'));
        continue;
      }
      if (name.startsWith('--palette-')) continue;
      const fault = darkFault(held, name, resolveToken(name, own, definition.sharedTokens), resolveToken(name, merged, definition.sharedTokens));
      if (fault !== undefined) wrong(fault);
    }
    const scheme = resolveToken('--color-scheme', merged, definition.sharedTokens)?.trim();
    if (scheme !== 'dark') {
      out.push(error('IR541', `The dark side of brand "${brand}" leaves "--color-scheme" at "${scheme ?? 'nothing'}", so the browser would draw its own controls and scroll bars light on a dark page.`, `${file}: --color-scheme`, `Write "--color-scheme: dark;" in ${file}.`));
    }
    // What is refused is not measured as well: one mistake is said once.
    if (!refused) out.push(...rulesOnSide(definition, brand, 'dark'));
  }
  return out;
}

