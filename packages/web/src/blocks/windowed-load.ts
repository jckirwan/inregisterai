/**
 * The code for long rows (0213), loaded when a list, table or tree first asks for `window` or `longrows`, so a page without
 * one never takes it. A server imports `windowed-load-now.ts`, since it draws at once.
 */
type Windowed = typeof import('./windowed.ts');

/** The rows mounted before anything can be measured: what a server draws, and what is drawn while the code loads. */
export const FIRST_ROWS = 30;

export const held: { windowed?: Windowed; loading?: Promise<void> } = {};

/** Calls `ready` once the code is here. A failed load is asked again by the next long list that is drawn. */
export function loadWindowed(ready: () => void): void {
  held.loading ??= import('./windowed.ts').then(
    windowed => {
      held.windowed = windowed;
    },
    () => {
      delete held.loading;
    },
  );
  void held.loading.then(() => {
    if (held.windowed !== undefined) ready();
  });
}
