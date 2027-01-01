import type { WebDefinition } from './definition.ts';

/**
 * The definition a page is drawn from when none is handed over.
 *
 * The product's own demos set this to the sample definition the generator wrote. A released runtime has no
 * definition of its own, so an app built on it hands one to `renderPage`, or sets it once here.
 */
let fallback: WebDefinition | undefined;

/** The definition set or drawn with last. Blocks that redraw themselves after a page was drawn read this. */
let latest: WebDefinition | undefined;

/** Who follows the screen steps, told when a new definition moves them (0220). */
const movers = new Set<() => void>();

export function onScreens(moved: () => void): () => void {
  movers.add(moved);
  return () => void movers.delete(moved);
}

export function useDefinition(definition: WebDefinition): void {
  const before = JSON.stringify(latest?.manifest?.screens);
  fallback = definition;
  latest = definition;
  if (movers.size > 0 && JSON.stringify(definition?.manifest?.screens) !== before) for (const moved of [...movers]) moved();
}

export function defaultDefinition(): WebDefinition {
  if (fallback === undefined) throw new Error('No definition was handed over. Give renderPage a "definition", or call useDefinition once with the generated definition.');
  return fallback;
}

/** The definition a page is being drawn with right now, when it was handed to the draw. */
let drawing: WebDefinition | undefined;
/** The page drawn last, for what the console says. */
let page: string | undefined;
export const currentPage = (): string | undefined => page;

/**
 * Runs `draw` with `definition` as the one in use, then puts the previous one back, even if `draw` throws.
 * Blocks drawn while it runs (an icon, for one) read the definition the page was handed, not the one set by `useDefinition`.
 */
export function drawingWith<T>(definition: WebDefinition, draw: () => T, name?: string): T {
  const before = drawing;
  page = name ?? page;
  drawing = definition;
  // Kept after the draw too: a block redrawn later (pagination on resize, an icon whose name changed) must draw from the
  // definition its page was handed, not an older one set with useDefinition.
  latest = definition;
  try {
    return draw();
  } finally {
    drawing = before;
  }
}

/** The definition in use, or nothing when none was handed over. Drawing an icon reads this, and must not throw. */
export function currentDefinition(): WebDefinition | undefined {
  return drawing ?? latest;
}
