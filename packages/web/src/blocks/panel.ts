/**
 * What a dialog and a drawer share: the look of their title, the blur behind them, and the surface they are drawn on.
 * Every value is a brand setting, chosen by a step of a scale. Left out, each draws the look the block always had.
 */

/** The settings a dialog or a drawer hands to its heading, each under the heading's own name without `title`. */
export const TITLE_SETTINGS = ['titlesize', 'titleleading', 'titleface', 'titlecase', 'titletracking', 'titletone'] as const;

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
 * The page's surface colour as it stands outside an inverse panel, kept under another name so the panel can swap it without a
 * loop. It is set on the block, which holds the panel.
 */
export const INVERSE_KEPT: Readonly<Record<string, string>> = {
  '--ir-page-surface': 'var(--color-surface)',
};

/**
 * What an inverse panel points the settings at, for everything inside it. Its fill is the brand's inverse panel (`--inverse-panel`,
 * the page's text colour unless the brand sets its own), and its words are the page's surface colour. The floors hold that pair in
 * every brand (4.5). Every colour a block draws on the panel, or draws its own box in, is pointed at one of the two, so words, edges,
 * fields, ticks and badges stay readable (WCAG 1.4.3 and 1.4.11). Muted words and error words take the words' colour too, because a
 * brand's own muted and red are not held readable on its panel; error words still say they are an error.
 *
 * Three colours keep a colour of the brand's own (0047): the accent is `--inverse-accent`, held to 4.5 on the panel; a card is
 * drawn on `--inverse-raised`, with the panel's words held to 4.5 on it; and the edge between parts is `--inverse-line`. A brand
 * that sets none of them draws the panel as before. Marks, avatars, tooltips and data colours keep their own colours: each is a pair
 * the floors hold, in a box of its own.
 */
export const INVERSE_SWAPS: Readonly<Record<string, string>> = {
  '--color-surface': 'var(--inverse-panel)',
  '--color-text': 'var(--ir-page-surface)',
  '--color-muted': 'var(--ir-page-surface)',
  '--color-line': 'var(--inverse-line)',
  '--color-action': 'var(--ir-page-surface)',
  '--color-danger': 'var(--ir-page-surface)',
  '--color-raised': 'var(--inverse-raised)',
  '--color-overlay': 'var(--inverse-panel)',
  '--color-secondary': 'var(--ir-page-surface)',
  '--color-accent': 'var(--inverse-accent)',
  '--color-action-hover': 'var(--ir-page-surface)',
  '--color-line-strong': 'var(--ir-page-surface)',
  '--highlight-surface': 'var(--inverse-panel)',
  '--card-top-color': 'var(--ir-page-surface)',
  '--button-surface': 'var(--ir-page-surface)',
  '--button-text': 'var(--inverse-panel)',
  '--button-border-color': 'var(--ir-page-surface)',
  '--field-surface': 'var(--inverse-panel)',
  '--field-line': 'var(--ir-page-surface)',
  '--pick-surface': 'var(--inverse-panel)',
  '--pick-line': 'var(--ir-page-surface)',
  '--badge-surface': 'var(--inverse-panel)',
  '--badge-text': 'var(--ir-page-surface)',
  '--badge-border-color': 'var(--ir-page-surface)',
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
