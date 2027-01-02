/** Draws a site's own atoms in a page drawn by a release's server drawing (#557). See `site-copy.ts` for how they get here. */
import type { WebDefinition } from '../definition.ts';
import { EARLY } from '../blocks/early.ts';
import { blockTag, otherRegistrations } from '../blocks/register.ts';
import { serverNote } from './site-copy.ts';

const told = new Set<string>();
function tell(name: string, why: string): void {
  if (told.has(name)) return;
  told.add(name);
  console.warn(`InRegisterAi: the server did not draw "${name}", an atom of your own. ${why} The browser draws it.`);
}

/**
 * The site's own atom, kept from stopping the page: one that needs what only a browser has, such as a canvas, throws here. It is
 * then left as it was handed over, with its settings and what it holds, as every own atom was before the server drew them.
 */
function guarded(name: string, element: CustomElementConstructor): CustomElementConstructor {
  const Own = element as unknown as new () => HTMLElement & { connectedCallback?(): void; [EARLY]?(language: string | undefined, locale?: string): void };
  return class extends Own {
    #failed = false;
    #try(draw: () => void): void {
      if (this.#failed) return;
      const held = [...this.childNodes];
      try {
        draw();
      } catch (problem) {
        this.#failed = true;
        this.replaceChildren(...held);
        tell(name, `It failed with: ${problem instanceof Error ? problem.message : String(problem)}`);
      }
    }
    override connectedCallback(): void {
      this.#try(() => super.connectedCallback?.());
    }
    override [EARLY](language: string | undefined, locale?: string): void {
      this.#try(() => super[EARLY]?.(language, locale));
    }
  };
}

/** Runs a drawing with the site's own atoms defined in the server's document, and each copy they came from taking part. */
export function withSiteAtoms<T>(definition: WebDefinition, prefix: string, job: () => T): T {
  const note = serverNote();
  // In a process that only draws, and in a browser, the document is not the one the note is about.
  if (note === undefined || note.HTMLElement !== globalThis.HTMLElement) return job();
  const seen = new Set<unknown>();
  let run = job;
  for (const copy of note.copies) {
    seen.add(copy.registered);
    if (copy.registered.size === 0) continue;
    for (const [name, element] of copy.registered) if (customElements.get(blockTag(name)) === undefined) customElements.define(blockTag(name), guarded(name, element));
    const inner = run;
    run = () => copy.around(definition, prefix, inner);
  }
  for (const list of otherRegistrations()) {
    if (seen.has(list)) continue;
    for (const name of list.keys()) if (customElements.get(blockTag(name)) === undefined) tell(name, 'Its runtime loaded before the server drawing. Import "web/server.js" first.');
  }
  return run();
}
