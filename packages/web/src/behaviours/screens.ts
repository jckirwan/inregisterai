import { screenWidths } from '@inregister/definition/screens';
import { currentDefinition, onScreens } from '../defaults.ts';

/**
 * The screen sizes a behaviour measures against: the product's screen steps (the same `sm` to `2xl` a setting per screen names),
 * at the widths the site gives them, if it gives any (0220). Never a size typed into a page.
 */
export function screenWidth(step: string): string | undefined {
  const widths: Readonly<Record<string, number>> = screenWidths(currentDefinition()?.manifest.screens);
  return Object.hasOwn(widths, step) ? `${widths[step]}rem` : undefined;
}

export const isScreenStep = (step: string): boolean => screenWidth(step) !== undefined;

/**
 * Follows one screen query, and calls `changed` when its answer may have changed: the screen passed it, or a live definition
 * moved the site's widths. `query` is asked for again then. Stop it when the atom goes.
 */
export function watchScreen(view: Window | null | undefined, query: () => string, changed: () => void): { matches(): boolean; stop(): void } {
  let list: MediaQueryList | undefined;
  const listen = (): void => {
    list?.removeEventListener('change', changed);
    list = typeof view?.matchMedia === 'function' ? view.matchMedia(query()) : undefined;
    list?.addEventListener('change', changed);
  };
  listen();
  const off = onScreens(() => {
    listen();
    changed();
  });
  return {
    matches: () => list?.matches === true,
    stop: () => {
      off();
      list?.removeEventListener('change', changed);
    },
  };
}
