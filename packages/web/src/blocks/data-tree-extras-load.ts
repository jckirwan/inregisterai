/** Loads the code for renaming and tags (0255) when a tree first asks for it. */
type Extras = typeof import('./data-tree-extras.ts');

export const extras: { held?: Extras; loading?: Promise<void> } = {};

/** Calls `ready` once the code is here. A failed load is asked again by the next tree that wants it. */
export function loadExtras(ready: () => void): void {
  extras.loading ??= import('./data-tree-extras.ts').then(
    held => {
      extras.held = held;
    },
    () => {
      delete extras.loading;
    },
  );
  void extras.loading.then(() => {
    if (extras.held !== undefined) ready();
  });
}
