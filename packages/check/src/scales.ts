import { resolveToken, stepSetting } from '@inregister/definition';
import type { Definition, Scale, Schema } from '@inregister/definition';
import { error, quoteList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';

/**
 * Scales: the named steps a per-use look may take (0024).
 *
 * IR125 a typed-in value (a length, colour, percentage, var() or calc()) where a step is expected. It is raised where a page uses a block (structure.ts).
 * IR126 a card gives a look setting its own list instead of `scale:<name>`, or names a scale that does not exist
 * IR127 a card or page setting called `style`, `class`, `css` or `margin`
 * IR131 (warning) an old per-block step name. It is raised where a page uses a block (structure.ts).
 * IR501 (here) a brand does not set a step of a scale, such as a step a customer added
 * IR510 a ramp scale's steps are out of order in a brand
 * IR129 clamp or truncate on a block whose full words must be read
 * IR132 a link that takes a tone but is not underlined
 * IR511 a step of a scale has no floor in floors.json that the scale asks for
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
    /[:;{}]/.test(text)
  );
}

/** The scale a block setting always takes, by the setting's name, or undefined. */
export function scaleForSetting(definition: Definition, setting: string): string | undefined {
  return Object.entries(definition.scales).find(([, scale]) => (scale.owns ?? []).includes(setting))?.[0];
}

export function checkScales(definition: Definition): Problem[] {
  const out: Problem[] = [];
  for (const card of allCards(definition)) {
    for (const [name, wanted] of Object.entries(card.props?.properties ?? {})) checkSetting(definition, card.name, card.file, name, wanted, out);
  }
  checkSteps(definition, out);
  out.push(...checkLooks(definition));
  return out;
}

function checkSetting(definition: Definition, card: string, file: string, name: string, wanted: Schema, out: Problem[]): void {
  const at = `${file}: props.${name}`;
  if ((FORBIDDEN_SETTINGS as readonly string[]).includes(name)) {
    out.push(error('IR127', `"${card}" has a setting called "${name}". A setting like that lets a typed-in look into a page.`, at, `Remove "${name}". A look is a named step: use "gap" or "padding" for space, or a setting that takes a scale such as "scale:space".`));
    return;
  }
  if (wanted.scale !== undefined) {
    if (definition.scales[wanted.scale] === undefined) {
      out.push(error('IR126', `"${card}" says its setting "${name}" takes the scale "${wanted.scale}", but there is no scale with that name.`, at, `Use one of ${quoteList(Object.keys(definition.scales))}, or add the scale to brands/scales.json.`));
    }
    return;
  }
  const scale = scaleForSetting(definition, name);
  if (scale !== undefined && (wanted.enum !== undefined || wanted.type !== undefined)) {
    out.push(error('IR126', `"${card}" gives its look setting "${name}" a list of its own. Look settings take their steps from a scale, so every block names the same steps.`, at, `Write "${name}" as "scale:${scale}".`));
  }
}

/** Every brand sets what every step reads, and a ramp does not shrink. */
function checkSteps(definition: Definition, out: Problem[]): void {
  for (const [id, tokens] of Object.entries(definition.brands)) {
    for (const [name, scale] of Object.entries(definition.scales)) {
      const file = `brands/${id}.css`;
      const missing = scale.steps.map(step => stepSetting(scale, step)).filter(setting => resolveToken(setting, tokens, definition.sharedTokens) === undefined);
      if (missing.length > 0) {
        out.push(error('IR501', `Brand "${id}" does not set ${quoteList(missing)}, which the steps of the scale "${name}" read.`, file, `Add ${quoteList(missing)} to ${file}. A step of a scale needs a value in every brand.`));
        continue;
      }
      if (scale.ramp === true) checkRamp(id, name, scale, tokens, definition, out);
    }
  }
}

/** A length in pixels, or undefined when it cannot be read as one (a calc, a percentage, a name). */
function pixels(value: string): number | undefined {
  const match = /^(-?\d*\.?\d+)(px|rem|em)?$/.exec(value.trim());
  if (match === null) return undefined;
  const size = Number(match[1]);
  return match[2] === 'rem' || match[2] === 'em' ? size * 16 : size;
}

function checkRamp(id: string, name: string, scale: Scale, tokens: Readonly<Record<string, string>>, definition: Definition, out: Problem[]): void {
  let before: { step: string | number; size: number } | undefined;
  for (const step of scale.steps) {
    const value = resolveToken(stepSetting(scale, step), tokens, definition.sharedTokens);
    const size = value === undefined ? undefined : pixels(value);
    if (size === undefined) {
      before = undefined;
      continue;
    }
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
  const now = rename.old[String(value)];
  const fix = now === null || now === undefined ? `Remove "${name}". Run "bun run format definition" to rewrite every old use.` : `Write ${rename.to}: ${String(now)} instead. Run "bun run format definition" to rewrite every old use.`;
  return warning('IR131', `"${card}" gives "${block}" the old setting "${name}" (${String(value)}). It is now the setting "${rename.to}", a step of a scale.`, at, `${fix} The old setting stops working in the next release.`);
}

/** Blocks whose full words must be read, so they may not be clamped or truncated (IR129). */
export const MUST_BE_READ = ['heading', 'field-label', 'field-hint', 'field-error', 'alert', 'dialog', 'drawer'] as const;

/** Blocks that are links, found by a route setting called `to`. */
function isLink(card: { props?: Schema }): boolean {
  return card.props?.properties?.['to']?.format === 'route';
}

/** IR129, IR132 and IR511. */
export function checkLooks(definition: Definition): Problem[] {
  const out: Problem[] = [];
  for (const card of allCards(definition)) {
    const props = card.props?.properties ?? {};
    if ((MUST_BE_READ as readonly string[]).includes(card.name)) {
      for (const name of ['clamp', 'truncate']) {
        if (name in props) out.push(error('IR129', `"${card.name}" has a setting "${name}", which cuts its words short. Its full words must be read.`, `${card.file}: props.${name}`, `Remove "${name}" from "${card.name}". Clamp and truncate belong on text, quotes and dates, where the full words can be reached another way.`));
      }
    }
    if ('tone' in props && isLink(card)) {
      const source = definition.sources[card.name]?.['web'];
      if (source !== undefined && source !== '' && !/(^|[\s'"`])underline([\s'"`]|$)/.test(source)) {
        out.push(error('IR132', `"${card.name}" takes a tone but its web code never underlines it. Colour alone must not mark a link.`, `${card.file}: props.tone`, `Draw the link with an underline (the "underline" class), or remove "tone" from "${card.name}".`));
      }
    }
  }
  for (const [name, scale] of Object.entries(definition.scales)) {
    for (const need of scale.floors ?? []) {
      const lacking = scale.steps.map(step => stepSetting(scale, step)).filter(setting => !definition.floors.some(floor => floor.text === setting && floor.on === need.on && floor.min >= need.min));
      if (lacking.length > 0) {
        out.push(error('IR511', `The scale "${name}" needs a readability floor of ${need.min} on "${need.on}" for ${quoteList(lacking)}, but brands/floors.json has none.`, 'brands/floors.json', `Add a floor for each: { "text": "${lacking[0]}", "on": "${need.on}", "min": ${need.min}, "kind": "text", "why": "..." }.`));
      }
    }
  }
  return out;
}

/** Raised by structure.ts: what a page gives a setting that takes a step. */
export function stepProblem(definition: Definition, block: string, name: string, value: unknown, wanted: Schema, at: string, card: string): Problem | undefined {
  const rename = definition.renames.find(entry => entry.block === block && entry.setting === name);
  if (rename !== undefined && rename.to === undefined && (typeof value === 'string' || typeof value === 'number') && String(value) in rename.old) {
    const now = rename.old[String(value)];
    return warning(
      'IR131',
      `"${card}" gives "${block}" the old step name "${String(value)}" for "${name}". It is now step ${String(now)}.`,
      at,
      `Write ${String(now)}. Run "bun run format definition" to rewrite every old name. The old names stop working in the next release.`,
    );
  }
  if (wanted.scale !== undefined && isTypedInLook(value)) {
    const steps = (wanted.enum ?? []).map(String);
    return error(
      'IR125',
      `"${card}" gives "${block}" the typed-in value "${String(value)}" for "${name}". A look is a named step, never a value.`,
      at,
      `Use one of the steps of the scale "${wanted.scale}": ${steps.join(', ')}.`,
    );
  }
  return undefined;
}
