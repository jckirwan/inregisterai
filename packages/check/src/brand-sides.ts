import { ownValue, parseColour, resolveToken, sideFile, sideOf, stepSetting, withSide } from '@inregister/definition';
import type { Definition, SideName, Tokens } from '@inregister/definition';
import { checkBrands, unsafeBrandText } from './brands.ts';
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

/** The optional kinds a dark side may set (0129). */
const DARK_KINDS = new Set(['colour', 'gradient', 'shadow', 'image']);
/** The scales whose steps are shadows. */
const SHADOW_SCALES = ['shadow', 'ring', 'glow'];
/** Paper is never dark, and a side changes no scale: what is said of print or of `scales.json` is not said of a side. */
const ofASide = (problem: Problem): boolean => !problem.where.endsWith(', in print') && !problem.where.includes(': --print-') && !problem.where.startsWith('brands/scales.json');

function shadowSettings(definition: Definition): Set<string> {
  return new Set(SHADOW_SCALES.flatMap(name => {
    const scale = ownValue(definition.scales, name);
    return scale === undefined ? [] : scale.steps.map(step => stepSetting(scale, step));
  }));
}

/** What is wrong with one setting of a dark side, or undefined. `value` is what it comes to on the side. */
function darkFault(definition: Definition, shadows: ReadonlySet<string>, name: string, light: string | undefined, value: string | undefined): string | undefined {
  if (name === '--color-scheme') return undefined;
  if (name.startsWith('--print-')) return 'is read on paper only, and paper is never dark';
  const optional = ownValue(definition.optionalSettings, name);
  if (optional?.kind !== undefined) return DARK_KINDS.has(optional.kind) ? undefined : `is a ${optional.kind}, not a colour, a gradient, a shadow or an image`;
  if (shadows.has(name) || name.endsWith('-shadow')) return undefined;
  // A light value that is unsafe is told of the brand (IR514), and says nothing about what the setting is.
  if (light === undefined || (parseColour(light) === undefined && unsafeBrandText(name, light) === undefined)) return 'is not a colour, a gradient, a shadow or an image';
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
  const [lightFile, file] = [`brands/${brand}.css`, sideFile(brand, side)];
  return brandRules(alone(withSide(definition, brand, side)))
    .filter(problem => !already.has(key(problem)) && ofASide(problem))
    .map(problem => ({
      ...problem,
      message: problem.message.startsWith(`In brand "${brand}", `) ? problem.message.replace('In brand', `On the ${side} side of brand`) : `On the ${side} side of brand "${brand}": ${problem.message}`,
      where: problem.where.replace(lightFile, file),
      ...(problem.fix === undefined ? {} : { fix: problem.fix.replaceAll(lightFile, file) }),
    }));
}

export function checkBrandSides(definition: Definition): Problem[] {
  const out = problemList();
  const shadows = shadowSettings(definition);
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
    for (const name of Object.keys(differs)) {
      const where = `${file}: ${name}`;
      if (name.startsWith('--palette-')) continue;
      if (!Object.hasOwn(own, name)) {
        refused = true;
        out.push(error('IR539', `The dark side of brand "${brand}" sets "${name}", which the brand does not have.`, where, `Set only what brands/${brand}.css has, or name a raw value of the side's own "--palette-...".`));
        continue;
      }
      // Unsafe text is the brand rules' to say (IR514), on the side laid over its brand.
      if (unsafeBrandText(name, differs[name] as string, ownValue(definition.optionalSettings, name)?.kind) !== undefined) continue;
      const fault = darkFault(definition, shadows, name, resolveToken(name, own, definition.sharedTokens), resolveToken(name, merged, definition.sharedTokens));
      if (fault === undefined) continue;
      refused = true;
      out.push(error('IR540', `The dark side of brand "${brand}" sets "${name}", which ${fault}.`, where, `Take "${name}" out of ${file}. A look that changes it is another brand.`));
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

