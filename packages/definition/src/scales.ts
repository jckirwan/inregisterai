/**
 * Scales: the named steps a per-use look may take (0024).
 *
 * A scale has a name, an ordered list of steps and the brand setting each step reads. A block card says it takes a
 * scale by writing `"gap?": "scale:space"`; the loader turns that into the list of steps, so the card cannot invent
 * step names of its own.
 */
import { ownValue } from './own.ts';
import type { Scale, ScaleFile, Schema } from './types.ts';

/** The brand setting a step reads, such as `--space-4` for step 4 of `space`. */
export function stepSetting(scale: Scale, step: string | number): string {
  return ownValue(scale.settings, String(step)) ?? scale.reads.replace('{step}', () => String(step));
}

/**
 * Puts a customer's own scale file over the base one. A scale in both gets the customer's extra steps. A step goes on the
 * end, unless the customer's `after` places it straight after a step the scale already has, so a measured value between
 * two steps (a 17px font between body and lede) can be a step of its own while the scale still grows (IR510 holds it).
 * `before` places a step straight before a step, which is how a scale gets a step under its first (record 0082).
 * A placement the scale cannot follow is said in `problems`, and the step goes on the end.
 */
export function mergeScales(base: ScaleFile, own: ScaleFile, problems: string[] = []): ScaleFile {
  const scales: Record<string, Scale> = { ...base.scales };
  const same = (a: string | number | undefined, b: string | number | undefined): boolean => String(a) === String(b);
  for (const [name, mine] of Object.entries(own.scales ?? {})) {
    const earlier = ownValue(scales, name);
    if (earlier === undefined) {
      scales[name] = mine;
      continue;
    }
    const steps = [...earlier.steps];
    const added = (mine.steps ?? []).filter(step => !earlier.steps.some(have => same(have, step)));
    const after = mine.after ?? {};
    const before = mine.before ?? {};
    for (const [word, places] of [['after', after], ['before', before]] as const) {
      for (const [step, anchor] of Object.entries(places)) {
        if (earlier.steps.some(have => same(have, step))) {
          problems.push(`brands/scales.json: the scale "${name}" places "${step}" ${word} "${String(anchor)}", but "${step}" is a step the product already has, and a product step keeps its place`);
        } else if (!added.some(have => same(have, step))) {
          problems.push(`brands/scales.json: the scale "${name}" places "${step}" ${word} "${String(anchor)}", but "${step}" is not in its "steps"`);
        }
      }
    }
    for (const step of added) {
      const isBefore = Object.hasOwn(before, String(step));
      if (isBefore && Object.hasOwn(after, String(step))) problems.push(`brands/scales.json: the scale "${name}" places "${String(step)}" both before and after a step, so "before" is used`);
      const word = isBefore ? 'before' : 'after';
      const places = isBefore ? before : after;
      const anchor = Object.hasOwn(places, String(step)) ? places[String(step)] : undefined;
      const at = anchor === undefined ? -1 : steps.findIndex(have => same(have, anchor));
      if (anchor !== undefined && at === -1) {
        problems.push(`brands/scales.json: the scale "${name}" places "${String(step)}" ${word} "${String(anchor)}", which is not a step of the scale written before it, so it is put on the end`);
      }
      if (at === -1) {
        steps.push(step);
        continue;
      }
      // Straight before the anchor, which is after any step already placed there, so added steps keep the order they are written in.
      // Straight after it, the same: after any added step already placed after it, and before one placed before the next step.
      let place = isBefore ? at : at + 1;
      while (!isBefore && place < steps.length && !Object.hasOwn(before, String(steps[place])) && added.some(have => same(have, steps[place]))) place += 1;
      steps.splice(place, 0, step);
    }
    scales[name] = { ...earlier, steps };
  }
  return { scales, renames: [...(base.renames ?? []), ...(own.renames ?? [])] };
}

/**
 * The steps a customer's own scale file adds to the base one, by scale: the new steps of a scale both have, and every step of
 * a scale only the customer has. These are the site's own steps; the base's are the product's. `earlier` is laid in first,
 * so steps added by an earlier file stay the site's.
 */
export function addedSteps(base: ScaleFile, own: ScaleFile, earlier: Readonly<Record<string, readonly (string | number)[]>> = {}): Record<string, (string | number)[]> {
  const out: Record<string, (string | number)[]> = Object.fromEntries(Object.entries(earlier).map(([name, steps]) => [name, [...steps]]));
  for (const [name, mine] of Object.entries(own.scales ?? {})) {
    const known = (ownValue(base.scales, name)?.steps ?? []).map(String);
    const added = (mine.steps ?? []).filter(step => !known.includes(String(step)));
    const list = ownValue(out, name) ?? [];
    for (const step of added) if (!list.some(have => String(have) === String(step))) list.push(step);
    if (list.length > 0) out[name] = list;
  }
  return out;
}

/** Fills in the steps of every `scale` shape, wherever it sits in a card's shape. A scale that does not exist is left bare, for the check to say. */
export function resolveScales(schema: Schema, scales: Readonly<Record<string, Scale>>): Schema {
  let result = schema;
  if (schema.scale !== undefined) {
    const scale = ownValue(scales, schema.scale);
    if (scale !== undefined) result = { ...result, enum: [...(schema.extra ?? []), ...scale.steps] };
  }
  if (schema.properties !== undefined) {
    result = { ...result, properties: Object.fromEntries(Object.entries(schema.properties).map(([name, inner]) => [name, resolveScales(inner, scales)])) };
  }
  if (schema.items !== undefined) result = { ...result, items: resolveScales(schema.items, scales) };
  if (schema.values !== undefined) result = { ...result, values: resolveScales(schema.values, scales) };
  return result;
}
