/**
 * Scales: the named steps a per-use look may take (0024).
 *
 * A scale has a name, an ordered list of steps and the brand setting each step reads. A block card says it takes a
 * scale by writing `"gap?": "scale:space"`; the loader turns that into the list of steps, so the card cannot invent
 * step names of its own.
 */
import type { Scale, ScaleFile, Schema } from './types.ts';

/** The brand setting a step reads, such as `--space-4` for step 4 of `space`. */
export function stepSetting(scale: Scale, step: string | number): string {
  return scale.settings?.[String(step)] ?? scale.reads.replace('{step}', String(step));
}

/** Puts a customer's own scale file over the base one. A scale in both gets the customer's extra steps added at the end. */
export function mergeScales(base: ScaleFile, own: ScaleFile): ScaleFile {
  const scales: Record<string, Scale> = { ...base.scales };
  for (const [name, mine] of Object.entries(own.scales ?? {})) {
    const earlier = scales[name];
    if (earlier === undefined) {
      scales[name] = mine;
      continue;
    }
    const steps = [...earlier.steps];
    for (const step of mine.steps ?? []) if (!steps.some(have => String(have) === String(step))) steps.push(step);
    scales[name] = { ...earlier, steps };
  }
  return { scales, renames: [...(base.renames ?? []), ...(own.renames ?? [])] };
}

/** Fills in the steps of every `scale` shape, wherever it sits in a card's shape. A scale that does not exist is left bare, for the check to say. */
export function resolveScales(schema: Schema, scales: Readonly<Record<string, Scale>>): Schema {
  let result = schema;
  if (schema.scale !== undefined) {
    const scale = scales[schema.scale];
    if (scale !== undefined) result = { ...result, enum: [...(schema.extra ?? []), ...scale.steps] };
  }
  if (schema.properties !== undefined) {
    result = { ...result, properties: Object.fromEntries(Object.entries(schema.properties).map(([name, inner]) => [name, resolveScales(inner, scales)])) };
  }
  if (schema.items !== undefined) result = { ...result, items: resolveScales(schema.items, scales) };
  if (schema.values !== undefined) result = { ...result, values: resolveScales(schema.values, scales) };
  return result;
}
