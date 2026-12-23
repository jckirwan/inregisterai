import type { WebDefinition } from './definition.ts';

/**
 * The last good definition: what a site keeps drawing when its registry sends something it cannot draw, or is down.
 * Kept apart from the socket, the page and React, so it can be tested on its own.
 */

/** The most a kept definition may weigh, in characters. Past it, nothing is kept, so storage is never filled. */
export const KEEP_LIMIT = 3_000_000;

/** What a place that keeps text across reloads must do (the browser's localStorage does). */
export interface Keeper {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Says why a value cannot be drawn, or nothing when it can (`whyNotDrawable` from `@inregister/web`). */
export type Drawable = (value: unknown) => string | undefined;

/** Where the last good definition is kept: one per registry address and project. */
export const keptKey = (registry: string, project: string): string => `ir-last-good:${registry}:${project}`;

/** Keeps a definition that was just drawn. Never throws: a full or blocked store only means nothing is kept. */
export const keep = (keeper: Keeper | undefined, key: string, text: string): void => {
  if (keeper === undefined || text.length > KEEP_LIMIT) return;
  try {
    keeper.setItem(key, text);
  } catch {
    // Nothing kept is better than a page error.
  }
};

/** The kept definition when it is there and can be drawn; otherwise nothing, so a corrupt copy is ignored. */
export const kept = (keeper: Keeper | undefined, key: string, drawable: Drawable): { text: string; value: WebDefinition } | undefined => {
  try {
    const text = keeper?.getItem(key);
    if (typeof text !== 'string' || text.length > KEEP_LIMIT) return undefined;
    const value: unknown = JSON.parse(text);
    return drawable(value) === undefined ? { text, value: value as WebDefinition } : undefined;
  } catch {
    return undefined;
  }
};

/** Reads a definition the registry sent: the definition to draw, or the cause it cannot be drawn. */
export const take = (text: string, drawable: Drawable): { value: WebDefinition } | { cause: string } => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { cause: 'the message is not valid JSON' };
  }
  try {
    const cause = drawable(value);
    return cause === undefined ? { value: value as WebDefinition } : { cause };
  } catch {
    // A definition so wrong that asking about it fails is not one to draw.
    return { cause: 'the definition could not be read' };
  }
};
