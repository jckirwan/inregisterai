import type { WebDefinition } from '@inregister/web';

/**
 * What one value from the registry's `/live` socket does to this site. Kept apart from the socket, the page and React,
 * so the choice can be tested on its own.
 *
 * - `signal`: a key the site follows one by one, such as `changed:plans.list:<hash>`.
 * - `plan`, `brands`: the key of that name.
 * - `definition`: a definition that differs from the one drawn. It is drawn.
 * - `same`: the definition already drawn. Drawing it again would tear the page down and build it back the same.
 * - `ignore`: any other key. A key the site no longer follows, such as a `changed:` key it let go of a moment ago, can
 *   still deliver one last value. It is never drawn as a page.
 */
export type LiveMessage = 'signal' | 'plan' | 'brands' | 'definition' | 'same' | 'ignore';

export interface LiveSite {
  /** Does the site follow this key one by one right now? */
  readonly follows: (key: string) => boolean;
  /** The definition drawn now, as the registry would send it (see `asSent`). */
  readonly drawn: string;
}

export const whatItIs = (key: string, value: string, site: LiveSite): LiveMessage => {
  if (site.follows(key)) return 'signal';
  if (key === 'plan') return 'plan';
  if (key === 'brands') return 'brands';
  // Only the definition key holds a definition.
  if (key !== 'definition') return 'ignore';
  return value === site.drawn ? 'same' : 'definition';
};

/**
 * A definition as the registry sends it: the same JSON, without the note the generator writes at the top of its file.
 * Comparing these texts tells a copy that matches what is drawn from a real change, without walking either one.
 */
export const asSent = (definition: WebDefinition): string => {
  const { note: _note, ...rest } = definition as WebDefinition & { readonly note?: unknown };
  return JSON.stringify(rest);
};
