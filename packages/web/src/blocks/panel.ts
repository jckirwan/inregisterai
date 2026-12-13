/**
 * What a dialog and a drawer share: the look of their title, the blur behind them, and the surface they are drawn on.
 * Every value is a brand setting, chosen by a step of a scale. Left out, each draws the look the block always had.
 */

/** The settings a dialog or a drawer hands to its heading, each under the heading's own name without `title`. */
export const TITLE_SETTINGS = ['titlesize', 'titleleading', 'titleface', 'titlecase', 'titletracking'] as const;

/** Hands the title settings of `block` to its heading. A setting left out is taken off, so the heading keeps the brand's look. */
export function dressTitle(block: Element, heading: Element | undefined): void {
  if (heading === undefined) return;
  for (const name of TITLE_SETTINGS) {
    const value = block.getAttribute(name);
    const own = name.slice('title'.length);
    if (value === null || value === '') heading.removeAttribute(own);
    else heading.setAttribute(own, value);
  }
}

/**
 * The classes that blur the page behind a dialog, for a step of the blur scale. `ir-backdropblur-<step>` sets `--ir-blur` from the
 * brand, and `ir-backdrop-blur` draws it behind the dialog, and not at all for a person who asked for fewer see-through effects.
 * None, or nothing, adds nothing.
 */
export function blurClasses(step: string): string {
  return step === '' || step === 'none' ? '' : `ir-backdropblur-${step} ir:ir-backdrop-blur`;
}

/**
 * The settings as they stand outside an inverse panel, kept under other names so the panel can swap them without a loop.
 * They are set on the block, which holds the panel.
 */
export const INVERSE_KEPT: Readonly<Record<string, string>> = {
  '--inverse-surface': 'var(--color-surface)',
  '--inverse-text': 'var(--color-text)',
  '--inverse-muted': 'var(--color-muted)',
};

/**
 * What an inverse panel points the settings at, for everything inside it: the page's text colour is its surface, and the
 * page's surface colour is its words. That pair is held readable by the floors in every brand (4.5). Every colour a block
 * draws on the panel, or draws its own box in, is pointed at one of the two, so words, edges, fields, ticks and badges stay
 * readable (WCAG 1.4.3 and 1.4.11). Muted words and error words take the words' colour too, because a brand's own muted and
 * red are not held readable on its text colour; error words still say they are an error. The edge between parts takes the
 * page's muted colour. Marks, avatars and tooltips keep their own colours: each is a pair the floors hold, in a box of its own.
 */
export const INVERSE_SWAPS: Readonly<Record<string, string>> = {
  '--color-surface': 'var(--inverse-text)',
  '--color-text': 'var(--inverse-surface)',
  '--color-muted': 'var(--inverse-surface)',
  '--color-line': 'var(--inverse-muted)',
  '--color-action': 'var(--inverse-surface)',
  '--color-danger': 'var(--inverse-surface)',
  '--color-raised': 'var(--inverse-text)',
  '--color-overlay': 'var(--inverse-text)',
  '--color-secondary': 'var(--inverse-surface)',
  '--color-accent': 'var(--inverse-surface)',
  '--color-action-hover': 'var(--inverse-surface)',
  '--color-line-strong': 'var(--inverse-surface)',
  '--highlight-surface': 'var(--inverse-text)',
  '--card-top-color': 'var(--inverse-surface)',
  '--button-surface': 'var(--inverse-surface)',
  '--button-text': 'var(--inverse-text)',
  '--button-border-color': 'var(--inverse-surface)',
  '--field-surface': 'var(--inverse-text)',
  '--field-line': 'var(--inverse-surface)',
  '--pick-surface': 'var(--inverse-text)',
  '--pick-line': 'var(--inverse-surface)',
  '--badge-surface': 'var(--inverse-text)',
  '--badge-text': 'var(--inverse-surface)',
  '--badge-border-color': 'var(--inverse-surface)',
};

/**
 * Draws `panel` on a step of the surface scale and gives back the class for its fill. `fallback` is the class the block always
 * drew with. Inverse swaps the settings for everything inside, as `INVERSE_SWAPS` says; any other step is the brand's surface of
 * that name, on which the floors hold every word the brand draws.
 */
export function paintSurface(holder: HTMLElement, panel: HTMLElement, step: string, fallback: string): string {
  for (const name of Object.keys(INVERSE_KEPT)) holder.style.removeProperty(name);
  for (const name of Object.keys(INVERSE_SWAPS)) panel.style.removeProperty(name);
  if (step === '') return fallback;
  if (step !== 'inverse') return `ir-surface-${step}`;
  for (const [name, value] of Object.entries(INVERSE_KEPT)) holder.style.setProperty(name, value);
  for (const [name, value] of Object.entries(INVERSE_SWAPS)) panel.style.setProperty(name, value);
  return 'ir:bg-ir-surface';
}
