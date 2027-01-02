/**
 * Following a registry or its brand, as a site asks for it (0284). A page is drawn first and followed after, so the code that
 * follows is a file of its own, fetched when a site first asks. What a site asks of the handle before then is done once it is here.
 */
import type { FollowBrandOptions } from './follow-brand.ts';
import type { FollowDefinitionOptions } from './follow-definition.ts';
import type { FollowOptions, Following } from './follow.ts';

/** How long until a file that did not come is asked for again. */
const AGAIN = 5000;

/** Fetches a file, and again when it did not come, until the site stops following. */
function fetched<T>(get: () => Promise<T>, what: string, wanted: () => boolean, here: (code: T) => void): void {
  let said = false;
  const ask = (): void => {
    if (!wanted()) return;
    get().then(
      code => {
        try {
          if (wanted()) here(code);
        } catch (problem) {
          console.error(`InRegisterAi: ${what} is not followed: ${problem instanceof Error ? problem.message : String(problem)}`);
        }
      },
      () => {
        if (!said) console.warn(`InRegisterAi: the code that follows ${what} did not load, so it is asked for again.`);
        said = true;
        setTimeout(ask, AGAIN);
      },
    );
  };
  ask();
}

/** A handle that holds what it is asked until the real one is here. */
function later(what: string, start: () => Promise<() => Following>): Following {
  let real: Following | undefined;
  let stopped = false;
  const waiting: ((to: Following) => void)[] = [];
  const pass = (ask: (to: Following) => void): void => {
    if (real !== undefined) ask(real);
    else if (!stopped) waiting.push(ask);
  };
  fetched(start, what, () => !stopped, follow => {
    real = follow();
    for (const ask of waiting.splice(0)) ask(real);
  });
  const stop = (): void => {
    stopped = true;
    real?.();
  };
  return Object.assign(stop, {
    subscribe: (keys: readonly string[]) => pass(to => to.subscribe(keys)),
    unsubscribe: (keys: readonly string[]) => pass(to => to.unsubscribe(keys)),
    reconnect: () => pass(to => to.reconnect()),
  });
}

/** See `follow.ts`. */
export const followRegistry = (url: string, options: FollowOptions): Following => later(url, async () => {
  const code = await import('./follow.ts');
  return () => code.followRegistry(url, options);
});

/** See `follow-definition.ts`. */
export const followDefinition = (url: string, options: FollowDefinitionOptions): Following => later(url, async () => {
  const code = await import('./follow-definition.ts');
  return () => code.followDefinition(url, options);
});

/** See `follow-brand.ts`. On a server it does nothing. */
export function followBrand(url: string, options: FollowBrandOptions = {}): () => void {
  if (typeof document === 'undefined' || url === '') return () => undefined;
  let stop: (() => void) | undefined;
  let stopped = false;
  fetched(() => import('./follow-brand.ts'), `the brand at ${url}`, () => !stopped, code => {
    stop = code.followBrand(url, options);
  });
  return () => {
    stopped = true;
    stop?.();
  };
}
