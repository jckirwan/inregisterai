import { TICKS } from './tick-floors.ts';
import { faintAsked } from './fill-floors.ts';
import { followValue, followsTooFar, MOST_BRAND_VALUE, childLists, handledParts, isBind, isPage, measureContrast, parseScreenSteps, resolveToken, stepSetting, ownValue, settingsWith } from '@inregister/definition';
import { leastFor } from './contrast.ts';
import type { Bind, CompositionNode, Definition, Scale, Schema } from '@inregister/definition';
import { error, quoteList, warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, once, quietShape, usesByBlock, walkCard } from './walk.ts';
import type { Card, Scope, Use } from './walk.ts';

/**
 * Scales: the named steps a per-use look may take (0024).
 *
 * IR125 a typed-in value (a length, colour, percentage, var() or calc()) where a step is expected. It is raised where a page uses a block (structure.ts).
 * IR126 a card gives a look setting its own list instead of `scale:<name>`, or names a scale that does not exist
 * IR127 a card or page setting called `style`, `class`, `css` or `margin`
 * IR131 (warning) an old per-block step name. It is raised where a page uses a block (structure.ts).
 * IR501 (here) a brand does not set a step of a scale, such as a step a customer added
 * IR512 a step is under the least size the scale allows (a compact control under 24px), or a brand sets the tap size or a
 *       floored type size under the product's least (LEAST_SETTINGS: 24px tap size, 14px body, 12px small), or in a way the check cannot read
 * IR510 a ramp scale's steps are out of order in a brand
 * IR549 a size of words is written in px (0303)
 * IR526 (warning) words under 12px, which the site allows with `smallWords` in inregister.json (0082)
 * IR527 `smallWords` in inregister.json is written so it allows nothing: no reason, or no size under 12px
 * IR516 a step is not written in the unit its scale asks for (a line height in pixels, a letter spacing not in em)
 * IR128 two sticky bars on the same edge of one page
 * IR196 a bar fixed across a whole edge that does not stand directly on the page
 * IR188 a bar with nothing behind it holds something with no fill of its own
 * IR130 a block whose code drags, with no non-drag way to do the same declared on its card
 * IR129 clamp or truncate on a block whose full words must be read
 * IR132 a link that takes a tone but is not underlined
 * IR513 a data colour used as words where it is not readable
 * IR511 a step of a scale has no floor in floors.json that the scale asks for
 * IR142 a card still writes `passes`, which handles and locks replaced (0053)
 * IR530 (warning) a step a site added in its own brands/scales.json that no page, composition, block or brand setting uses (#152)
 */

/** Setting names that would let a typed-in look back in. */
export const FORBIDDEN_SETTINGS = ['style', 'class', 'css', 'margin'] as const;

/** A value that is a length, a colour, a percentage, `var()` or `calc()` and not the name of a step. */
export function isTypedInLook(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  return (
    /^-?\d*\.?\d+(px|rem|em|%|vh|vw|vmin|vmax|svh|dvh|ch|ex|pt|cm|mm|in|fr)$/i.test(text) ||
    /^#[0-9a-f]{3,8}$/i.test(text) ||
    /^(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|hwb|color|var|calc|min|max|clamp|url)\(/i.test(text) ||
    // A shadow written out: `0 2px 4px red`, `4px 4px 0 black` or `inset 0 1px 2px`.
    /^(inset\s|-?\d*\.?\d+(px|rem|em)\s+-?\d|0\s+-?\d*\.?\d+(px|rem|em))/i.test(text) ||
    /[:;{}]/.test(text)
  );
}

/** The scale a block setting always takes, by the setting's name, or undefined. */
export function scaleForSetting(definition: Definition, setting: string): string | undefined {
  return Object.entries(definition.scales).find(([, scale]) => (scale.owns ?? []).includes(setting))?.[0];
}

export function checkScales(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    for (const [name, wanted] of Object.entries(card.props?.properties ?? {})) checkSetting(definition, card.name, card.file, name, wanted, out);
  }
  for (const card of allCards(definition)) checkPasses(card, out);
  checkSteps(definition, out);
  out.push(...checkLooks(definition));
  out.push(...checkDataText(definition));
  out.push(...checkBars(definition), ...checkFixedBars(definition));
  out.push(...checkBareBars(definition));
  out.push(...checkUnusedSiteSteps(definition));
  return out;
}

/** Records every step `value` gives a setting of shape `wanted`, inside objects and lists too, as `scale` to step names. */
function stepsIn(wanted: Schema | undefined, value: unknown, used: Map<string, Set<string>>): void {
  if (wanted === undefined || value === undefined || value === null || isBind(value)) return;
  if (wanted.scale !== undefined && (typeof value === 'string' || typeof value === 'number')) {
    const seen = used.get(wanted.scale) ?? new Set<string>();
    // A step per screen, such as "small lg:lede", uses every step it names.
    for (const part of String(value).trim().split(/\s+/)) seen.add(part.replace(/^[a-z0-9]+:/, ''));
    used.set(wanted.scale, seen);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) stepsIn(wanted.items, item, used);
    return;
  }
  if (typeof value !== 'object') return;
  for (const [name, inner] of Object.entries(value as Record<string, unknown>)) stepsIn(ownValue(wanted.properties, name) ?? wanted.values, inner, used);
}

/**
 * IR530 (warning, #152): a step a site added in its own `brands/scales.json` that nothing uses. A person who changes its
 * setting sees nothing happen. A step is used when a page, composition or block gives it to a setting (a step per screen
 * counts each step it names), when a block's code names its class or setting, or when a brand
 * setting reads its setting. The product's own steps are never warned about.
 */
function checkUnusedSiteSteps(definition: Definition): Problem[] {
  const site = Object.entries(definition.siteSteps ?? {}).filter(([name, steps]) => steps.length > 0 && ownValue(definition.scales, name) !== undefined);
  if (site.length === 0) return [];
  const used = new Map<string, Set<string>>();
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => {
      const block = visit.node.use === undefined ? undefined : ownValue(definition.entries, visit.node.use);
      stepsIn(block?.props, visit.node.props, used);
      if (block !== undefined && block.kind !== 'coded' && typeof visit.node.reach === 'object' && visit.node.reach !== null) {
        const parts = handledParts(block.composition);
        for (const [handle, settings] of Object.entries(visit.node.reach)) {
          const part = parts.get(handle);
          if (part?.use !== undefined) stepsIn(ownValue(definition.entries, part.use)?.props, settings, used);
        }
      }
    });
  }
  const code = [...Object.values(definition.sources), ...Object.values(definition.behaviourSources ?? {})].flatMap(targets => Object.values(targets)).join('\n');
  const values = [...Object.values(definition.sharedTokens), ...Object.values(definition.brands).flatMap(tokens => Object.values(tokens))].join('\n');
  const out = problemList();
  for (const [name, steps] of site) {
    const scale = ownValue(definition.scales, name) as Scale;
    for (const step of steps) {
      if (used.get(name)?.has(String(step)) === true) continue;
      const setting = stepSetting(scale, step);
      const escaped = setting.replace(/[.*+?^$|()[\]{}\\]/g, '\\$&');
      const read = new RegExp(`var\\(\\s*${escaped}\\s*[,)]`);
      if (read.test(values) || read.test(code)) continue;
      if (Object.keys(scale.css ?? {}).some(key => code.includes(`ir-${key}-${String(step)}`))) continue;
      out.push(
        warning(
          'IR530',
          `The site's step "${String(step)}" of the scale "${name}" is used by no page, composition or block, so changing ${setting} changes nothing on the page.`,
          `brands/scales.json: scales.${name}.steps`,
          `Give the step to a block where it is wanted (a setting that takes the scale "${name}"), or take "${String(step)}" out of brands/scales.json and ${setting} out of every brand.`,
        ),
      );
    }
  }
  return out;
}

function checkSetting(definition: Definition, card: string, file: string, name: string, wanted: Schema, out: Problem[]): void {
  const at = `${file}: props.${name}`;
  if ((FORBIDDEN_SETTINGS as readonly string[]).includes(name)) {
    out.push(error('IR127', `"${card}" has a setting called "${name}". A setting like that lets a typed-in look into a page.`, at, `Remove "${name}". A look is a named step: use "gap" or "padding" for space, or a setting that takes a scale such as "scale:space".`));
    return;
  }
  if (wanted.scale !== undefined) {
    if (ownValue(definition.scales, wanted.scale) === undefined) {
      out.push(error('IR126', `"${card}" says its setting "${name}" takes the scale "${wanted.scale}", but there is no scale with that name.`, at, `Use one of ${quoteList(Object.keys(definition.scales))}, or add the scale to brands/scales.json.`));
    }
    return;
  }
  const scale = scaleForSetting(definition, name);
  if (scale !== undefined && (wanted.enum !== undefined || wanted.type !== undefined)) {
    out.push(error('IR126', `"${card}" gives its look setting "${name}" a list of its own. Look settings take their steps from a scale, so every block names the same steps.`, at, `Write "${name}" as "scale:${scale}".`));
  }
}

/**
 * IR142: `passes` is retired (0053, answer 6). A card that still writes it is refused with the roads that replace it: a
 * composition names its parts with `handle`, a use sets `<handle>.<setting>`, and the owner holds a setting fixed with a lock.
 */
function checkPasses(card: Card, out: Problem[]): void {
  if (!('passes' in card)) return;
  out.push(
    error(
      'IR142',
      `"${card.name}" has "passes", which no longer exists. A setting reaches a part through the part's handle, and the owner holds one fixed with a lock.`,
      `${card.file}: passes`,
      'Take "passes" off the card. Make the block a composition that names the part with a "handle", so a use sets "<handle>.<setting>" (such as "close.tap"); to stop uses setting it, lock it in locks.json.',
    ),
  );
}

/** Every brand sets what every step reads, and a ramp does not shrink. */
function checkSteps(definition: Definition, out: Problem[]): void {
  checkStepNames(definition, out);
  const allowed = smallWordsLeast(definition, out);
  for (const [id, tokens] of Object.entries(definition.brands)) {
    checkLeastSettings(id, tokens, definition, allowed, out);
    checkWords(id, tokens, definition, allowed, out);
    checkWordUnits(id, tokens, definition, out);
    for (const [name, scale] of Object.entries(definition.scales)) {
      const file = `brands/${id}.css`;
      const missing = scale.steps.flatMap(step => (scale.suffixes ?? ['']).map(suffix => stepSetting(scale, step) + suffix)).filter(setting => resolveToken(setting, tokens, definition.sharedTokens) === undefined);
      if (missing.length > 0) {
        out.push(error('IR501', `Brand "${id}" does not set ${quoteList(missing)}, which the steps of the scale "${name}" read.`, file, `Add ${quoteList(missing)} to ${file}. A step of a scale needs a value in every brand.`));
        continue;
      }
      // A step in the wrong unit cannot be put in order with the others, so the order is only checked once the units are right.
      const unitsRight = scale.unit === undefined || checkUnit(id, name, scale, scale.unit, tokens, definition, out);
      if (scale.ramp === true && unitsRight) checkRamp(id, name, scale, tokens, definition, out);
      if (scale.minPixels !== undefined) checkLeast(id, name, scale, scale.minPixels, tokens, definition, out);
    }
  }
}

/** What each `unit` lets a step's value be, and how the fix says it. */
const UNITS: Readonly<Record<NonNullable<Scale['unit']>, { test: RegExp; as: string }>> = {
  number: { test: /^\d*\.?\d+$/, as: 'a plain number such as 1.5' },
  em: { test: /^(-?\d*\.?\d+em|0)$/, as: 'a length in em such as 0.05em, or 0' },
};

/** IR516: a step written so it would not follow the size of the words, such as a line height in pixels. */
function checkUnit(id: string, name: string, scale: Scale, unit: NonNullable<Scale['unit']>, tokens: Readonly<Record<string, string>>, definition: Definition, out: Problem[]): boolean {
  let right = true;
  for (const step of scale.steps) {
    const setting = stepSetting(scale, step);
    const value = resolveToken(setting, tokens, definition.sharedTokens);
    if (value === undefined || UNITS[unit].test.test(value.trim())) continue;
    right = false;
    out.push(
      error(
        'IR516',
        `In brand "${id}", step ${step} of the scale "${name}" (${value}) is not written as ${UNITS[unit].as}, so it would not follow the size of the words it is used with.`,
        `brands/${id}.css: ${setting}`,
        `Write ${setting} as ${UNITS[unit].as}.`,
      ),
    );
  }
  return right;
}

/** A length in pixels, or undefined when it cannot be read as one (a calc, a percentage, a name). */
function pixels(value: string): number | undefined {
  const match = /^(-?\d*\.?\d+)(px|rem|em)?$/.exec(value.trim());
  if (match === null) return undefined;
  const size = Number(match[1]);
  return match[2] === 'rem' || match[2] === 'em' ? size * 16 : size;
}

/** The least size of words, in px (0030). Only `smallWords` in a site's inregister.json goes under it (0082). */
export const LEAST_WORDS = 12;

/**
 * The least share of the heading size a heading is drawn at: rank 4, in the web's heading block. So a heading size under
 * 12px divided by this draws words under 12px.
 */
const LEAST_RANK_SHARE = 0.7;

const SMALL_WORDS_ADVICE = 'Keep it for second lines and labels, never for words a person must read to finish a task, and check that the page still works zoomed to 200% and with wider text spacing.';

/** The size `smallWords` allows words down to, in px, or undefined when there is none or it is not written so it can be used (IR527). */
function smallWordsLeast(definition: Definition, out: Problem[]): number | undefined {
  const said: unknown = definition.manifest.smallWords;
  if (said === undefined) return undefined;
  const { least, reason } = (typeof said === 'object' && said !== null ? said : {}) as { least?: unknown; reason?: unknown };
  const size = typeof least === 'string' && /^\s*\d*\.?\d+(px|rem)\s*$/.test(least) ? pixels(least) : undefined;
  if (size !== undefined && size > 0 && size < LEAST_WORDS && typeof reason === 'string' && reason.trim() !== '') return size;
  out.push(error('IR527', `"smallWords" in inregister.json needs "least", a size under ${LEAST_WORDS}px in px or rem, and "reason", words that say why. As written it allows nothing.`, 'inregister.json: smallWords', 'Write it as { "least": "10px", "reason": "why these words are small" }, or take "smallWords" out.'));
  return undefined;
}

/**
 * Whether a setting of words only follows another floored setting, so its size is refused there and is not said twice: one
 * slip, one error, at the setting that was written.
 */
function saidAtSource(setting: string, tokens: Readonly<Record<string, string>>, definition: Definition): boolean {
  if ((ownValue(LEAST_SETTINGS, setting)?.pixels ?? 0) !== LEAST_WORDS) return false;
  const written = ownValue(tokens, setting) ?? ownValue(definition.sharedTokens, setting);
  const source = /^var\(\s*(--[\w-]+)\s*\)$/.exec(written?.trim() ?? '')?.[1];
  if (source === undefined) return false;
  return (ownValue(LEAST_SETTINGS, source)?.pixels ?? 0) >= LEAST_WORDS && (ownValue(LEAST_SETTINGS, source)?.pixels ?? 0) <= 14;
}

/**
 * The words the floors above do not reach: the steps of the size scale, and the lowest rank of a heading. A step placed
 * before small is held to 12px here (IR512), as the order of the steps no longer holds it (IR510). With `smallWords`, each
 * setting that sizes words under 12px is warned about once in each brand (IR526).
 */
function checkWords(id: string, tokens: Readonly<Record<string, string>>, definition: Definition, allowed: number | undefined, out: Problem[]): void {
  const scale = definition.scales['size'];
  const steps = scale?.steps ?? [];
  const small = steps.indexOf('small');
  const under = new Set(scale === undefined ? [] : steps.slice(0, Math.max(small, 0)).map(step => stepSetting(scale, step)));
  const floored = Object.entries(LEAST_SETTINGS).filter(([, least]) => least.pixels === LEAST_WORDS).map(([setting]) => setting);
  const settings = new Set([...(scale === undefined ? [] : steps.map(step => stepSetting(scale, step))), ...floored]);
  for (const setting of settings) {
    const value = resolveToken(setting, tokens, definition.sharedTokens);
    if (value === undefined) continue;
    const size = leastPixels(value) ?? rampPixels(value);
    const at = `brands/${id}.css: ${setting}`;
    if (setting === '--heading-size' && size !== undefined && size >= LEAST_WORDS) checkRank(id, value, size, at, out);
    const held = floored.includes(setting);
    if (under.has(setting) && !held) {
      const least = allowed ?? LEAST_WORDS;
      if (leastPixels(value) === undefined) {
        out.push(error('IR512', `In brand "${id}", ${setting} (${value}) cannot be read as a size, so the check cannot prove it is at least ${least}px, the smallest any text may be (record 0030).`, at, `Write ${setting} in rem, or as clamp() whose first value is in rem, at least ${inRem(least)}.`));
        continue;
      }
      if ((size as number) < least) {
        out.push(tooSmall(id, setting, value, least, allowed, at));
        continue;
      }
    }
    // Under what the site allows, a floored setting is already an error above.
    if (allowed === undefined || size === undefined || size >= LEAST_WORDS || (held && size < allowed)) continue;
    const shown = value.trim() === `${size}px` ? value.trim() : `${value.trim()} (${size}px)`;
    out.push(
      warning(
        'IR526',
        `In brand "${id}", ${setting} is ${shown}, under ${LEAST_WORDS}px. "smallWords" in inregister.json allows it, but words this small are hard to read for many people.`,
        at,
        SMALL_WORDS_ADVICE,
      ),
    );
  }
}

/** Every setting that is the size of words: the steps of the size scale, the words of a control size, the floored words, and what says so itself. */
export function wordSettings(definition: Pick<Definition, 'scales' | 'optionalSettings'>): ReadonlySet<string> {
  const size = definition.scales['size'];
  return new Set([
    ...(size === undefined ? [] : size.steps.map(step => stepSetting(size, step))),
    ...(definition.scales['controlsize']?.steps ?? []).map(step => `--controlsize-text-${String(step)}`),
    ...Object.entries(LEAST_SETTINGS).filter(([, least]) => least.pixels !== 24).map(([setting]) => setting),
    ...Object.entries(definition.optionalSettings).filter(([, setting]) => setting.words === true).map(([name]) => name),
  ]);
}

/** A length above nothing written in px. */
/* Each digit is read once: a pattern that can split a run of digits two ways takes long on a long one. */
const IN_PX = /(?<![\w.-])(\d+(?:\.\d+)?|\.\d+)px(?![\w-])/g;

/** A size in rem at 16px to the rem, which is exact for every size a brand writes. */
const inRem = (pixels: number): string => `${Number((pixels / 16).toFixed(6))}rem`;

/**
 * IR549: words sized in px do not grow when a person sets larger words in their browser (0303). A `var()` is followed to where it
 * ends; one that ends at another size of words is told there, once.
 */
function checkWordUnits(id: string, tokens: Readonly<Record<string, string>>, definition: Definition, out: Problem[]): void {
  const words = wordSettings(definition);
  // A size of words a value points at is told where it is written, so here it counts as nothing.
  const pointedAt = Object.fromEntries([...words].filter(name => (ownValue(tokens, name) ?? ownValue(definition.sharedTokens, name)) !== undefined).map(name => [name, '0']));
  for (const setting of words) {
    const written = (ownValue(tokens, setting) ?? ownValue(definition.sharedTokens, setting))?.trim();
    if (written === undefined) continue;
    const followed = followValue(written, { ...tokens, ...pointedAt }, { ...definition.sharedTokens, ...pointedAt });
    const file = ownValue(tokens, setting) === undefined ? 'shared' : id;
    if (followed === null) {
      // IR504 and IR514 already refuse one that goes too far with no fallback on the way.
      if (!followsTooFar(setting, tokens, definition.sharedTokens)) {
        out.push(error('IR549', `In brand "${id}", the value of ${setting} cannot be worked out: it goes through too many settings or comes to more than ${MOST_BRAND_VALUE} characters, so it cannot be checked for px (record 0303).`, `brands/${file}.css: ${setting}`, 'Point it at a setting nearer the plain value.'));
      }
      continue;
    }
    // One that leads nowhere is told by the rules about pointers; what it writes itself is still judged.
    const full = followed ?? (written.length > MOST_BRAND_VALUE ? '' : written);
    if (![...full.matchAll(IN_PX)].some(found => Number(found[1]) > 0)) continue;
    const fixed = full.replace(IN_PX, (all, pixels: string) => (Number(pixels) > 0 ? inRem(Number(pixels)) : all));
    out.push(error('IR549', `In brand "${id}", ${setting} is "${written}", a size of words in px, which does not grow when a person sets larger words in their browser (record 0303).`, `brands/${file}.css: ${setting}`, `Write ${fixed}.`));
  }
}

/**
 * IR526: a heading of rank 4 is drawn at a share of the heading size, which may come to under 12px. A warning and never an
 * error: a brand with small headings may never use that rank, and one that passed before is not refused now.
 */
function checkRank(id: string, value: string, size: number, at: string, out: Problem[]): void {
  const drawn = Math.round(size * LEAST_RANK_SHARE * 100) / 100;
  if (drawn >= LEAST_WORDS) return;
  const needed = Math.ceil((LEAST_WORDS / LEAST_RANK_SHARE) * 10) / 10;
  const said = `In brand "${id}", --heading-size (${value}) draws a heading of rank 4 at ${drawn}px, under ${LEAST_WORDS}px, which is hard to read for many people.`;
  out.push(warning('IR526', said, at, `Make --heading-size at least ${inRem(Math.ceil(needed))} (${Math.ceil(needed)}px), or use no heading of rank 4 in this brand.`));
}

/** IR512 for words under 12px, or under the size `smallWords` allows. */
function tooSmall(id: string, setting: string, value: string, least: number, allowed: number | undefined, at: string): Problem {
  const why = allowed === undefined ? 'the smallest any text may be (record 0030)' : 'the smallest size "smallWords" in inregister.json allows';
  const fix = allowed === undefined ? `Make ${setting} at least ${inRem(least)} (${least}px).` : `Make ${setting} at least ${inRem(least)} (${least}px), or lower "least" in "smallWords" if the smaller size is meant.`;
  return error('IR512', `In brand "${id}", ${setting} (${value}) is under ${least}px, ${why}.`, at, fix);
}

/**
 * The least size the product allows for a few brand settings, in every brand (IR512). These are product floors, kept in the
 * check and not in the definition, so no definition can lower them. A brand may set any value at or above each one.
 */
export const LEAST_SETTINGS: Readonly<Record<string, { readonly pixels: number; readonly why: string }>> = {
  '--tap-min': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--text-body': { pixels: 14, why: 'the smallest body text may be (record 0030)' },
  '--text-small': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  '--button-height': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--field-height': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--tip-size': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  '--row-height': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--disclosure-summary-height': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--disclosure-summary-height-open': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--text-tiny': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  '--segment-width': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--text-tag': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  '--button-size-compact': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  // Each of these is followed by, or follows, another setting unless a brand sets it, so each is held on its own.
  '--text-badge': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  '--button-size': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  '--menu-row-size': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  '--disclosure-size': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
  '--tab-height': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--bar-item-height': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--pages-size': { pixels: 24, why: 'the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029)' },
  '--controlsize-text-small': { pixels: 12, why: 'the smallest any text may be (record 0030)' },
};

/**
 * The least a size can come to, in pixels: a length, or `clamp()` (its first value), `max()` (its largest readable value) or
 * `min()` (its smallest, when every value can be read). Undefined when it cannot be read, such as a `calc()` or a percentage.
 */
export function leastPixels(value: string): number | undefined {
  const text = value.trim();
  const call = /^(clamp|max|min)\((.*)\)$/i.exec(text);
  if (call === null) return pixels(text);
  const args = splitArgs(call[2] ?? '').map(leastPixels);
  const kind = (call[1] ?? '').toLowerCase();
  if (kind === 'clamp') return args.length === 3 ? args[0] : undefined;
  const read = args.filter((size): size is number => size !== undefined);
  if (kind === 'max') return read.length === 0 ? undefined : Math.max(...read);
  return read.length === args.length && read.length > 0 ? Math.min(...read) : undefined;
}

/** The arguments of a function call, split at the commas that are not inside brackets. */
function splitArgs(inside: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < inside.length; at += 1) {
    const char = inside[at];
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    else if (char === ',' && depth === 0) {
      args.push(inside.slice(start, at));
      start = at + 1;
    }
  }
  args.push(inside.slice(start));
  return args;
}

/** Floored settings that may be `initial`: each stands in for another floored setting until a brand writes it. */
const UNSET: ReadonlySet<string> = new Set(['--disclosure-summary-height-open', '--segment-width']);

/** IR512: a brand setting under the least size the product allows, or written so the check cannot prove it is not. */
function checkLeastSettings(id: string, tokens: Readonly<Record<string, string>>, definition: Definition, allowed: number | undefined, out: Problem[]): void {
  // The words of a controlsize step a site adds are held like the product's own (record 0206).
  const added = (definition.scales['controlsize']?.steps ?? []).map(step => `--controlsize-text-${String(step)}`);
  const held: Record<string, { pixels: number; why: string }> = { ...Object.fromEntries(added.map(name => [name, { pixels: LEAST_WORDS, why: 'the smallest any text may be (record 0030)' }])), ...LEAST_SETTINGS };
  for (const [setting, floor] of Object.entries(held)) {
    // Words are the one floor a site may lower, on purpose (0082).
    const lowered = floor.pixels === LEAST_WORDS && allowed !== undefined;
    const least = lowered ? { pixels: allowed, why: 'the smallest size "smallWords" in inregister.json allows' } : floor;
    const value = resolveToken(setting, tokens, definition.sharedTokens);
    // A setting that is left unset says nothing of its own: what stands for it is held by itself.
    if (value === undefined || (UNSET.has(setting) && value.trim() === 'initial')) continue;
    // A size of words may be written as one that multiplies another, as a step is.
    const size = leastPixels(value) ?? (floor.pixels === LEAST_WORDS && setting !== '--text-small' ? rampPixels(value) : undefined);
    const at = `brands/${id}.css: ${setting}`;
    if (size !== undefined && size < least.pixels && saidAtSource(setting, tokens, definition)) continue;
    if (size === undefined) {
      out.push(error('IR512', `In brand "${id}", ${setting} (${value}) cannot be read as a size, so the check cannot prove it is at least ${least.pixels}px, ${least.why}.`, at, `Write ${setting} in px or rem, or as clamp() whose first value is in px or rem, at least ${least.pixels}px.`));
    } else if (size < least.pixels) {
      out.push(error('IR512', `In brand "${id}", ${setting} (${value}) is under ${least.pixels}px, ${least.why}.`, at, `Make ${setting} at least ${least.pixels}px.`));
    }
  }
}

/**
 * IR512: a step smaller than the least the scale allows, such as a compact control or a compact tap step under 24px, or one
 * written so the check cannot read it (a calc()), so it cannot prove the step is not, as for the tap size itself (0029).
 */
function checkLeast(id: string, name: string, scale: Scale, least: number, tokens: Readonly<Record<string, string>>, definition: Definition, out: Problem[]): void {
  for (const step of scale.steps) {
    const setting = stepSetting(scale, step);
    const value = resolveToken(setting, tokens, definition.sharedTokens);
    if (value === undefined) continue;
    const size = leastPixels(value);
    const at = `brands/${id}.css: ${setting}`;
    if (size === undefined) {
      out.push(error('IR512', `In brand "${id}", step ${step} of the scale "${name}" (${value}) cannot be read as a size, so the check cannot prove it is at least ${least}px, the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029).`, at, `Write ${setting} in rem, or as clamp() whose first value is in rem, at least ${inRem(least)}.`));
    } else if (size < least) {
      out.push(error('IR512', `In brand "${id}", step ${step} of the scale "${name}" (${value}) is under ${least}px, the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029).`, at, `Make ${setting} at least ${least}px.`));
    }
  }
}

/**
 * The size of a step for putting steps in order: a length, a `calc()` that multiplies one length by a number, as a brand
 * writes a step that follows another (`calc(15px * 1.35)` once its `var()` is followed), half way between two of these
 * (`calc((8px + 14px) / 2)`, the default of an in-between space step), or the `min()` or `max()` of them (the default of
 * a short width). Undefined for anything else.
 */
export function rampPixels(value: string): number | undefined {
  const plain = pixels(value);
  if (plain !== undefined) return plain;
  const call = /^(min|max)\((.*)\)$/i.exec(value.trim());
  if (call !== null) {
    const sizes = splitArgs(call[2] ?? '').map(rampPixels);
    if (sizes.some(size => size === undefined)) return undefined;
    return (call[1]?.toLowerCase() === 'min' ? Math.min : Math.max)(...(sizes as number[]));
  }
  const middle = /^calc\(\s*\((.*)\)\s*\/\s*2\s*\)$/i.exec(value.trim());
  if (middle !== null) {
    const [low, high, more] = (middle[1] ?? '').split(/\s\+\s/);
    const [one, other] = [low, high].map(part => (part === undefined ? undefined : rampPixels(part)));
    // Neighbours in the wrong order are the mistake, and are reported themselves, so what is half way between them is not.
    return more !== undefined || one === undefined || other === undefined || one > other ? undefined : (one + other) / 2;
  }
  const product = /^calc\(\s*([^()*\s]+)\s*\*\s*([^()*\s]+)\s*\)$/i.exec(value.trim());
  if (product === null) return undefined;
  const [left, right] = [product[1] ?? '', product[2] ?? ''];
  const number = /^\d*\.?\d+$/;
  if (number.test(right)) return scaled(pixels(left), Number(right));
  if (number.test(left)) return scaled(pixels(right), Number(left));
  return undefined;
}

const scaled = (size: number | undefined, by: number): number | undefined => (size === undefined ? undefined : size * by);

function checkRamp(id: string, name: string, scale: Scale, tokens: Readonly<Record<string, string>>, definition: Definition, out: Problem[]): void {
  let before: { step: string | number; size: number } | undefined;
  for (const step of scale.steps) {
    const value = resolveToken(stepSetting(scale, step), tokens, definition.sharedTokens);
    const size = value === undefined ? undefined : rampPixels(value);
    // A step the check cannot read is skipped, and the next one is held to the last step it could, so a step placed in the
    // middle of a scale is still held to a readable step on each side of it.
    if (size === undefined) continue;
    if (before !== undefined && size < before.size) {
      out.push(
        error(
          'IR510',
          `In brand "${id}", step ${step} of the scale "${name}" (${value}) is smaller than step ${before.step} before it.`,
          `brands/${id}.css: ${stepSetting(scale, step)}`,
          `Make ${stepSetting(scale, step)} at least as large as ${stepSetting(scale, before.step)}, so each step is the same size or larger than the one before.`,
        ),
      );
    }
    before = { step, size };
  }
}

/** Raised by structure.ts: a setting a block no longer has, because a step of a scale replaced it. */
export function movedSettingProblem(definition: Definition, block: string, name: string, value: unknown, at: string, card: string): Problem | undefined {
  const rename = definition.renames.find(entry => entry.block === block && entry.setting === name && entry.to !== undefined);
  if (rename === undefined || typeof value === 'object') return undefined;
  const now = ownValue(rename.old, String(value));
  const fix = now === null || now === undefined ? `Remove "${name}". Run "bun run format definition" to rewrite every old use.` : `Write ${rename.to}: ${String(now)} instead. Run "bun run format definition" to rewrite every old use.`;
  return warning('IR131', `"${card}" gives "${block}" the old setting "${name}" (${String(value)}). It is now the setting "${rename.to}", a step of a scale.`, at, `${fix} The old setting stops working in the next release.`);
}

/** Blocks whose full words must be read, so they may not be clamped or truncated (IR129). */
export const MUST_BE_READ = ['heading', 'field-label', 'field-hint', 'field-error', 'alert', 'dialog', 'drawer'] as const;

/** Blocks that are links, found by a route setting called `to`. */
function isLink(card: { props?: Schema }): boolean {
  return card.props?.properties?.['to']?.format === 'route';
}

/** The browser events a drag is made of. A block whose web code listens for one is a block a person can drag. */
const DRAG_EVENTS = /\b(pointermove|dragstart|draggable|setPointerCapture)\b/;

/** IR130: dragging must never be the only way (WCAG 2.5.7). */
function dragProblem(definition: Definition, card: Card): Problem | undefined {
  const source = ownValue(definition.sources, card.name)?.['web'] ?? '';
  const drags = card.kind === 'coded' && DRAG_EVENTS.test(source);
  const declared = 'drag' in card ? (card as { drag?: { does: string; instead: string } }).drag : undefined;
  if (drags && declared === undefined) {
    return error('IR130', `The web code for "${card.name}" can be dragged, but its card does not say so, so nothing proves a person who cannot drag can do the same.`, `${card.file}: drag`, `Add "drag": { "does": "what dragging does", "instead": "the block or setting that does it without dragging" } to the card.`);
  }
  if (declared === undefined) return undefined;
  // A composition is made from the blocks it places (0053), such as the move buttons of a composed sortable list.
  const placed = (nodes: readonly CompositionNode[]): string[] => nodes.flatMap(node => [...(node.use === undefined ? [] : [node.use]), ...childLists(node).flatMap(([, children]) => placed(children))]);
  const ways = [...(card.kind === 'coded' ? (card.madeFrom ?? []) : placed(card.composition ?? [])), ...Object.keys(card.props?.properties ?? {}), ...Object.keys(card.events ?? {})];
  if (declared.instead === '' || declared.instead === undefined || !ways.includes(declared.instead)) {
    return error('IR130', `"${card.name}" can be dragged to ${declared.does ?? 'something'}, but "${String(declared.instead)}" is not a block it is made from, a setting or an event it has.`, `${card.file}: drag.instead`, `Name the block in "madeFrom", or the setting or event, that does the same without dragging, such as a close button or move up and move down buttons.`);
  }
  return undefined;
}

/** IR129, IR130, IR132 and IR511. */
export function checkLooks(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    const dragged = isPage(card) ? undefined : dragProblem(definition, card);
    if (dragged !== undefined) out.push(dragged);
    const props = card.props?.properties ?? {};
    if ((MUST_BE_READ as readonly string[]).includes(card.name)) {
      for (const name of ['clamp', 'truncate']) {
        if (Object.hasOwn(props, name)) out.push(error('IR129', `"${card.name}" has a setting "${name}", which cuts its words short. Its full words must be read.`, `${card.file}: props.${name}`, `Remove "${name}" from "${card.name}". Clamp and truncate belong on text, quotes and dates, where the full words can be reached another way.`));
      }
    }
    if ('tone' in props && isLink(card)) {
      const source = ownValue(definition.sources, card.name)?.['web'];
      if (source !== undefined && source !== '' && !/(^|[\s'"`])underline([\s'"`]|$)/.test(source)) {
        out.push(error('IR132', `"${card.name}" takes a tone but its web code never underlines it. Colour alone must not mark a link.`, `${card.file}: props.tone`, `Draw the link with an underline (the "underline" class), or remove "tone" from "${card.name}".`));
      }
    }
  }
  for (const [name, scale] of Object.entries(definition.scales)) {
    for (const need of scale.floors ?? []) {
      const asked = scale.steps
        .filter(step => need.steps === undefined || need.steps.includes(String(step)))
        .map(step => {
          const setting = stepSetting(scale, step);
          return { text: (need.text ?? '{setting}').replaceAll('{setting}', () => setting), on: need.on.replaceAll('{setting}', () => setting) };
        });
      const lacking = asked.filter(pair => !definition.floors.some(floor => floor.text === pair.text && floor.on === pair.on && floor.min >= need.min));
      if (lacking.length > 0) {
        const names = lacking.map(pair => `${pair.text} on ${pair.on}`);
        out.push(error('IR511', `The scale "${name}" needs a readability floor of ${need.min} for ${quoteList(names)}, but brands/floors.json has none.`, 'brands/floors.json', `Add a floor for each: { "text": "${lacking[0]?.text}", "on": "${lacking[0]?.on}", "min": ${need.min}, "kind": "text", "why": "..." }.`));
      }
    }
  }
  return out;
}

/** The surfaces words are drawn on: the page, a field, a raised surface and an overlay. A data colour as words must be readable on each. */
const TEXT_SURFACES = ['--color-surface', '--field-surface', '--color-raised', '--color-overlay'] as const;

/** The data colours: the steps of the tone scale that are not text by default. */
const isData = (step: string): boolean => /^data-\d+$/.test(step);

/** The data colours a bound tone can give: what `tone-for` picks, what `match` and `or` were handed, or what its shape lists. */
function boundSteps(scope: Scope, bind: Bind, data: readonly string[]): readonly string[] {
  if (bind.via === 'tone-for') return data;
  const handed = (value: unknown): readonly string[] => (isBind(value) ? boundSteps(scope, value, data) : data.filter(step => step === value));
  if (bind.via === 'match') return [...new Set([...handed(bind.args?.['then']), ...handed(bind.args?.['else'])])];
  if (bind.via === 'or') return [...new Set([...boundSteps(scope, { $bind: bind.$bind }, data), ...handed(bind.args?.['else'])])];
  const shape = quietShape(scope, bind);
  // A card's own setting that takes the tone scale is held where the card is used, with what the use writes.
  if (shape?.enum === undefined || (bind.via === undefined && shape.scale === 'tone' && /^props\.[^.]+$/.test(bind.$bind))) return [];
  return data.filter(step => shape.enum?.includes(step));
}

/** The blocks whose `tone` colours a line that shows something, which is a shape and not words. */
const LINES: readonly string[] = ['busy', 'meter', 'progress'];

/**
 * IR513: a data colour used as words, or as a toggle button's symbol, where it is not readable. A data colour is always allowed as a fill with its own text colour.
 * As the colour of words it must reach 4.5 on the page, on a field, and on a raised and an overlay surface in every brand. A tone bound to data through `tone-for`
 * can be any data step, so all of them must pass.
 */
export function checkDataText(definition: Definition): Problem[] {
  const out = problemList();
  const tone = definition.scales['tone'];
  if (tone === undefined) return out;
  const dataSteps = tone.steps.map(String).filter(isData);
  const fails = (step: string, least: number): string[] => {
    const setting = stepSetting(tone, step);
    const failing: string[] = [];
    for (const [id, tokens] of Object.entries(definition.brands)) {
      for (const surface of surfaces) {
        const text = resolveToken(setting, tokens, definition.sharedTokens);
        const under = resolveToken(surface, tokens, definition.sharedTokens);
        if (text === undefined || under === undefined) continue;
        const page = surface === '--color-surface' ? undefined : resolveToken('--color-surface', tokens, definition.sharedTokens);
        const measured = measureContrast(text, under, page);
        if (measured.kind === 'ratio' && measured.ratio < least && !failing.includes(id)) failing.push(id);
      }
    }
    return failing;
  };
  // A data colour written inside the faint wash is read on it too.
  const surfaces = faintAsked(definition) ? [...TEXT_SURFACES, '--wash-faint'] : TEXT_SURFACES;
  const toneSettings = settingsWith(setting => setting.scale === 'tone');
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => {
      const used = visit.node.use === undefined ? undefined : ownValue(definition.entries, visit.node.use);
      // The use's own settings, and those it sets on the handled parts of a composition (0053), which meet the same floor.
      const sets: { block: typeof used; props: Readonly<Record<string, unknown>>; at: string }[] = [{ block: used, props: visit.node.props ?? {}, at: `${visit.where}.props` }];
      if (used !== undefined && used.kind !== 'coded' && typeof visit.node.reach === 'object' && visit.node.reach !== null) {
        const parts = handledParts(used.composition);
        for (const [handle, settings] of Object.entries(visit.node.reach)) {
          const part = parts.get(handle);
          if (part?.use !== undefined && typeof settings === 'object' && settings !== null) sets.push({ block: ownValue(definition.entries, part.use), props: settings, at: `${visit.where}.reach.${handle}` });
        }
      }
      for (const { block, props, at: base } of sets)
      // Every setting that takes the tone scale colours words or a line: `tone`, and the tones of one part, such as `numbertone`.
      for (const name of toneSettings(block)) {
        const value = ownValue(props, name);
        if (value === undefined) continue;
        const at = `${base}.${name}`;
        // A toggle button's own tones colour its symbol, which is a shape: 3 to 1, not the 4.5 of words (0083).
        // So is the box or the track of a tick or a switch. Every `icontone` colours a symbol, and the tone of a divider, a bar, a ring or a spinner a line.
        const shape = name === 'icontone' || (block?.name === 'toggle-button' && name === 'pressedtone') || (name === 'tone' && ([...TICKS, ...LINES].includes(block?.name ?? '') || block?.name === 'divider'));
        const least = leastFor(definition, shape ? 3 : 4.5);
        if (isBind(value)) {
          const bad = boundSteps(visit.scope, value, dataSteps).filter(step => fails(step, least).length > 0);
          if (bad.length > 0) {
            const chosen = value.via === 'tone-for' ? 'a tone chosen by "tone-for", which' : `the tone at "${value.$bind}", which`;
            out.push(error('IR513', `"${card.name}" colours words with ${chosen} can give ${quoteList(bad)}, and ${bad.length === 1 ? 'that colour is' : 'those colours are'} not ${shape ? 'seen as a shape' : 'readable as words'} in every brand.`, at, 'Use data colours on a fill (a badge, an avatar, a dot) where every one is allowed, offer only tones such as "text", "muted" or "action" here, or make each data colour reach 4.5 on the page, on a field, and on a raised and an overlay surface in every brand.'));
          }
          continue;
        }
        if (typeof value !== 'string' || !isData(value)) continue;
        const failing = fails(value, least);
        if (failing.length > 0) {
          out.push(error('IR513', `"${card.name}" colours words with the data colour "${value}" in "${name}", which is not ${shape ? 'seen as a shape' : 'readable as words'} (${least}) in ${failing.length === 1 ? 'brand' : 'brands'} ${quoteList(failing)}.`, at, `Use the data colour as a fill with "fill: ${value}" (it brings its own text colour), or use a tone such as "text", "muted" or "action" for words.`));
        }
      }
    });
  }
  return out;
}

/** IR128: two `bar` blocks held to the same edge in one page or composition. The second would cover the first. */
function checkBars(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    const seen = new Map<string, string>();
    walkCard(definition, card, visit => {
      if (visit.node.use !== 'bar') return;
      const given = visit.node.props?.['stick'];
      if (given !== undefined && typeof given !== 'string') return;
      const edge = given ?? 'top';
      // Two hugging bars at the two ends of one edge stand apart (0199). Anything else on that edge would be sat over.
      const at = visit.node.props?.['hug'] === true && typeof (visit.node.props['at'] ?? 'end') === 'string' ? String(visit.node.props['at'] ?? 'end') : 'all';
      const places = at === 'all' || at === 'center' ? ['start', 'end', 'center'] : [at];
      if (places.every(place => !seen.has(`${edge} ${place}`))) {
        for (const place of places) seen.set(`${edge} ${place}`, visit.where);
        return;
      }
      out.push(error('IR128', `"${card.name}" has two bars held to the ${edge} edge. The second would sit over the first.`, `${visit.where}`, `Keep one bar on each edge. Put both rows inside one bar, or hold this one to the ${edge === 'top' ? 'bottom' : 'top'} with "stick".`));
    });
  }
  return out;
}

/**
 * IR196: a bar fixed across a whole edge takes its room where it is written (0199), so it must be a child of the page itself. A
 * composition draws no element of its own, so what is at the top of one placed there is on the page too. Inside a slot it
 * would go when that box ends.
 */
function checkFixedBars(definition: Definition): Problem[] {
  const out = problemList();
  for (const page of allCards(definition).filter(isPage)) {
    const look = (nodes: readonly CompositionNode[], where: string, direct: boolean, inside: readonly string[]): void => {
      nodes.forEach((node, index) => {
        const at = `${where}[${index}]`;
        const props = node.props;
        // A part drawn in its own shadow root has a box round it, so what is in one is not on the page itself.
        const here = direct && node.part === undefined;
        if (node.use === 'bar' && !here && (props?.['fixed'] ?? false) !== false && props?.['hug'] !== true) {
          out.push(error('IR196', `"${page.name}" has a bar fixed across the whole edge inside another block. It would scroll away where that block ends.`, at, 'Move the "bar" to the page\'s own list, first for the top and last for the bottom. A composition that has the bar at its top may be placed there. For a small box at a corner, give it "hug".'));
        }
        const card = ownValue(definition.entries, node.use ?? '');
        // A composition that holds itself is another rule's to say.
        if (card !== undefined && !isPage(card) && card.kind === 'composition' && !inside.includes(card.name)) look(card.composition ?? [], `${at} > ${card.name}.composition`, here, [...inside, card.name]);
        for (const [slot, children] of childLists(node)) look(children, `${at}.${slot}`, here && slot === 'otherwise', inside);
      });
    };
    look(page.composition ?? [], `pages/${page.name}.json: composition`, true, []);
  }
  return out;
}

/** IR188: a `bare` bar (0122) draws nothing behind what it holds, so all of it must draw a fill of its own, readable over any page. */
function checkBareBars(definition: Definition): Problem[] {
  const out = problemList();
  const read: Read = { definition, known: new Map() };
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => {
      const { props, slots } = visit.node;
      if (visit.node.use !== 'bar' || props?.['bare'] === undefined || props['bare'] === false) return;
      for (const held of slots?.['body'] ?? []) {
        const bad = unfilled(read, card, held, [card.name]);
        if (bad === undefined) continue;
        out.push(error('IR188', `"${card.name}" has a bar with nothing behind it that holds ${bad.use === undefined ? 'something else' : `"${bad.use}"`} with no fill of its own. What scrolls under it would show through its words.`, visit.where, 'Give a button there "emphasis": "primary" and no "wash", put the words on a "card", or take "bare" off the bar.'));
      }
    });
  }
  return out;
}

/**
 * The first thing `node` draws that has no fill of its own, or nothing. A filled button and a card bring their own. A row or a
 * stack draws none and no words, so what they hold is asked. A composition is asked for what it draws, with what the use set on
 * its parts, and an outlet for what each use of its card puts there. Each of those two is read once (`once`).
 */
function unfilled(read: Read, card: Card, node: CompositionNode, inside: readonly string[], reach?: CompositionNode['reach']): CompositionNode | undefined {
  const { definition } = read;
  const props = { ...node.props, ...(node.handle === undefined ? {} : reach?.[node.handle]) } as Readonly<Record<string, unknown>>;
  const first = (all: readonly CompositionNode[], of: Card, seen: readonly string[], set?: CompositionNode['reach']): CompositionNode | undefined => {
    for (const one of all) {
      const bad = unfilled(read, of, one, seen, set);
      if (bad !== undefined) return bad;
    }
    return undefined;
  };
  if (node.outlet !== undefined) {
    const name = node.outlet;
    return once(read.known, node, () => {
      for (const use of (read.uses ??= usesByBlock(definition)).get(card.name) ?? []) {
        const bad = inside.includes(use.card.name) ? undefined : first(ownValue(use.node.slots, name) ?? [], use.card, [...inside, use.card.name]);
        if (bad !== undefined) return bad;
      }
      return undefined;
    });
  }
  // The fill must be written, since a button that shows only its icon has none unless it is asked for.
  if (node.use === 'button') return props['emphasis'] === 'primary' && props['wash'] === undefined ? undefined : node;
  if (node.use === 'card') return [undefined, 'normal', 'overlay'].includes(props['emphasis'] as string | undefined) && props['wash'] === undefined ? undefined : node;
  if ((node.use === 'row' || node.use === 'stack') && props['look'] === undefined) return first(node.slots?.['body'] ?? node.slots?.['children'] ?? [], card, inside, reach);
  const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
  if (used === undefined || used.kind !== 'composition' || inside.includes(used.name)) return node;
  // With nothing reached into it, a composition draws the same wherever it is placed.
  return once(read.known, node.reach === undefined ? used : node, () => first(used.composition ?? [], used, [...inside, used.name], node.reach));
}

/** What the walk for IR188 keeps between bars. */
interface Read {
  readonly definition: Definition;
  readonly known: Map<object, CompositionNode | undefined>;
  uses?: ReadonlyMap<string, readonly Use[]>;
}

/** Raised by structure.ts: what a page gives a setting that takes a step. */
export function stepProblem(definition: Definition, block: string, name: string, value: unknown, wanted: Schema, at: string, card: string): Problem | undefined {
  const rename = definition.renames.find(entry => entry.block === block && entry.setting === name);
  // A setting whose old name now means something else (a button's `size` was its density and is now its type size):
  // an old value that is not a step of the new meaning is still the old setting.
  if (rename?.to !== undefined && (typeof value === 'string' || typeof value === 'number') && Object.hasOwn(rename.old, String(value)) && !(wanted.enum ?? []).map(String).includes(String(value))) {
    return movedSettingProblem(definition, block, name, value, at, card);
  }
  if (rename !== undefined && rename.to === undefined && (typeof value === 'string' || typeof value === 'number') && Object.hasOwn(rename.old, String(value))) {
    const now = ownValue(rename.old, String(value));
    return warning(
      'IR131',
      `"${card}" gives "${block}" the old step name "${String(value)}" for "${name}". It is now step ${String(now)}.`,
      at,
      `Write ${String(now)}. Run "bun run format definition" to rewrite every old name. The old names stop working in the next release.`,
    );
  }
  // A step per screen, such as "5 lg:6", is steps only. Whether each part is a step is IR105 (0040).
  // Parts that are each a plain name, only not steps the scale has, are IR105 too. A typed-in length or colour in any part is IR125.
  if (wanted.scale !== undefined && wanted.responsive === true && typeof value === 'string') {
    if ('value' in parseScreenSteps(value, wanted.enum ?? [])) return undefined;
    const parts = value.trim().split(/\s+/).map(part => part.replace(/^[a-z0-9]+:/, ''));
    if (parts.length > 1 && !parts.some(isTypedInLook)) return undefined;
  }
  if (wanted.scale !== undefined && isTypedInLook(value)) {
    const steps = (wanted.enum ?? []).map(String);
    return error(
      'IR125',
      `"${card}" gives "${block}" the typed-in value "${String(value)}" for "${name}". A look is a named step, never a value.`,
      at,
      `Use one of the steps of the scale "${wanted.scale}": ${steps.join(', ')}.${wanted.responsive === true ? ` To change it at a screen size, write steps, such as ${screenExample(steps)}.` : ''}`,
    );
  }
  return undefined;
}

/** An example of a step per screen in a scale's own steps: "5 lg:6" for space, "body lg:lede" for size. */
function screenExample(steps: readonly string[]): string {
  if (steps.includes('5') && steps.includes('6')) return '"5 lg:6"';
  // Small words need a reason (0302), so an example never starts with them.
  if (steps.includes('body') && steps.includes('lede')) return '"body lg:lede"';
  return `"${steps[0] ?? '5'} lg:${steps[1] ?? steps[0] ?? '6'}"`;
}

/** IR515: a step name goes into a setting name and a class name, so it is letters, digits and hyphens only. */
function checkStepNames(definition: Definition, out: Problem[]): void {
  for (const [name, scale] of Object.entries(definition.scales)) {
    for (const step of scale.steps) {
      if (!/^[a-z0-9][a-z0-9-]*$/.test(String(step))) {
        out.push(error('IR515', `The scale "${name}" has a step called "${String(step)}". A step name is lowercase letters, digits and hyphens.`, 'brands/scales.json', 'Rename the step with lowercase letters, digits and hyphens only, such as "9" or "wide".'));
      }
    }
    for (const [step, setting] of Object.entries(scale.settings ?? {})) {
      if (!/^--[A-Za-z0-9_-]+$/.test(setting)) out.push(error('IR515', `The scale "${name}" says step "${step}" reads "${setting}", which is not a setting name.`, 'brands/scales.json', 'Write a setting name such as "--display-size".'));
    }
  }
}
