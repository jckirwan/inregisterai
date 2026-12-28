import { SIDE_NAMES, SIDE_WORDS, heldKinds, ownValue, parseColour, referencesIn, resolveToken, sideFile, sideOf, withSide } from '@inregister/definition';
import type { Definition, KindRule, SideName, Tokens } from '@inregister/definition';
import { checkBrands, floorContrasts, unsafeBrandText, unsafeValueProblem } from './brands.ts';
import { lightFills } from './dark-fills.ts';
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
 * IR543 a more contrast side sets something other than a colour or a line width
 * IR544 a more contrast side draws a line thinner
 * IR545 a more contrast side lowers the contrast of a pair
 * IR546 a dark more contrast side of a brand with no dark side
 * IR547 (warning) a dark side leaves a large fill to its brand, where it comes out light (`dark-fills.ts`)
 *
 * Each side is then laid over what its reader would see without it, and the brand rules run on the result. What they find
 * there and not without it is said of the side. A more contrast side is measured against the raised floors (`contrast.ts`).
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
  // A light value that cannot be worked out is told of the brand (IR503, IR504, IR514), and says nothing about what the setting is.
  if (light !== undefined && parseColour(light) === undefined && unsafeBrandText(name, light) === undefined) return 'is not a colour, a gradient, a shadow or an image';
  return value === undefined || parseColour(value) !== undefined ? undefined : `is "${value}", which is not a colour`;
}

/** The settings that say how thick a line is, which a more contrast side may set besides colours. */
const LINE_WIDTH = /^(--(?:[a-z0-9-]+-)?(?:border|rule|line|ring|top|join|mark)-width|--icon-line)$/;

/** The four sides of a width written as a margin is, in px, or undefined where one cannot be read. */
function widths(value: string): readonly number[] | undefined {
  const read = value.trim().split(/\s+/).map(one => {
    const [, number, unit] = /^(\d*\.?\d+)(px|rem)?$/.exec(one) ?? [];
    if (number === undefined || (unit === undefined && Number(number) !== 0)) return undefined;
    return Number(number) * (unit === 'rem' ? 16 : 1);
  });
  if (read.length > 4 || read.some(one => one === undefined)) return undefined;
  const [top = 0, right = top, bottom = top, left = right] = read as number[];
  return [top, right, bottom, left];
}

/** What is wrong with one setting of a more contrast side, or undefined. `before` and `after` are what it comes to. */
function contrastFault(held: ReadonlyMap<string, readonly KindRule[]>, name: string, before: string | undefined, after: string | undefined): { readonly code: 'IR543' | 'IR544'; readonly fault: string } | undefined {
  if (LINE_WIDTH.test(name)) {
    const [was, is] = [widths(before ?? '0'), widths(after ?? '')];
    if (was !== undefined && is !== undefined && is.every((side, at) => side >= (was[at] as number))) return undefined;
    return { code: 'IR544', fault: `is "${after ?? ''}", which is not as thick as the "${before ?? ''}" it replaces, or cannot be compared with it` };
  }
  const kinds = held.get(name)?.map(rule => rule.kind);
  const other = kinds?.find(kind => kind !== undefined && kind !== 'colour');
  const colour = (value: string | undefined): boolean => value === undefined || parseColour(value) !== undefined;
  if (other !== undefined) return { code: 'IR543', fault: `is a ${other}, not a colour or a line width` };
  if (kinds === undefined && (name.endsWith('-shadow') || !colour(before))) return { code: 'IR543', fault: 'is not a colour or a line width' };
  return kinds !== undefined || colour(after) ? undefined : { code: 'IR543', fault: `is "${after ?? ''}", which is not a colour` };
}

function brandRules(definition: Definition): Problem[] {
  return [...checkBrands(definition), ...checkScales(definition), ...checkImages(definition)];
}

const alone = (definition: Definition, brand: string): Definition => ({ ...definition, brands: { [brand]: definition.brands[brand] as Tokens } });

/** A problem of a brand with a side laid over it, said of the side's file. */
function onSide(problem: Problem, brand: string, side: SideName): Problem {
  const [lightFile, file] = [`brands/${brand}.css`, sideFile(brand, side)];
  const words = `On the ${SIDE_WORDS[side]} of brand`;
  return {
    ...problem,
    message: problem.message.startsWith(`In brand "${brand}", `) ? problem.message.replace('In brand', () => words) : `${words} "${brand}": ${problem.message}`,
    where: problem.where.replace(lightFile, () => file),
    ...(problem.fix === undefined ? {} : { fix: problem.fix.replaceAll(lightFile, () => file) }),
  };
}

/** What is wrong with the settings one side writes. Nothing of a side that has a fault is measured: one mistake is said once. */
function sideValues(definition: Definition, held: ReadonlyMap<string, readonly KindRule[]>, brand: string, side: SideName): Problem[] {
  const file = sideFile(brand, side);
  const own = definition.brands[brand] as Tokens;
  const under = side === 'dark.more-contrast' ? withSide(definition, brand, 'dark') : definition;
  const before = under.brands[brand] as Tokens;
  const merged = withSide(definition, brand, side).brands[brand] as Tokens;
  const out: Problem[] = [];
  const named = `The ${SIDE_WORDS[side]} of brand "${brand}" sets`;
  for (const [name, written] of Object.entries(sideOf(definition, brand, side) ?? {})) {
    const where = `${file}: ${name}`;
    const takeOut = `Take "${name}" out of ${file}.`;
    const wrong = (fault: string, code: 'IR540' | 'IR543' | 'IR544' = side === 'dark' ? 'IR540' : 'IR543'): void => {
      const fix = code === 'IR544' ? `Make "${name}" at least as thick as it is without the side, in px or rem, or take it out of ${file}.` : `${takeOut} A look that changes it is another brand.`;
      out.push(error(code, `${named} "${name}", which ${fault}.`, where, fix));
    };
    if (name.startsWith('--print-')) {
      wrong(side === 'dark' ? 'is read on paper only, and paper is never dark' : 'is read on paper only, where no reader setting applies');
      continue;
    }
    if (!name.startsWith('--palette-') && !Object.hasOwn(own, name)) {
      out.push(error('IR539', `${named} "${name}", which the brand does not have.`, where, `Set only what brands/${brand}.css has, or name a raw value of the side's own "--palette-...".`));
      continue;
    }
    const unsafe = unsafeValueProblem(brand, `brands/${brand}.css`, name, written, merged, definition);
    if (unsafe !== undefined) {
      out.push(onSide(unsafe, brand, side));
      continue;
    }
    const after = resolveToken(name, merged, definition.sharedTokens);
    if (name.startsWith('--palette-')) {
      // A raw value may be read by any setting, so a more contrast side's can only be a colour.
      if (side !== 'dark' && (after === undefined || parseColour(after) === undefined)) wrong(`is "${written}", which is not a colour`);
      continue;
    }
    const was = resolveToken(name, before, definition.sharedTokens);
    if (side === 'dark') {
      const fault = darkFault(held, name, was, after);
      if (fault !== undefined) wrong(fault);
    } else {
      const found = contrastFault(held, name, was, after);
      if (found !== undefined) wrong(found.fault, found.code);
    }
  }
  const scheme = resolveToken('--color-scheme', merged, definition.sharedTokens)?.trim();
  if (side === 'dark' && scheme !== 'dark') {
    out.push(error('IR541', `The dark side of brand "${brand}" leaves "--color-scheme" at "${scheme ?? 'nothing'}", so the browser would draw its own controls and scroll bars light on a dark page.`, `${file}: --color-scheme`, `Write "--color-scheme: dark;" in ${file}.`));
  }
  return out;
}

interface Lowered {
  readonly pair: string;
  readonly ratio: number;
  readonly was: number;
  readonly drawn: readonly string[];
}

/** Each pair the floors read that is closer together with the side than without it. */
function lowered(without: Definition, laid: Definition, brand: string): Lowered[] {
  const before = floorContrasts(without, brand);
  return [...floorContrasts(laid, brand)].flatMap(([pair, { ratio, drawn }]) => {
    const was = before.get(pair)?.ratio;
    return was === undefined || ratio >= was - 0.005 ? [] : [{ pair, ratio, was, drawn }];
  });
}

/** The first setting the side writes that a setting reads, itself included, or undefined. */
function writtenBy(name: string, tokens: Tokens, shared: Tokens, differs: Tokens, seen: Set<string> = new Set()): string | undefined {
  if (seen.has(name)) return undefined;
  seen.add(name);
  if (Object.hasOwn(differs, name)) return name;
  for (const read of referencesIn(ownValue(tokens, name) ?? ownValue(shared, name) ?? '')) {
    const found = writtenBy(read, tokens, shared, differs, seen);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** IR545, said once for each setting of the side that brings pairs closer: the worst of them, and how many more. */
function saidLowered(definition: Definition, pairs: readonly Lowered[], brand: string, side: SideName): Problem[] {
  const file = sideFile(brand, side);
  const merged = withSide(definition, brand, side).brands[brand] as Tokens;
  const differs = sideOf(definition, brand, side) ?? {};
  const causes = new Map<string, Lowered[]>();
  for (const one of pairs) {
    const cause = one.drawn.map(name => writtenBy(name, merged, definition.sharedTokens, differs)).find(Boolean) ?? one.pair;
    causes.set(cause, [...(causes.get(cause) ?? []), one]);
  }
  return [...causes].map(([cause, those]) => {
    const worst = those.reduce((most, one) => (one.ratio / one.was < most.ratio / most.was ? one : most));
    const [text, on] = worst.pair.split(' on ');
    const more = those.length - 1;
    const rest = more === 0 ? '' : ` ${more} more ${more === 1 ? 'pair is' : 'pairs are'} brought closer by it too.`;
    return error(
      'IR545',
      `On the ${SIDE_WORDS[side]} of brand "${brand}", "${cause}" brings "${text}" on "${on}" to a contrast of ${worst.ratio.toFixed(2)}, lower than the ${worst.was.toFixed(2)} without the side.${rest}`,
      `${file}: ${cause}`,
      `Change "${cause}" in ${file} so the pair is at least as far apart as without it, or take it out of that file. This file is what a reader who asks for more contrast sees, so a change to brands/${brand}.css is held to it too.`,
    );
  });
}

/** What to do about a pair under its floor on a more contrast side: the person may only have changed the brand. */
function followSide(problem: Problem, brand: string, side: SideName): Problem {
  const file = sideFile(brand, side);
  const [, pair] = problem.where.split(`${file}: `);
  if (problem.code !== 'IR505' || pair === undefined || !pair.includes(' on ')) return problem;
  // A surface the product mixes, such as a row's tint, is no setting.
  const named = pair.split(' on ').filter(name => name.startsWith('--')).map(name => `"${name}"`).join(' or ');
  return { ...problem, fix: `Set ${named} in ${file} to a colour that reaches the least named. That file is what a reader who asks for more contrast sees, so a colour that passes in brands/${brand}.css must reach it there too.` };
}

export function checkBrandSides(definition: Definition): Problem[] {
  const out = problemList();
  const held = heldKinds(definition);
  const brands = [...new Set(SIDE_NAMES.flatMap(side => Object.keys(definition.sides?.[side] ?? {})))].sort();
  for (const brand of brands) {
    // The brand rules on what a reader sees without a side, run once for each, since a side is told only what it adds.
    const found = new Map<SideName | undefined, readonly Problem[]>();
    const rules = (side: SideName | undefined): readonly Problem[] => {
      const known = found.get(side) ?? brandRules(alone(side === undefined ? definition : withSide(definition, brand, side), brand));
      found.set(side, known);
      return known;
    };
    for (const side of SIDE_NAMES) {
      if (sideOf(definition, brand, side) === undefined) continue;
      const file = sideFile(brand, side);
      if (ownValue(definition.brands, brand) === undefined) {
        out.push(error('IR538', `"${file}" is a side of "${brand}", which is not a brand.`, file, `Name the file after a brand (${quoteList(definition.manifest.brands)}), or add the brand to inregister.json first.`));
        continue;
      }
      if (side === 'dark.more-contrast' && sideOf(definition, brand, 'dark') === undefined) {
        out.push(error('IR546', `"${file}" is the more contrast side of a dark side, and brand "${brand}" has no dark side.`, file, `Give the brand a ${sideFile(brand, 'dark')}, or put what differs in ${sideFile(brand, 'more-contrast')}, which every reader of a brand with no dark side gets.`));
        continue;
      }
      const wrong = sideValues(definition, held, brand, side);
      out.push(...wrong);
      if (wrong.some(problem => problem.code !== 'IR541')) continue;
      const under = side === 'dark.more-contrast' ? 'dark' : undefined;
      const more = side !== 'dark';
      const without = rules(under);
      const after = more ? brandRules({ ...alone(withSide(definition, brand, side), brand), moreContrast: true }) : rules(side);
      // What the dark side adds is told by what it says. A more contrast side is measured at higher floors, where a fault of the
      // brand reads differently, so it is told by the place: one the brand has, on the light or under this side, is said once,
      // and measured again when it is put right.
      const said = (problem: Problem): string => `${problem.code} ${more ? problem.where : problem.message}`;
      const already = new Set([...without, ...(more ? rules(undefined) : [])].map(said));
      const added = after.filter(problem => !already.has(said(problem)) && ofASide(problem)).map(problem => onSide(problem, brand, side));
      if (!more) {
        out.push(...added, ...lightFills(definition, brand));
        continue;
      }
      out.push(...added.map(problem => followSide(problem, brand, side)));
      // A pair that fails its floor without the side is said there.
      const lower = lowered(alone(under === undefined ? definition : withSide(definition, brand, under), brand), alone(withSide(definition, brand, side), brand), brand);
      const failing = lower.filter(one => !already.has(`IR505 brands/${brand}.css: ${one.pair}`) && !already.has(`IR505 ${sideFile(brand, 'dark')}: ${one.pair}`));
      out.push(...saidLowered(definition, failing, brand, side));
    }
  }
  return out;
}
