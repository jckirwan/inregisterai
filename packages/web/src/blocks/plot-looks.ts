/**
 * The looks of a plot that are not axes, slices or cells, loaded when a plot first asks for one (0216), so a page of plain
 * charts never takes them. A server imports `plot-looks-now.ts`, since it draws at once.
 */
type Looks = typeof import('./plot-shapes.ts');

export const held: { looks?: Looks; loading?: Promise<void> } = {};

export const loadLooks = (): Promise<void> =>
  (held.loading ??= import('./plot-shapes.ts').then(
    looks => {
      held.looks = looks;
    },
    () => {
      // Asked again by the next plot that is drawn.
      delete held.loading;
    },
  ));
