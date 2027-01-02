/**
 * How a release's server drawing (`web/server.js`) and a site's own atoms meet (#557).
 *
 * The server drawing is one file with a copy of the runtime in it. A site's own atoms extend and register with another copy, the
 * core the site imports. So the server's copy leaves a note of itself on the global object as it loads. A core that loads after it,
 * with no document of its own, takes the element class its atoms extend from that note, and adds itself there. Each drawing then
 * defines the site's atoms in the server's document, and has every such copy take part, so ids and the definition in use are right.
 *
 * Nothing here runs in a browser, in `inregister draw` or in the registry: none of them leaves the note.
 */
import type { WebDefinition } from '../definition.ts';

/** A copy of the runtime that a site's own atoms register with. */
export interface SiteCopy {
  readonly registered: ReadonlyMap<string, CustomElementConstructor>;
  /** Runs a drawing with this copy's own state set for it: its ids from the start, and the definition in use. */
  readonly around: <T>(definition: WebDefinition, prefix: string, job: () => T) => T;
}

export interface ServerNote {
  readonly HTMLElement: typeof HTMLElement;
  /** True while the server's own copy loads, so it does not take itself for a site's. */
  loading: boolean;
  readonly copies: Set<SiteCopy>;
}

const NOTE = Symbol.for('inregister.server');
const shared = globalThis as unknown as Record<symbol, ServerNote | undefined>;

/** The server drawing in this process, when one has loaded. */
export const serverNote = (): ServerNote | undefined => shared[NOTE];

/** Called as the server's copy starts to load, with the element class of its document. */
export function openServerNote(element: typeof HTMLElement): void {
  shared[NOTE] = { HTMLElement: element, loading: true, copies: new Set() };
}

/** Called once the server's copy has loaded. */
export function closeServerNote(): void {
  const note = shared[NOTE];
  if (note !== undefined) note.loading = false;
}
