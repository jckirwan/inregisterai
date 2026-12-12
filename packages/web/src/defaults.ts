import type { WebDefinition } from './definition.ts';

/**
 * The definition a page is drawn from when none is handed over.
 *
 * The product's own demos set this to the sample definition the generator wrote. A released runtime has no
 * definition of its own, so an app built on it hands one to `renderPage`, or sets it once here.
 */
let fallback: WebDefinition | undefined;

export function useDefinition(definition: WebDefinition): void {
  fallback = definition;
}

export function defaultDefinition(): WebDefinition {
  if (fallback === undefined) throw new Error('No definition was handed over. Give renderPage a "definition", or call useDefinition once with the generated definition.');
  return fallback;
}

/** The definition in use, or nothing when none was handed over. Drawing an icon reads this, and must not throw. */
export function currentDefinition(): WebDefinition | undefined {
  return fallback;
}
