/**
 * What the overlay atom shares with any panel over the page: the blur behind it, and the surface it is drawn on.
 * Every value is a brand setting, chosen by a step of a scale. Left out, each draws the look the block always had.
 */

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
 * fields, ticks and badges stay readable (WCAG 1.4.3 and 1.4.11). Muted, error, success and warning words take the words'
 * colour too, because a brand's own muted, red, green and amber are not held readable on its panel; error words still say they
 * are an error. A meter's and a progress bar's track, and the ring a spinner turns round, are a faint share of those words
 * (the panel names them in `--ir-area-words`), so the part that says something stands out from it.
 *
 * Three colours keep a colour of the brand's own (0047): the accent is `--inverse-accent`, held to 4.5 on the panel; a card is
 * drawn on `--inverse-raised`, with the panel's words held to 4.5 on it; and the edge between parts is `--inverse-line`. A brand
 * that sets none of them draws the panel as before. Marks, avatars, tooltips and data colours keep their own colours: each is a pair
 * the floors hold, in a box of its own.
 *
 * A button that keeps its own fill keeps the page's tones for its words (the brand stylesheet does that), and every button with
 * a fill or an edge is ringed in the panel's words (`--ir-area-ring`, issue 350), so its shape is seen on the panel.
 */
export const INVERSE_SWAPS: Readonly<Record<string, string>> = {
  '--color-surface': 'var(--inverse-panel)',
  '--color-text': 'var(--ir-page-surface)',
  '--color-muted': 'var(--ir-page-surface)',
  '--color-line': 'var(--inverse-line)',
  '--color-action': 'var(--ir-page-surface)',
  '--color-danger': 'var(--ir-page-surface)',
  '--color-success': 'var(--ir-page-surface)',
  '--color-warning': 'var(--ir-page-surface)',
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
  '--field-filled-surface': 'var(--inverse-panel)',
  '--field-line': 'var(--ir-page-surface)',
  '--pick-surface': 'var(--inverse-panel)',
  '--pick-line': 'var(--ir-page-surface)',
  '--badge-surface': 'var(--inverse-panel)',
  '--badge-text': 'var(--ir-page-surface)',
  '--badge-border-color': 'var(--ir-page-surface)',
  // The chosen tab and the current page number take their words' and edge's colour from the page, where the brand is set. In a
  // dark area each follows the area, and gives up a fill the brand held against the page's words only.
  '--tab-selected-text': 'var(--ir-page-surface)',
  '--tab-selected-surface': 'initial',
  '--pages-current-edge': 'var(--ir-page-surface)',
  '--pages-current-surface': 'initial',
  '--pages-current-text': 'initial',
  '--table-head-line': 'var(--ir-page-surface)',
  // A brand's line colour is held on the page's surfaces only, so in a dark area the line follows the words.
  '--link-line-colour': 'currentColor',
  '--ir-area-ring': 'var(--rule-width) solid var(--ir-page-surface)',
  '--ir-area-words': 'var(--ir-page-surface)',
  // A card's colour round this area is not behind what is in it.
  '--ir-under': 'initial',
};

/**
 * What an inverse panel alone points at, over `INVERSE_SWAPS`: its primary and quiet buttons and its current navigation item,
 * each a brand setting of its own (0110). A brand that sets none draws them as before. A section filled with the action wash
 * takes none of these.
 */
const INVERSE_OWN: Readonly<Record<string, string>> = {
  '--button-surface': 'var(--inverse-button-surface, var(--ir-page-surface))',
  '--button-border-color': 'var(--inverse-button-surface, var(--ir-page-surface))',
  '--button-text': 'var(--inverse-button-text, var(--inverse-panel))',
  '--button-quiet-surface': 'var(--inverse-quiet-surface)',
  '--button-quiet-text': 'var(--inverse-quiet-text)',
  '--button-quiet-hover-surface': 'var(--inverse-quiet-hover-surface)',
  '--button-quiet-hover-text': 'var(--inverse-quiet-hover-text)',
  '--button-quiet-press-surface': 'var(--inverse-quiet-hover-surface)',
  '--button-quiet-press-text': 'var(--inverse-quiet-hover-text)',
  '--nav-current-surface': 'var(--inverse-nav-current-surface)',
  '--nav-current-text': 'initial',
  '--nav-current-mark': 'var(--inverse-nav-current-mark)',
  '--side-link-text': 'var(--inverse-side-link-text)',
  '--color-muted': 'var(--inverse-muted, var(--ir-page-surface))',
};

const INVERSE_ALL: Readonly<Record<string, string>> = { ...INVERSE_SWAPS, ...INVERSE_OWN };

/**
 * Draws `panel` on a step of the surface scale and gives back the class for its fill. `fallback` is the class the block always
 * drew with. Inverse swaps the settings for everything inside, as `INVERSE_SWAPS` says; any other step is the brand's surface of
 * that name, on which the floors hold every word the brand draws.
 */
export function paintSurface(holder: HTMLElement, panel: HTMLElement, step: string, fallback: string): string {
  for (const name of Object.keys(INVERSE_KEPT)) holder.style.removeProperty(name);
  for (const name of Object.keys(INVERSE_ALL)) panel.style.removeProperty(name);
  if (step === '') return fallback;
  if (step !== 'inverse') return `ir-surface-${step}`;
  // A block that is its own panel cannot keep the page's surface on itself, so it reads the one the brand stylesheet kept.
  for (const [name, value] of Object.entries(INVERSE_KEPT)) holder.style.setProperty(name, holder === panel ? 'var(--ir-kept-surface)' : value);
  for (const [name, value] of Object.entries(INVERSE_ALL)) panel.style.setProperty(name, value);
  return 'ir:bg-ir-surface';
}
