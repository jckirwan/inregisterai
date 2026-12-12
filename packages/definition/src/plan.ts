/**
 * What the registry knows about state before anything loads. This file has no imports, so a browser can use it.
 * `planOf` (in owners.ts) works the plan out from a definition; a site reads it from the bundle.
 */

export interface Plan {
  readonly owners: Readonly<Record<string, { provides: string[]; slices: string[]; hasCode: boolean; wait: number }>>;
  /** Every name provided, to its owner. When two owners give one name, the first keeps it (the check refuses this). */
  readonly names: Readonly<Record<string, string>>;
  readonly always: readonly string[];
  /** For each page, the owners its `activates` and `warms` names belong to. A name nobody provides is left out. */
  readonly pages: Readonly<Record<string, { activates: string[]; warms: string[] }>>;
}

/** Which owner a name belongs to: the longest of `cart.items.count`, `cart.items`, `cart` that something provides. */
export function ownerOfName(names: Readonly<Record<string, string>>, name: string): string | undefined {
  const parts = name.split('.');
  for (let length = parts.length; length > 0; length -= 1) {
    const joined = parts.slice(0, length).join('.');
    if (Object.hasOwn(names, joined)) return names[joined];
  }
  return undefined;
}

/** The slice a state path starts in: the longest slice name that matches the front of the path. */
export function sliceOfPath(slices: Readonly<Record<string, unknown>>, path: string): { slice: string; rest: string[] } | undefined {
  const parts = path.split('.');
  for (let length = parts.length; length > 0; length -= 1) {
    const name = parts.slice(0, length).join('.');
    if (Object.hasOwn(slices, name)) return { slice: name, rest: parts.slice(length) };
  }
  return undefined;
}
