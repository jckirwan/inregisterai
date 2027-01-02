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
 * The classes of an inverse panel: `ir-area` points the page's settings at the area's fill and its words, and `ir-inverse` says which
 * two those are and what an inverse panel has of its own. The settings are in `styles.css`, so no element carries them itself.
 *
 * The fill is the brand's inverse panel (`--inverse-panel`, the page's text colour unless the brand sets its own), and the words are
 * `--inverse-text`, the page's surface colour unless the brand sets its own. Both are worked out where the brand is set, so the panel
 * can swap the page's colours without a loop, and reads the same pair inside another dark area. The floors hold that pair in every
 * brand (4.5). Every colour a block draws on the panel, or draws its own box in, is pointed at one of the two, so words, edges,
 * fields, ticks and badges stay readable (WCAG 1.4.3 and 1.4.11). Muted, error, success and warning words take the words'
 * colour too, because a brand's own muted, red, green and amber are not held readable on its panel; error words still say they
 * are an error. A meter's and a progress bar's track, and the ring a spinner turns round, are a faint share of those words
 * (the panel names them in `--ir-area-words`), so the part that says something stands out from it. The chosen tab and the current
 * page number follow the area too, and give up a fill the brand held against the page's words only.
 *
 * Three colours keep a colour of the brand's own (0047): the accent is `--inverse-accent`, held to 4.5 on the panel; a card is
 * drawn on `--inverse-raised`, with the panel's words held to 4.5 on it; and the edge between parts is `--inverse-line`. So do the
 * primary and quiet buttons and the current navigation item (0110). A brand that sets none of them draws the panel as before. Marks,
 * avatars, tooltips and data colours keep their own colours: each is a pair the floors hold, in a box of its own.
 *
 * A button that keeps its own fill keeps the page's tones for its words (the brand stylesheet does that), and every button with
 * a fill or an edge is ringed in the panel's words (`--ir-area-ring`, issue 350), so its shape is seen on the panel.
 */
const INVERSE = 'ir:ir-area ir:ir-inverse ir:bg-ir-surface';

/**
 * The classes of a section filled with a wash, for everything inside it (0090). It points the same settings as an inverse panel at
 * the wash's own fill and words, which `.ir-wash-<step>` beside it names. The floors hold the pair in every brand (4.5). A panel
 * leaves disabled words alone; on a fill of the brand's colour they take the words' colour as well. In a scrim (0107), what draws a
 * surface of its own takes the scrim's solid colour, never the see-through layer.
 */
export const FILLED = 'ir:ir-area ir:ir-filled';

/** The washes that are dark or strong, so what is in them takes their words colour (0090, 0107). */
export const FILLING_WASHES: readonly string[] = ['action', 'scrim', 'solid', 'success-solid', 'warning-solid', 'danger-solid', 'info-solid', 'secondary-solid'];

/**
 * The class of a box whose wash fills it but is no dark area. In a dark area it gives back the page's words, tones, edges and
 * controls to what stands in it, since that is drawn on its own pale fill (the brand stylesheet does that, `groundRules`).
 */
export const groundClass = (step: string): string => (step === '' || step === 'clear' || FILLING_WASHES.includes(step) ? '' : 'ir-ground');

/** The same for a part with a pale fill of its own, such as a framed icon: only the tones, since its edge and ring stand on the area. */
export const ownToneClass = (step: string): string => (groundClass(step) === '' ? '' : 'ir-own-tones');

/** On a pale tint of a tone or a data colour, quiet words are drawn in the tint's own words colour, which the floors hold on it (0184). */
export function tintWords(step: string): string {
  return step === 'info' || step === 'pale' || step.startsWith('data-') ? 'ir:[--color-muted:var(--ir-wash-words)]' : '';
}

/**
 * The classes that draw a panel on a step of the surface scale. `fallback` is the class the block always drew with. Any step but
 * inverse is the brand's surface of that name, on which the floors hold every word the brand draws.
 */
export function surfaceClasses(step: string, fallback: string): string {
  return step === '' ? fallback : step === 'inverse' ? INVERSE : `ir-surface-${step}`;
}
