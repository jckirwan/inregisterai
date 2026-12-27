import type { Definition, Floor } from '@inregister/definition';

/**
 * The least contrast a pair must reach: the floor's own, or, for a reader who asks for more contrast (0130), 7 for text
 * (WCAG 1.4.6) and 4.5 for everything else.
 */
export function leastFor(definition: Definition, min: number, kind?: Floor['kind']): number {
  if (definition.moreContrast !== true) return min;
  return Math.max(min, kind === 'text' || min >= 4.5 ? 7 : 4.5);
}

export const raisedFloor = (definition: Definition, floor: Floor): Floor => ({ ...floor, min: leastFor(definition, floor.min, floor.kind) });
