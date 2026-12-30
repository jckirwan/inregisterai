/**
 * Regions at the door (record 0164). A region is added as a language is, by any writer. The default one is set or taken away.
 * Only the maintainer takes a region out, and never the default one: a site may be asking for pages written for it. Whether a
 * code is a region, and whether the default one is listed, is for the check (IR228, IR229), which reads the file the same way.
 */
import type { Problem } from '../../check/src/index.ts';

export interface Regions {
  /** Whether the change alters what `inregister.json` says. */
  readonly changed: boolean;
  readonly regions: readonly string[];
  readonly defaultRegion: string | undefined;
}

/** What a change asks for. The values are what was sent, so any of them may be the wrong kind. */
interface Asked {
  readonly regions?: unknown;
  readonly defaultRegion?: unknown;
  readonly remove?: { readonly regions?: unknown };
}

const FILE = 'inregister.json';
const problem = (message: string, where: string, fix: string, code = 'IR900'): Problem => ({ code, severity: 'error', message, where, fix });
const areNames = (value: unknown): value is readonly string[] => Array.isArray(value) && value.every(one => typeof one === 'string');

/** The regions as they would be after the change, and why it cannot be done. */
export function regionsAfter(change: Asked, before: { readonly regions?: readonly string[]; readonly defaultRegion?: string }, maintainer: boolean): Regions & { readonly problems: readonly Problem[] } {
  // A file changed by hand may hold anything. The check says so (IR228).
  const have = areNames(before.regions) ? before.regions : [];
  const problems: Problem[] = [];
  const no = (...said: Parameters<typeof problem>): void => void problems.push(problem(...said));
  const same = { changed: false, regions: have, defaultRegion: before.defaultRegion };
  const added = change.regions ?? [];
  const gone = change.remove?.regions ?? [];
  if (!areNames(added)) no('"regions" must be a list of region codes.', '(the change): regions', 'Send "regions": ["NZ"].');
  if (!areNames(gone)) no('"remove.regions" must be a list of region codes.', '(the change): remove.regions', 'Send "remove": { "regions": ["NZ"] }.');
  if (change.defaultRegion !== undefined && change.defaultRegion !== null && typeof change.defaultRegion !== 'string') no('"defaultRegion" must be one region code, or null for none.', '(the change): defaultRegion', 'Send "defaultRegion": "NZ".');
  if (problems.length > 0 || !areNames(added) || !areNames(gone)) return { ...same, problems };
  const defaultRegion = change.defaultRegion === undefined ? before.defaultRegion : change.defaultRegion === null ? undefined : (change.defaultRegion as string);
  if (change.defaultRegion === null && before.defaultRegion === undefined) no('There is no default region to take out.', `${FILE}: defaultRegion`, 'Leave "defaultRegion" out.');
  if (gone.length > 0 && !maintainer) {
    no('Only the maintainer may take out a region. A site may be asking for pages written for it.', '(the change): remove', 'Leave "remove.regions" out, and ask the maintainer to take it out while signed in (on a project, one of its owners).', 'IR907');
    return { ...same, problems };
  }
  for (const region of new Set(gone)) {
    if (added.includes(region)) no(`This change both adds and takes out the region "${region}".`, `${FILE}: regions`, 'Send one or the other.');
    else if (!have.includes(region)) no(`There is no region called "${region}" to take out.`, `${FILE}: regions`, have.length === 0 ? 'The definition has no regions.' : `The regions are ${have.join(', ')}.`);
    else if (region === defaultRegion) no(`"${region}" is the default region, which a page with no region is written for, so it cannot be taken out.`, `${FILE}: regions`, 'Set another "defaultRegion", or null for none, in the same change.', 'IR908');
  }
  if (problems.length > 0) return { ...same, problems };
  const regions = [...have, ...new Set(added.filter(region => !have.includes(region)))].filter(region => !gone.includes(region));
  return { changed: regions.length !== have.length || regions.some((region, at) => region !== have[at]) || defaultRegion !== before.defaultRegion, regions, defaultRegion, problems };
}

/** What `inregister.json` says, with these regions. A list with nothing in it, and a default that is none, are left out. */
export function withRegions<T extends object>(manifest: T, { regions, defaultRegion }: Regions): T {
  const { regions: _regions, defaultRegion: _defaultRegion, ...rest } = manifest as T & { regions?: unknown; defaultRegion?: unknown };
  return { ...rest, ...(regions.length === 0 ? {} : { regions }), ...(defaultRegion === undefined ? {} : { defaultRegion }) } as unknown as T;
}
