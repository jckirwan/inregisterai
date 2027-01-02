# Brands

A brand is one file of settings. This page shows how to add or change one, what each group of settings is for, how the readability floors are enforced, and how motion works. For every setting with each sample brand's value, see [brand settings](reference/brand-settings.md).

## What a brand file looks like

`definition/brands/a.css` holds settings only, one per line, with no selectors:

```css
--palette-blue: #2447F9;
--color-action: var(--palette-blue);
--button-surface: var(--palette-blue);
```

- A name that starts with `--palette-` is the brand's own raw value. Each brand may have its own palette, with different names.
- Every other name is something a block asks for. Every brand must set exactly the same list of these.
- An [optional setting](#optional-settings) may be left out. The brand then takes the shared file's value, or the product's default.
- A value may point at another setting with `var(--name)`. It may only point at a setting in the same brand or in `shared.css`, the settings every brand shares.
- A comment (`/* ... */` ) is allowed. A selector or a block (`{ }`) is not: the loader reports it.

The author never writes `[data-brand="a"]`. `generate` wraps each brand in the right selectors and writes one stylesheet for all of them.

## Add a brand

Hand the registry the whole brand in one change. It checks it, adds it to `inregister.json` and writes `brands/<name>.css`:

```json
{ "brands": { "draft-dark": { "--color-surface": "#111111", "--color-text": "#f5f5f5" } } }
```

The example is cut short. Send every setting the default brand's file sets, or the change is refused with the names that are missing. Its `--palette-` values may be its own.

- Anyone who may register may add a brand, as with a language. The new brand is held to the same check, floors and all.
- The name is lowercase letters, digits and hyphens, at most 64 of them. `shared` is the shared file.
- The door adds up to 64 brands. The maintainer takes one out with `register`, `"remove": { "brands": ["draft"] }`, once nothing uses it and if it is not the default ([record 0135](decisions/0135-pages-keep-their-own-routes-and-the-door-takes-out.md)). A site that still shows it falls back to the settings every brand shares.
- Its name for people is the same as its id. Change `brandNames` in `inregister.json` to give it another.

Under every brand is the base: the shared settings, the floors, the optional settings and the scales, in `packages/definition/base/brands/` ([0132](decisions/0132-the-base-config-is-the-products-with-one-neutral-brand.md)). A release carries a copy of it. The product ships one brand there, `neutral.css`, with the reader's own fonts and plain greys. A definition of your own starts from it ([getting started](getting-started.md#start-an-empty-definition)).

Or add it by hand:

1. Copy an existing brand file: `cp definition/brands/a.css definition/brands/d.css`.
2. Change the values. Keep every setting. Rename or replace the `--palette-` values as you like.
3. Add the brand to `definition/inregister.json`, with a name people can read:

   ```json
   {
     "brands": ["a", "b", "c", "d"],
     "brandNames": { "a": "Calm and corporate", "b": "Loud and bold", "c": "Quiet luxury", "d": "Your brand" }
   }
   ```

4. Run `bun run check`. It tells you what is missing or unreadable (see below).
5. Run `bun run generate`. The new brand is in `generated/web/brands.css`, and in the Swift and MAUI files.
6. Use it: put `data-brand="d"` on the page or on any element. `brand-section` is a block that does only that, so one screen can show several brands at once.

The first brand is not special except for `defaultBrand`, which a page with no `data-brand` gets.

**A brand is never per part.** A brand is a whole look that a site or a customer chooses. It is not a way to restyle one part of a page: never make a brand for a chip, a pill, the tabs or a dialog, and never wrap a part in `brand-section` to give it another look. A look for one use is a step on the block's own settings ([0024](decisions/0024-per-use-looks-are-named-steps.md)), and a look no step gives is a gap to record. `brand-section` is for showing or switching a whole brand. The check warns (IR240) when it names a brand that differs from another in fewer than one in ten of its settings, and (IR241) when four or more brands are near copies of one with no colour, typeface, icon set or picture of their own ([0059](decisions/0059-a-brand-is-a-whole-look-never-one-per-part.md)).

## Change a brand

Edit the file and run the check. Or hand the registry a change, which checks it first and writes the file for you (see [the registry service](registry.md#register)):

```json
{ "brands": { "a": { "--palette-blue": "#c2185b" } } }
```

A value of `null` removes a setting. The brand name `shared` stands for `brands/shared.css`.

A brand the definition does not have is added by the same call ([Add a brand](#add-a-brand)).

### Change a setting live, on a page

A page can also change a setting while it runs, to try a value or to prove that the page follows its brand. Set it on the element that carries `data-brand`, or on `<html>` when no element does:

```js
document.querySelector('[data-brand]').style.setProperty('--color-action', '#c2185b');
```

- **The name is the brand file's own**, with one exception: a font. The stylesheet writes every `--font-*` setting as `--ir-font-*`, so a site's own font variables are never touched ([0036](decisions/0036-fonts-follow-the-site-and-files-go-through-register.md)). On a page, `--font-heading` is `--ir-font-heading`, `--font-body` is `--ir-font-body`, and so on. Setting `--font-heading` on a page changes nothing. [Brand settings](reference/brand-settings.md#changing-a-setting-on-a-page) lists the live name of each one that differs.
- **Set it where the brand is set, or inside it.** Each element with `data-brand` sets every setting again, so a value set on an element outside it, such as `<html>` above a `<div data-brand="a">`, is covered there. Set on an element inside, it changes only that part.
- **Some settings are read when the registry writes the stylesheet, not by the page:** `--icon-set`, `--font-synthesis`, `--letter-smoothing`, `--print-margin` and `--button-open-look` with its like for each kind of button. Change them in the brand file.
- **A font a page names live draws only if the page loads it.** The registry writes `@font-face` rules and stand-ins for the fonts the brand files name. A family named live is drawn if the device or the site has it, and otherwise falls back.
- A live change lasts until the page reloads. To keep it, change the brand file or hand the registry the change; every site that follows the registry then draws it.

`bun run a11y live` proves this in every brand: it sets each setting on the element that carries the brand, under its live name, and fails if nothing drawn on the atoms page changes, on screen or on paper.

## What the check enforces

| Code | Refuses |
|---|---|
| IR501 | A brand does not set something the other brands set |
| IR502 | A brand sets something the other brands do not. The fix says that a brand's own raw values must start with `--palette-` |
| IR503 | A setting points at another setting that is not in the same brand or the shared file |
| IR504 | A value cannot be worked out: settings point at each other in a circle |
| IR505 | A brand breaks a readability floor |
| IR528 | A button's tone, or its see-through fill, leaves its words unreadable |
| IR506 | Warning. A floor cannot be measured because a value is not a colour the check can read |
| IR507 | A floor names a setting the brand does not have |
| IR508 | A brand does not set something the blocks of a released library read |
| IR509 | Warning. A floor cannot be measured because a see-through colour has no solid colour behind it |
| IR514 | A value is longer than 2,000 characters, written or with every `var()` followed, or goes through more than 32 settings, or a name is longer than 128. Or a setting's name or value holds what would change the stylesheet around it: `;`, `{`, `}`, `<`, `/*`, `*/`, a backslash, a control character, `@import`, a function outside the plain colour, length and timing ones (`url(`, `image-set(` and the like), or a quote or bracket that is never closed |
| IR515 | A step of a scale has a name that is not lowercase letters, digits and hyphens |
| IR517 | `--font-synthesis` is not `auto`, `none`, or a list of `weight`, `style`, `small-caps` and `position` |
| IR518 | A page backdrop glow that is not one colour the check can read, or whose place or size the frame cannot draw. See [Page backdrop](#page-backdrop) |
| IR534 | `--wash-action-direction` is not one of the four directions, or a colour of the wash's gradient is not a solid colour the check can read |
| IR526 | Warning. Words are under 12px, which the site allows with `smallWords`. See [words under 12px](#words-under-12px) |
| IR527 | `smallWords` in `inregister.json` has no reason, or no size under 12px, so it allows nothing |
| IR538 | A dark side named after no brand |
| IR539 | A side that sets a setting its brand does not have |
| IR540 | A dark side that sets something other than a colour, a gradient, a shadow or an image |
| IR541 | A dark side that does not leave `--color-scheme` at `dark` |
| IR542 | `--tap-min-coarse` is smaller than `--tap-min`, or cannot be measured |
| IR543 | A more contrast side that sets something other than a colour or a line width |
| IR544 | A more contrast side that draws a line thinner |
| IR545 | A more contrast side that brings a pair closer than it is without the side |
| IR546 | A dark more contrast side of a brand with no dark side |
| IR547 | Warning. A dark side does not say what a large fill is, such as `--inverse-panel`, and it comes out light |
| IR530 | Warning. A step a site added in its own `brands/scales.json` that no page, composition or block uses, so changing its setting changes nothing. The product's own steps are never warned about |

## The settings, by purpose

These are the groups the reference uses. Every setting is in [brand settings](reference/brand-settings.md) with each sample brand's value.

| Group | Settings | What they decide |
|---|---|---|
| Colour | `--color-surface`, `--color-text`, `--color-muted`, `--color-line`, `--color-action`, `--color-danger` | The page's background, body text, quieter text, lines, the action colour (ticks, sliders, bars, dots) and error text |
| More tones and surfaces | `--color-secondary`, `--color-accent`, `--color-action-hover`, `--color-raised`, `--color-overlay`, `--color-line-strong` | Secondary words (between body and muted), a second accent beside the action colour, the action colour under a pointer (a switch that is on), the fill of a raised surface (a card), the fill of an overlay (a menu, a popover, a dialog, a drawer), and a strong edge (a field under a pointer). Every tone is held readable on the page, a field, a raised surface and an overlay (4.5), and the strong edge must be seen (3.0) |
| Letters of small words | `--small-tracking` | The space added between the letters of every word drawn small, in em or 0, such as 0.01em. A `tracking` step on one use wins. Buttons, tabs, headings and code keep their own. Optional: unset, small words are spaced as the words round them |
| Small words | `--small-leading` | The line height of field labels, hints, errors, reasons and button words, as a plain number of 1 or more, such as 1.43 for a 20px line of 14px words. Optional: unset, they keep the page's line height |
| Colour scheme | `--color-scheme` | `light` or `dark`. The browser draws its own parts (date picker icons, player controls, scrollbars) in it |
| Type | `--font-heading`, `--font-body`, `--heading-weight`, `--heading-style`, `--heading-case`, `--heading-tracking`, `--heading-size` | The fonts and how headings are set. Fonts are a stack of names. A brand picks a registered font by putting its family first. See [Fonts](#fonts) |
| Shape | `--radius-control`, `--radius-card`, `--radius-avatar` | Corner roundness of controls, cards and avatars. `9999px` makes an avatar round. A card with `padding: 0` clips what it holds to `--radius-card`, unless it is a `bare` card, which draws nothing |
| Cards | `--card-border-width`, `--card-top-width`, `--card-top-color`, `--card-shadow` | The edge, a coloured band along a card's top, and its shadow |
| Buttons | `--button-surface`, `--button-text`, `--button-border-width`, `--button-border-color`, `--button-shadow`, `--button-case`, `--button-tracking`, `--button-weight`, `--button-size`, `--button-leading` | A button's fill, label, edge and type. The edge is held at 3 to 1 on the page. Where it is `transparent`, the fill must be solid and is held in its place. `--button-fill-box: border-box` runs the fill under the edge, and a half clear edge is then measured over the fill. `--button-open-look` (`hover` or `press`) is the look a button holds while its menu, popover or panel is open |
| Fields and ticks | `--field-surface`, `--field-line`, `--field-border-width`, `--pick-surface`, `--pick-line`, `--tier-border-width`, `--rule-width` | Text fields, the box of a checkbox, radio or switch, the edge round a plain card or group of fields and a spinner's ring, and ruled lines |
| Chosen controls | `--chosen-surface`, `--chosen-text`, `--chosen-line`, `--chosen-weight` | A pressed toggle button, the chosen segment of a row and a picked card. Optional. Unset, they take the tick box's surface and edge and keep the words' colours. See [Chosen controls](#chosen-controls) |
| Resting toggle fill and reason place | `--toggle-surface`, `--reason-place` | The fill of a toggle button that is not pressed, and where a disabled button says why. Optional. See [Chosen controls](#chosen-controls) and Disabled |
| Badges, marks, avatars, quotes | `--badge-*`, `--mark-surface`, `--mark-text`, `--avatar-surface`, `--avatar-text`, `--quote-style` | Small labels, highlighted words, initials and quoted words (`normal` or `italic`) |
| Overlays | `--dialog-backdrop`, `--dialog-backdrop-cover`, `--tip-surface`, `--tip-text`, `--overlay-shadow`, `--highlight-surface` | What dims the page behind a dialog and how much, a tooltip, the shadow under a floating panel, and the fill behind a hovered or active row |
| Motion | `--motion-quick`, `--motion-steady`, `--motion-ease`, `--motion-rise`, `--motion-wait` | See below |
| Optional | `--card-border-image`, `--title-fill`, `--title-fill-ink`, `--display-size`, `--heading-stretch`, `--text-lede`, `--text-title`, `--text-figure`, `--weight-regular`, `--weight-medium`, `--weight-semibold`, `--weight-bold`, `--weight-heavy`, `--font-display`, `--ratio-cap` | See below |
| Space | `--space-1` to `--space-8`, and `--space-1-5`, `--space-2-5`, `--space-3-5`, `--space-4-5` | The steps of the space scale. Optional, with defaults; each in-between step is half way between its neighbours. See [Scales](#scales) |
| Link line | `--link-underline-offset`, `--link-line-width`, `--link-line-colour` | How far below its words the line under a link is drawn, how thick it is (the brand's rule width, or `auto` or `from-font` to leave it to the typeface), and its colour, on `link`, `outside-link` and links in rich text. Optional. The colour is `currentColor`, the colour of the words, unless the brand sets one. A colour of its own must be seen (3) on every surface words are read on, because the line is what sets a link apart from the words round it (IR505). In a dark area, on a chosen card and on paper the line follows the words. A link in a navigation takes `--nav-link-line-colour` |
| Placeholder | `--placeholder-height` | How tall a placeholder with `shape: row` is. The default is the row height |
| Tap size and type sizes | `--tap-min`, `--tap-compact`, `--tap-roomy`, `--text-small`, `--text-body` | The least size of anything pressed, the two steps of the tap scale for one use that needs another size, and the small and body steps of the size scale. Optional, with defaults (44px, 32px, 56px, 13px, 15px), and held by floors. See below |
| Row, tab, symbol and tooltip sizes | `--row-height`, `--tab-height`, `--tab-weight`, `--tab-weight-selected`, `--tab-selected-text`, `--icon-size`, `--tip-size`, `--tip-radius`, `--tip-padding-inline`, `--tip-padding-block` | The least height of a row of links or choices (a menu item, a nav link, a crumb, a page number) and of a tab, the weight of a tab's words and of the chosen tab's and the colour of its words (held readable by a floor), the size of a symbol when its use names no step of the icon scale, and a tooltip's words, corners and the room round them. Optional: a brand may set its own. The defaults are 2.25rem, the row height, 500, 600, 20px, the body size, the control radius, space step 2 and space step 1. A row and a tab may not be under 24px, nor a tooltip's words under 12px (IR512, unless the site allows [small words](#words-under-12px)). One use names another size or colour of a symbol with `iconsize` and `icontone` on the icon, and a button's words take a `weight` and a `tone` step |
| Shared | `--space-0`, `--font-code`, `--icon-line`, `--avatar-size`, `--dot-size`, `--text-area-min`, `--scroll-max` | The same in every brand. They live in the base's `shared.css`; a definition's own `brands/shared.css` adds to them |
| Framed icon | `--icon-frame-size` | How wide and tall the soft square or circle round a framed icon is. Optional: the default is 3rem |
| Shared control sizes | `--group-label-height`, `--badge-height`, `--tag-height`, `--text-badge`, `--badge-icon-size`, `--meter-height` | A sidebar group label, a badge, a tag (its own height, so a 20px count and a 32px chip can sit in one brand), its words and its icon, and a progress bar or meter. The same in every brand. They live in `brands/shared.css` |
| Button and field sizes | `--button-height`, `--button-padding-block`, `--button-padding-inline`, `--button-padding-inline-compact`, `--field-height` | How tall a button is and the room round its words, and how tall a field is, each apart from the tap size, so a brand can draw 32px buttons beside 56px fields (#228). Optional: the heights default to the tap size, and the padding to space steps 2, 4 and 3. The heights may not be under 24px (IR512). A use given a `tap` step takes that step's size, for a button or a field as for anything pressed |
| Tick, switch and slider sizes | `--tick-size`, `--switch-width`, `--switch-height`, `--switch-thumb`, `--slider-track`, `--slider-thumb` | The box of a checkbox or radio, a switch's track and knob, and a slider's track and thumb. Optional, with the sizes they always had (20px, 2.75rem by 1.5rem, a knob 2px inside the track, 6px and 20px). A knob larger than the track hangs over it, and the switch grows to hold it (#244). Each sits in a row that keeps the tap height, so the target stays as large (#228) |
| Switch knob, halo and tip arrow | `--switch-thumb-shadow`, `--switch-thumb-on`, `--switch-track-on-mix`, `--halo-size`, `--halo-tint`, `--tip-arrow-size` | A shadow under a switch's knob, the knob's colour when on, how much of the action colour the on track is drawn in, a circle round a checkbox, a radio and a switch's knob on hover and focus, and the size of a tooltip's arrow. All optional: no shadow, the surface colour, the full action colour, no halo and no arrow. The focus ring is drawn as well as the halo (#244, #245, #246) |
| Bare symbol wash | `--symbol-hover-wash` | How much of its own colour a button drawn as its symbol alone (a `button` with `iconframe: square` and the `text` emphasis, such as a close button) takes as a wash under a pointer. Optional: the default is 12% (#291) |
| Press wash | `--press-wash` | How much of its own words' colour a button takes where it is pressed, spreading from the point that was pressed. Optional: 0%, which draws none. The words are held readable on it (IR505, IR528), so a brand's strongest fill sets how much it can take: about 8% in the sample's brand A. A key spreads it from the middle. Nothing spreads for a person who asked for less motion, or on a tab, a segment or a row of a list |
| Slider thumb ring | `--slider-thumb-ring`, `--slider-thumb-ring-width` | The colour and width of the ring round a slider's thumb. Optional: the action colour and the tier edge width, as before. The ring is inside the thumb, so the thumb keeps its size, and it is never drawn under 1px. It must be seen on the page (3) |
| An edge in the tone | `--edge-tone` | The `tone` step of the edge scale: `outline: tone` draws the edge in the colour of the block's own words, and a button that also names a `tone` draws it in that tone, under a pointer too. Optional: `currentColor`. Under a pointer the label still takes the brand's hover words |
| Shadows | `--shadow-none`, `--shadow-low`, `--shadow-raised`, `--shadow-floating`, `--shadow-top` | The shadow scale ([0024](decisions/0024-per-use-looks-are-named-steps.md), #235): how high a surface sits. A card, a button or a window takes `"shadow": "<step>"` on one use. Left out, it draws its brand's per-part shadow (`--card-shadow`, `--button-shadow`, `--overlay-shadow`), and each of those may point at a step, such as `var(--shadow-low)`. A site may add steps in its own `brands/scales.json` |
| Page backdrop | `--page-backdrop-1` to `--page-backdrop-3`, each with `-at` and `-size` | Up to three soft glows the page frame draws behind everything. Optional, off by default. See [Page backdrop](#page-backdrop) |
| Panel widths | `--term-width`, `--menu-width-min`, `--menu-list-width-min`, `--drawer-width`, `--overlay-width-max`, `--tip-width-max`, `--list-height-max`, `--sidebar-width`, `--side-column-width`, `--side-item-room`, `--side-item-room-block`, `--side-item-gap` | The names column of a list of terms, the least width of a menu, a drawer's width, the widest a popover grows, the widest a tooltip's note grows before it wraps, the tallest a list of choices grows before it scrolls, and an open sidebar's width. `--side-column-width` is the side column of `columns` with `side:rest`, such as a list beside a side bar, and is `--sidebar-width` unless a brand sets it. `--side-item-room` is the room at the start and end inside a link and a group heading of a `region` with `look: side`, step 2 of the space scale unless a brand sets it. `--side-item-gap` is the room between the icon and the words of such a link, step 2 too. Optional: a brand may set its own, and the default is the size the blocks always had |
| Table and grid | `--table-head-height`, `--table-head-padding-block`, `--table-cell-padding-block`, `--table-cell-padding-inline`, `--table-head-size`, `--table-head-align`, `--table-body-align`, `--table-numbers`, `--table-leading`, `--table-last-rule-width`, `--table-head-line-width`, `--grid-head-mark-height`, `--grid-padding-inline`, `--grid-head-height`, `--grid-row-height` | The height of a table's header row and the room above and below what is in it (a head holding a 36px button is 53px tall until the brand sets `--table-head-padding-block: 0px` and `--table-head-height: 40px`), the room above and below a cell and at its sides, the size of a header's words, its line height, the rule under the last row, how thick the line under the heads is, where the words sit across a header and a cell (bottom and top), whether the digits of number columns are one width (`tabular-nums`) or `normal`, the height of the mark between a grid's header cells, and the room, header height and row height of a table drawn as a grid (`look: grid`). Optional: the default is the size the table always had |
| Disclosure | `--disclosure-size`, `--disclosure-weight`, `--disclosure-leading`, `--disclosure-tracking`, `--disclosure-padding-block`, `--disclosure-padding-inline`, `--disclosure-padding-end`, `--disclosure-body-start`, `--disclosure-body-inline`, `--disclosure-icon-tone`, `--disclosure-arrow-align`, `--disclosure-surface`, `--disclosure-shadow`, `--disclosure-radius`, `--disclosure-join-width`, `--disclosure-rule-width`, `--disclosure-last-rule-width` | How a disclosure and a stack of them look: the words, the room, the arrow, and a raised look (a surface, a shadow, round outer corners and a thin joining rule, with the rules set to 0px). A page varies only whether one is open and its group, as a tab's look is the brand's too (0059). Optional: the default is the look it always had. The arrow follows the words (currentColor) unless a brand sets a colour, and the words must read (4.5) on the surface |
| Small parts | `--avatar-border-width`, `--disclosure-summary-height`, `--text-tag`, `--button-size-compact` | An avatar's edge, the least height of a disclosure's summary (not under 24px), the size of a tag's words (not under 12px) and of a compact button's words (not under 12px). Optional: the default is what the block always had |

Two looks of a field are settings, not a new block. A filled field is `--field-surface` set to a tint. A field with only a line under it is `--field-border-width: 0 0 1px 0`, and a label inside still starts where the words do. The line is `--field-line`, which the check holds at 3 to 1 against the field (IR505). How tall a progress bar or a meter is comes from `--meter-height`.

One field may differ from the rest with its own `look`: `outlined`, `filled` or `underlined`, on `text-field`, `text-area`, `number-field`, `date-field`, `time-field` and `select`. Filled takes `--field-filled-surface`, a light tint by default, with a line under it. Every floor a field is held to holds on each look a page draws (IR505). Unset, the brand draws the field. `text-field`, `text-area` and `select` may also be `bare`, with no edge and no fill at rest. A field to type in then needs a `placeholder`, so an empty one can be seen ([0117](decisions/0117-looks-of-a-field-with-less-drawn.md)).

`--tap-min` is the least size of anything pressed. Each brand picks its own, at 24px or more: 24 by 24 CSS px is the WCAG 2.2 AA floor (2.5.8). The sample keeps 2.75rem (44px), the AAA size, in every brand. The check refuses a brand under 24px (IR512), and the WCAG gate measures every target at the brand's own size and again at 24px, where a smaller target passes only by the spacing exception ([0029](decisions/0029-tap-targets-the-aa-floor-and-a-brand-choice.md)).

**Two button looks for one use.** `dashed: true` draws a second button's edge dashed, at least `--rule-width` thick, for an action such as adding another item. `padded: true` gives a `text` button the room the brand's buttons have (`--button-padding-inline` and `--button-padding-block`, and the button height), so a button drawn as a link lines up with the buttons beside it. A variant may name either.

#### A tap size for one use

The brand's `--tap-min` is the common case. When one use of a pressed block needs another size, such as a row of small buttons in a dense table or one large button a person must not miss, that use names a step of the `tap` scale, written on the use in the page, composition or block JSON:

```json
{ "button": { "tap": "roomy", "label": "@content.samples.button" } }
```

- **The steps** are `compact` and `roomy`. Each reads a brand setting, `--tap-compact` and `--tap-roomy` (optional, 2rem and 3.5rem by default, which are 32px and 56px), so each brand gives each step its own value.
- **The floor holds for every step.** No step may be under 24px in any brand, and a step must be written in px or rem, or as `clamp()` whose first value is one, so the check can read it (IR512, the same rule as `--tap-min`). Roomy may not be smaller than compact (IR510). A brand that leaves a step out is refused (IR501).
- **Only a step.** A use that names a step not on the scale is refused (IR105), and a typed-in size such as `48px` is refused with the steps in the fix (IR125).
- **Unset, nothing changes.** A use with no `tap` reads the brand's `--tap-min`, as before.
- **Which blocks take it.** Every block that is pressed: button, toggle-button, link, outside-link, skip-link, disclosure, text-field, select, text-area, number-field, date-field, time-field, file-field, colour-field, slider, checkbox, radio, combobox, segmented, tabs, menu, pagination, lightbox and tag. On a block made of others (tabs, menu, segmented, pagination, combobox) the step reaches every control inside it that reads the tap size. The composed ones pass it to the atom that holds the controls: `list` and `row` take `tap` too.
- **A link or a text button as short as its words.** `reach: words` on `link`, `outside-link` and a `button` with the text emphasis takes the tap height away, so a name in a long table does not make its row taller. It goes under 24px only by the spacing exception of WCAG 2.2 (2.5.8): a 24px circle round it touches no other target. The WCAG gate measures that. It is refused together with `tap` (IR136).
- **A control inside a composition.** Some blocks hold a control of their own beside what the page puts in them: the close button of a dialog or a drawer, the menu button of a navbar and the fold button of a sidebar, the move buttons of a sortable list, the button of a popover. A `tap` on the whole block would reach the page's own controls inside it too, so each of these offers a setting named for its control, with the same steps: `closetap` on dialog and drawer, `toggletap` on navbar and sidebar, `movetap` on sortable-list, `buttontap` on popover. Each is a composition that binds that setting to its button's `tap`, so it sets that control alone. Blocks with no page controls inside take `tap` itself: lightbox (its open and close buttons, a composition that binds `tap` to both) and tag (its remove button). A use may also set the tap step of any part a composition names with a handle, as `<handle>.tap`, such as `choice.tap: "roomy"` on a select-field ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)), unless the application owner locked it. So no site needs host CSS such as `ir-dialog ir-close-button { --tap-min: ... }`.
- **How it is drawn.** The step is a class on the block, `.ir-tap-roomy{--tap-min:var(--tap-roomy)}`, so everything the block draws that reads `--tap-min` takes the step. `density` still sets how tall a control is drawn; `tap` sets the least size of the target.
- **Not both on one use.** `density` and `tap` both set a least height on the same control, so with both the order of the CSS would decide which one shows. Each card that takes both has a `together` rule saying they fight, so the check refuses a use that sets both (IR136): pick one.

**Write sizes in rem.** Words, the room between things and the sizes of controls, icons and marks are in rem, so a person who sets larger words in their browser gets larger words, and the room to go with them. 16px is 1rem, so 15px is 0.9375rem. Keep px for lines, edges, focus rings, corners, shadows, blur and small motion ([0303](decisions/0303-a-brands-sizes-are-in-rem.md)).

Every type step is a brand setting ([0030](decisions/0030-brands-set-their-own-type-sizes.md)). The floors: body text is at least 14px and small text at least 12px (IR512, and see [words under 12px](#words-under-12px)), the steps never shrink as they go up, so no step is under small (IR510), and every text colour is readable at 4.5 to 1 at every size (IR505), with no lower bar for large text. Write a floored size in px or rem, or as `clamp()` whose first value is one, so the check can read it.

### Words under 12px

Words under 12px are refused (IR512), so a typing slip fails. A site that wants a few smaller words says so in its own `inregister.json`, with a reason ([0082](decisions/0082-a-site-may-choose-words-under-12px.md)):

```json
"smallWords": { "least": "0.625rem", "reason": "Second lines on a dense screen." }
```

The check then warns (IR526) once for each brand and setting under 12px, and refuses nothing for it. Under `least` is still an error. Body text (14px), target sizes and contrast do not move.

Small words are hard to read for many people. Keep them for second lines and labels, never for words a person must read to finish a task. Check the page zoomed to 200% and with wider text spacing.

To have 10px, 11px and 12px words together, keep `small` at 12px and add steps under it. In the site's `brands/scales.json`:

```json
{ "scales": { "size": { "steps": ["micro", "mini"], "before": { "micro": "small", "mini": "small" } } } }
```

In every brand file:

```css
--text-micro: 0.625rem;
--text-mini: 0.6875rem;
--text-small: 0.75rem;
```

A `text` or a `badge` then takes `size: micro`. A table cell holds its own blocks, so give the `text` in the cell the size. A badge, a tag or a tooltip's words are also brand settings of their own (`--text-badge`, `--text-tag`, `--tip-size`), for every use at once.

`register` does not write `inregister.json`, so the allowance is made in the files and not through the door.

### Scales

A page never types a size or a colour. When one use of a block needs its own look, it names a **step** on a scale: `gap: 4`, not `gap: 20px`. The steps are the same in every brand, and each brand gives every step its own value. `brands/scales.json` lists the scales, and each says what its steps take ([the definition format](definition-format.md#what-a-scales-steps-take)):

| Scale | Steps | Each step reads | Used by |
|---|---|---|---|
| `space` | `0` to `8`, with `1-5`, `2-5`, `3-5` and `4-5` between | `--space-0` to `--space-8`, `--space-1-5`, `--space-2-5`, `--space-3-5`, `--space-4-5` | `gapinline` and `gapblock` on row and columns, the room across and the room down, each beating `gap`. `gap`, `padding`, `paddinginline` and `paddingblock` (also `paddingend` and `paddingstart`, the room below and above the part of a disclosure that opens, and the `gap` of a list and of a button's icon and words) (a setting is one word on a card, as `captionslabel` is) on stack, row, columns, masonry, container, card, region, brand-section and field-group, and the `size` of a spacer (a step, or `fill`) |

| `size` | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | `--text-small`, `--text-body`, `--text-lede`, `--text-title`, `--heading-size`, `--display-size`, `--text-figure` | `size` on text, rich-text, list, heading, amount, date-time, quote, button, link and field-label. `figure` is for large numbers such as scores |
| `weight` | `regular`, `medium`, `semibold`, `bold`, `heavy` | `--weight-regular`, `--weight-medium`, `--weight-semibold`, `--weight-bold`, `--weight-heavy` | `weight` on the same blocks. A brand's font must have a face at each weight it sets |
| `face` | `body`, `heading`, `code`, `display` | `--font-body`, `--font-heading`, `--font-code`, `--font-display` | `face` on the same blocks, and on button. `--font-display` is optional and follows the heading face |
| `leading` | `tight`, `snug`, `normal`, `loose` | `--leading-tight`, `--leading-snug`, `--leading-normal`, `--leading-loose` | `leading` on text and heading: how far apart the lines are. Each is a plain number such as 1.5, so it follows the size of the words (IR516). Optional, with defaults; every sample brand sets them. A step set on one use wins over the block's own line height, for every rank of heading and for a lede, in every host: the release's `blocks.css` declares none of these names itself (#124) |
| `tracking` | `tight`, `normal`, `wide`, `wider` | `--tracking-tight`, `--tracking-normal`, `--tracking-wide`, `--tracking-wider` | `tracking` on text, heading, link and button: how far apart the letters are. Each is in em such as 0.05em, or 0 (IR516). Optional, with defaults; every sample brand sets them |
| `tone` | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1` to `data-8` | `--color-text`, `--color-muted`, `--color-secondary`, `--color-action`, `--color-accent`, `--color-danger`, `--color-success`, `--color-warning`, `--color-disabled`, `--data-1` to `--data-8` | `tone` on text, heading, amount, date-time, quote, link and field-label, on a divider (a solid line in the tone, such as a coloured rule under a title) and on a tag (its words and edge in the tone, with no fill, such as skill chips; a fill wins over a tone, since it brings its own words colour). Every tone must be readable on the page, on a field, on a raised surface and on an overlay (4.5), so a brand that breaks a floor is refused (IR505, IR511). A link keeps its underline whatever its tone (IR132). `outside-link` takes `tone` on its link look, never with `underline: none` or on the button look (IR136) |
| `emphasis` | `primary`, `secondary`, `quiet`, `danger`, `success`, `warning`, `text` | `--button-*`, `--button-secondary-*`, `--button-quiet-*`, `--button-danger-*`, `--button-success-*`, `--button-warning-*`, `--button-bare-*`, each with `-surface`, `-text` and `-border-color` | `emphasis` on button, icon-button, and outside-link drawn with `look: button` (the check refuses it on the link look, IR136). Each step's words must be readable on its fill (4.5), and the edge of the primary, secondary, danger, success and warning steps must show on the page (3). `success` is for an action that confirms or completes, `warning` for one that goes ahead despite a risk. Both are optional: they are filled with `--color-success` or `--color-warning`, with the page colour as their words. A quiet button has no edge or shadow, so its words mark it. A grey button, or one filled in any colour but the action colour, is `secondary` with `--button-secondary-surface` and an edge seen at 3 to 1, or, with no edge, `quiet` with `--button-quiet-surface` and `--button-quiet-hover-surface`, such as `#f4f4f5` and `#e4e4e7`. A `text` button is drawn as words alone: no edge, no shadow, no padding to its sides, only as wide as its words, and the full tap height, or at `density: compact` the brand's compact height and no taller, with no padding above and below. Its settings are named `--button-bare-*`, because `--button-text` is already the words of the primary button. They are optional and follow the page colour and the action colour. **Under a pointer and pressed**, every step has its own fill, words and edge too: `-hover-surface`, `-hover-text`, `-hover-border-color`, `-press-surface`, `-press-text` and `-press-border-color` (`--button-hover-surface`, `--button-secondary-hover-border-color`, and so on). They are optional: hover follows the look at rest and press follows hover, so a brand sets only what changes, such as a coloured edge on a secondary pill under a pointer. They are held as the look at rest is: the words readable on the fill (4.5) and the edge of a primary, secondary, danger, success or warning button seen on the page (3), in every brand (IR505, IR511). Hover is drawn only where a pointer can hover, and neither is drawn on a disabled or working button. Inside a strong or inverse band a primary button keeps its look at rest. In a band or an inverse panel see [a dark area](#a-dark-area) |
| `density` | `compact`, `regular`, `roomy` | `--control-height-compact`, `--control-height`, `--control-height-roomy` | `density` on button, toggle-button, text-field, select, row, tabs, segmented, and outside-link drawn with `look: button`, which then takes a button's height, room and size of words at that step. Compact may not be under 24px in any brand (IR512), and roomy (56px by default) is for a large button or field. A button at the compact step takes `--button-padding-inline-compact` to its sides. It took the place of the old `size: small` on a button, whose `size` is now the size of its words (0039) |
| `tap` | `compact`, `roomy` | `--tap-compact`, `--tap-roomy` | `tap` on every block that is pressed: the least size of its target for this one use. Unset, a block reads `--tap-min`, and a button or a field reads `--button-height` or `--field-height`; a step sets all three. No step under 24px in any brand (IR512). See [A tap size for one use](#a-tap-size-for-one-use) |
| `ratio` | `square`, `wide`, `classic`, `tall`, `portrait` | `--ratio-square` and the rest, width over height. Fixed by the product, in `shared.css` | `ratio` on image, video and ratio-box. A ratio box with `cap: screen` keeps the shape while it is held under `--ratio-cap` |
| `radius` | `none`, `control`, `card`, `round` | `--radius-none` (0), `--radius-control`, `--radius-card`, `--radius-avatar` | `round` on image, avatar, video and ratio-box. It is called `round` because `radius` is not a setting a person says |
| `media` | `icon`, `avatar`, `thumb`, `card`, `full` | `--icon-size`, `--avatar-size`, `--media-thumb`, `--media-card`, `--media-full` (100%) | `width` on image and avatar. It is called `width` because `size` already means the size of words |
| `frame` | `narrow`, `regular`, `wide`, `wider` | `--frame-narrow` to `--frame-wider`, shared defaults in `shared.css` (40rem, 64rem, 80rem, 96rem) | `frame` on container and columns: the widest it grows, so a page column can be the width a design measures. A brand may set its own. The steps must not shrink as they go up (IR510) |
| `maxwidth` | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | `--max-width-tiny` to `--max-width-full`, optional defaults (6rem and 11rem, or the narrow step where that is smaller, then 12rem, 20rem, 24rem, 100%) | `maxwidth` on text-field, select, number-field, date-field, time-field, file-field, text-area, slider, button and card: the widest it grows, so a field or a button placed alone need not stretch across its row (#228). Left out it takes the whole width, as it always has. The steps must not shrink as they go up (IR510) |
| `measure` | `narrow`, `regular`, `wide`, `none` | `--measure-narrow` to `--measure-none`, shared defaults (45ch, 70ch, 90ch, none) | `measure` on text: how long a line runs before it wraps. Left out it is `regular`, the 70 characters text always had |
| `column` | `narrow`, `regular`, `wide` | `--column-narrow` to `--column-wide`, shared defaults in `shared.css` (6rem, 9rem, 14rem) | `widths` on table: a list of steps, one for each column from the first, the width that column is drawn at. `fit` and `rest` may stand among them: no wider than what is in it, and no width of its own. The steps must not shrink as they go up (IR510) |
| `stagger` | `short`, `regular`, `long` | `--stagger-short` to `--stagger-long`, shared defaults (40ms, 80ms, 140ms) | `stagger` on a node with `each` and `enter`: how long each item waits after the one before it to arrive. It is motion, so it stops for a person who asked for less |
| `fill` | `data-1` to `data-8` | `--data-1` to `--data-8`, with `--data-1-text` to `--data-8-text` on each | `fill` on badge, tag, avatar, status-dot, meter, progress and a framed icon. A fill always brings its own text colour. A status dot's shape still says its state |
| `wash` | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1` to `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | `--wash-muted`, `--wash-danger`, `--wash-clear`, `--wash-action`, `--wash-success`, `--wash-warning`, `--wash-solid`, each with `-text`. Optional, with defaults | `wash` on badge, tag, button, toggle-button, stack, card, bar and a framed icon: a fill with its own words colour. `success` and `warning`, like `danger`, are a pale tint of the status colour with readable words: a tinted status `tag` or `badge` is `wash`, not `tone`. The brand may run `action` from one colour to another ([a gradient](#a-panel-filled-with-a-gradient)). A stack with `action` is a filled section, and what is in it takes the colour that reads on the fill ([0090](decisions/0090-a-section-filled-with-the-action-colour.md)), so a `tone` written there is not drawn and the check says so (IR533). On `stack`, words inside keep the page's colours under `danger`, `success`, `warning` and `muted`, unless it says `washwords`: then they take the wash's words colour, as under `action`. `solid` is the action colour kept flat where `action` runs to a second one, on a stack too. `scrim` is a see-through layer for [words over a picture](#words-over-a-picture). `info`, `pale` and `data-1` to `data-8` are pale tints of the muted, action and data colours ([0184](decisions/0184-sizes-windows-tabs-and-rings-by-named-steps.md)). `washedge` draws the edge that matches, `--wash-<step>-edge`, as wide as `--wash-edge-width` when the brand sets it. `faint` (`--wash-faint`, `--wash-faint-text`) is a very light tint that keeps the page's own words, muted words and tones, such as a side bar or a quiet panel ([0207](decisions/0207-fills-edges-and-words-on-a-fill.md)). Where it is drawn, or the brand sets it, those are held at 4.5 on it. `success-solid` to `secondary-solid` are full fills in the status, muted and secondary colours, for a solid chip, alert, count or button. Each has `-text`, held at 4.5. For a full data colour on a stack or a card, use `fill` |
| `extent` | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | `--extent-xs` to `--extent-full`, optional defaults from 2rem to 32rem, and 100%. A step may be a share, such as 50% | `boxwidth` and `boxheight` on card, image, avatar, scroll-box, placeholder, stack and row, `boxwidth` on a framed icon, and `leastwidth` on card and button: the size of that one box. A width is never more than the room there is. The height of a card, a stack or a row is the least it is |

A site adds a step to any scale here in `brands/scales.json`, and gives it a value in each brand. For one menu 220px wide: `{"scales": {"extent": {"steps": ["menu"], "after": {"menu": "xl"}}}}`, `--extent-menu: 13.75rem;`, and `"panel.boxwidth": "menu"` on that use. A `controlsize` step a site adds needs only `--controlsize-<step>`. Its words, mark, track, padding and symbol are the small step's until the brand says `--controlsize-text-<step>` and its neighbours.

A block's card says which scale a setting takes by writing `"gap?": "scale:space"`, the way an icon is `string:icon`. Written `"scale:space per screen"`, the setting also takes a step per screen, such as `"5 lg:6"` ([definition format](definition-format.md#screen-sizes-and-layout-widths)), and the brand stylesheet has a class for each step at each of Tailwind's screen sizes. Type takes one too: `"size": "small lg:body"` and `"leading": "normal lg:snug"` on text and headings. Each class reads the step's one brand setting, so a step's floor holds at every screen size. The loader turns that into the list of steps, so a card cannot invent step names of its own (IR126). A typed-in value is refused with the steps in the fix (IR125).

- **Brands choose values.** `--space-1` to `--space-8` are optional settings with defaults, so a brand may set its own. The steps must not shrink as they go up (IR510). `--space-0` is always none.
- **A customer may add a step.** Send it to the registry in `scales` ([the registry](registry.md#register)), or add it in the site's own `brands/scales.json`, for example `{ "scales": { "space": { "steps": [9] } } }`. Every brand must then set `--space-9` (IR501), and the web output writes its class. A step goes at the end of its scale unless the site places it with `after` or `before` (below), so on a scale whose steps must grow it must be at least as large as the step before it (IR510). `migrate capture` adds steps this way for every value a site uses that no step holds ([migrating](migrating.md#start-from-the-rendered-site)). A step a site adds that no page, composition or block then uses is a warning (IR530): a person who changes its setting would see nothing happen. Use it, or take it out of `brands/scales.json` and every brand. A step counts as used when a block is given it (in a step per screen too), when a block's code names its class, or when a brand setting reads its setting.
  - **In the middle of a scale.** A step goes on the end unless the site says where. A value measured between two steps, such as a 17px font between body (15px) and lede, is placed with `after`, naming the step it comes straight after:

    ```json
    { "scales": { "size": { "steps": ["body-plus"], "after": { "body-plus": "body" } } } }
    ```

    The scale is then `small`, `body`, `body-plus`, `lede` and the rest, and every brand sets `--text-body-plus`. A scale that must grow still grows: the check holds the new step to the step before it and the step after it, in every brand (IR510), so 14px or 40px is refused there. Name the step after the one it follows, such as `body-plus` or, for space, `4-half`, so the name says where it sits. Two steps placed after the same step keep the order they are written in, and a step may be placed after one the site added. A product step keeps its place: `after` may only place the site's own steps, and only after a step the scale has. Anything else is said when the definition is read (IR100), and the step goes on the end.
  - **What the order check reads.** A step in px or rem, a `calc()` that multiplies one by a number (`--text-lede` is `calc(var(--text-body) * 1.35)` by default), one half way between two (`--space-2-5` is, by default), or the `min()` or `max()` of these, is put in order. A step it cannot read, such as a `clamp()`, is skipped, and the next step is held to the last one it could read.
- **Old names.** The old lists (`gap: small | regular | large`) are steps now. `bun run format definition` rewrites them. They warn for one release (IR131), then the check refuses them.
- **The data palette.** `data-1` to `data-8` are eight colours for charts, labels and per-user colour. As a fill (`fill: data-3`) each is always allowed, and its text colour (`--data-3-text`) must reach 4.5 on it, while the fill itself must reach 3.0 on the page. As words (`tone: data-3`) a data colour is allowed only where it reaches 4.5 on the page, on a field, on a raised surface and on an overlay in every brand (IR513). The sample brands keep two mid-tone data colours that are fill-only on purpose. `success` and `warning` reach 4.5 and `disabled` reaches 3.0, on the page, on a field, on a raised surface and on an overlay.
- **A pale data colour.** A light yellow such as `#FFD666` is refused on a white page: a bar or a dot may be the only mark, so it needs 3.0 (IR505). Set `--data-2` to a darker step of the same hue. An outline does not lower the floor. Where the pale colour should stay, draw a label with a `wash` and `outline: strong` for its edge: give a wash setting that colour, such as `--wash-warning` (it then colours every warning wash of the brand), which is held only to its words. A chart still needs the darker step.
- **A colour per person.** The helper `tone-for` turns a stable id (a person, a team) into a data step: `{ "@person.id": "tone-for" }` bound to `fill`. The same id gets the same step in every brand and on every platform. Bound to `tone` as words, all eight data colours must read as words (IR513). A plain bound string is not a step and is refused.
- **What happens to words is not a look.** `align` (`start`, `center`, `end`), `clamp` (1 to 6 lines), `truncate` (one line) and `numbers` (`tabular` or `proportional`) are fixed lists on the card. They take no scale. A heading, field label, field hint, field error, alert, dialog or drawer never takes `clamp` or `truncate`, because its full words must be read (IR129). An amount lines its numbers up unless asked not to.
- **Case is not a look either.** `case` (`none`, `upper`, `lower`, `title`) on text, heading, link and button is a fixed list. It changes only how the letters are drawn: the words in the content stay as written, and a screen reader reads them as written. Without it, a heading takes its rank's case and a button the brand's button case.
- **Each heading rank may have its own case and letter spacing.** `--heading-1-case` to `--heading-4-case` and `--heading-1-tracking` to `--heading-4-tracking` are optional. Each follows `--heading-case` or `--heading-tracking` unless a brand sets it, so a brand can draw rank 4 headings as small capitals with wide letters and leave the others alone.
- **A button's `size` is the size of its words.** It used to be the button's density, and `density` took its place (0024). `size: small` is now small words; `size: regular`, which is no size step, still warns that it is now `density: regular` (IR131), and the formatter rewrites it.
- **Settings that go together.** A card may say which of its settings need another, or fight with one, on one use (`together`). An icon place with no icon, emphasis on a link drawn as a link, or the action colour on a link drawn as a button is refused (IR136). The block reference lists each block's rules.
- **A heading's rank is not its look.** `rank` says where the heading sits in the outline. `size`, `leading`, `weight`, `face`, `tracking` and `case` say how it looks, so a rank 1 heading may be drawn at body size and still be the page's real `h1`.
- **Old names.** Text `tone: body` is now `tone: text`, and a heading's `display: true` is now `size: display`. The formatter rewrites both.
- **Stacking.** The order is fixed by the product, not by a brand: the page, then sticky bars, badges, drawers, dialogs and toasts (`ir-layer-*` in `styles.css`). It is never a setting or a number on a page, because a brand that could reorder it would put a dialog behind a bar. A `bar` tells the page how much room it takes, so a focused control is never hidden under it (WCAG 2.4.11).
- **Sheets.** A drawer with `side: bottom` or `side: top` may grow only as tall as `--sheet-max` (optional, 80dvh by default).
- **Disabled.** A control with `disabled` stays in the Tab order and says `aria-disabled`. It ignores presses and typing, and shows its `reason` beside it, tied to it for a screen reader. A button drawn as its icon alone shows it in a box on focus, under a pointer or on a touch press ([0103](decisions/0103-where-a-disabled-buttons-reason-shows.md)). It takes `--color-disabled` with a dashed edge, so it does not rest on colour (IR215 asks for the reason). A button or toggle button says it below. With `--reason-place: beside` it says it beside itself where the line has room, and below otherwise; the button is then as wide as its words. A `checkbox`, `radio` or `switch` then says it after its words, and a typed field after its box, which keeps at least the width of the brand's narrow step. A `select`, a `text-field` that opens a list or holds its label, and a card radio say it below.
- **Output.** The web stylesheet has a class for each step (`.ir-gap-4{gap:var(--space-4)}`). The phone outputs get each scale as a typed list: `swift/Scales.swift`, `maui/Scales.cs` and `laravel/Scales.php`.

### A mark on a required field

`--required-mark: asterisk` draws an asterisk after the label of a required field. `asterisk-danger` draws it in the danger colour, and `none`, the default, draws nothing. It shows on a `text-field`, a `select` with its label inside, a `checkbox`, and a `field-label` with `required`. A screen reader does not read it: it hears the field as required. Anything else is IR532.

### Optional settings

Every setting the product reads says what it takes, and a value of another kind is refused (IR536): a setting every brand sets says it in the base's `brands/kinds.json` ([the definition format](definition-format.md#the-settings-every-brand-sets)).

`brands/optional.json` lists settings a brand may leave out. Each has a purpose, a default and a kind, and a brand that leaves one out takes the value written in `brands/shared.css`, or the default when the shared file has none, so every brand still ends up with the same list. A brand's own value wins. A value of another kind, or past a setting's least or most, is refused (IR536). A length typed between two of a setting's steps, such as `2.3rem` where the steps are 2px, is a warning that names the steps either side (IR548, [0138](decisions/0138-brand-lengths-on-steps.md)); one that points at a setting is held where that setting is written. Refused too is a setting with no kind (IR537), see [0129](decisions/0129-every-optional-brand-setting-says-its-kind.md). The shared value is copied into each brand, so `var(--color-text)` there is each brand's own text colour. A change to it reaches every brand that does not write the setting, and `null` goes back to the default. A setting that should leave the words as the page gives them (`--body-leading`, `--body-tracking`, `--tab-leading`, `--disclosure-weight`, `--disclosure-leading`, `--disclosure-tracking`) has the default `initial`: it is unset in every brand, so a brand section inside another does not take the outer brand's value, and the block that reads it carries its own fallback (`var(--body-leading, inherit)`).

| Setting | Default | What it does |
|---|---|---|
| `--card-border-image` | `none` | A registered image drawn in a card's border, by name, then how it is cut, such as `frame 30 stretch`. The border widths say how thick |
| `--title-fill` | `none` | A gradient drawn inside the letters of the page's own title (the rank 1 heading) |
| `--title-fill-ink` | `currentColor` | The colour of the title's letters over the fill. Set it to `transparent` so a gradient shows |
| `--display-wrap` | `balance` | How the lines of a heading at display size break: `balance` makes them about as long as each other, `wrap` fills each before the next |
| `--display-size` | `calc(var(--heading-size) * 2.2)` | The size of a heading set at display size. May follow the screen, such as `clamp(2.75rem, 7.5vw, 6.5rem)` |
| `--heading-stretch` | `normal` | How wide or narrow the heading typeface is drawn, for a typeface that has a width to set, such as `75%` |
| `--text-lede` | `calc(var(--text-body) * 1.35)` | The size of text set as a lede: the opening lines of a page or a section |
| `--ratio-cap` | `100vh` | How much of the screen height a ratio box or video set to `cap: screen` may take, such as `70vh`. It keeps its shape, so it gets narrower |
| `--section-gap`, `--section-heading-gap` | `var(--space-6)`, `var(--space-3)` | The section rhythm: the room between the sections of a stack with `"look": "sections"`, and the room after a heading in it. A page that uses the look needs no spacers between its parts. A run of spacers is a warning (IR179) |
| `--motion-quick`, `--motion-steady`, `--motion-ease`, `--motion-rise`, `--motion-wait` | see below | Motion |

The three sample brands each set their own motion values. Where the title's letters are see-through, each colour of `--title-fill` must reach 3 to 1 on the page (IR505).

### One part with a look of its own

Some settings drive several parts. Each of these gives one part its own, and is optional. Unset, the part is drawn from the setting that drove it, so no brand changes look.

| To give | Set | Unset | Held readable |
|---|---|---|---|
| The chosen tab a fill, apart from menu rows and links (`--highlight-surface`) | `--tab-selected-surface`, with `--tab-selected-text` | The highlight in pills, the page's surface in a track, none when underlined | The tab's words (4.5) |
| The chosen tab of an underlined row a fill and words apart from pills and a track, such as none beside filled pills ([0116](decisions/0116-an-underlined-row-of-tabs-and-a-solid-fill-have-settings-of-their-own.md)) | `--tab-underline-surface: transparent`, with `--tab-underline-text` | `--tab-selected-surface` and `--tab-selected-text` | The tab's words (4.5) |
| Buttons and toggle buttons a corner apart from fields (`--radius-control`) and cards (`--radius-card`) | `--radius-button` | `--radius-control` | |
| A table's column headers a fill | `--table-head-surface` | No fill | Words, quieter words, links (4.5) |
| A card an edge of its own at rest, apart from other lines (`--color-line`) | `--card-line` | `--color-line` | |
| A card that reacts a fill under a pointer | `--card-hover-surface` | No change | Words, quieter, secondary, action and accent words (4.5) |

A card that is a link, with no edge until a pointer is on it, is a card with `react: lift` and:

```css
--card-line: transparent;
--card-top-color: transparent;
--card-hover-line: var(--color-line);
--card-hover-surface: #f4f5f7;
--card-hover-shadow: none;
--card-hover-lift: 0px;
```

A transparent edge keeps its width, so nothing moves.

**A quiet button on a card and on the page.** One value serves both: set `--button-quiet-surface: transparent` (and `--button-quiet-border-color: transparent` if it draws an edge), and the button takes the surface it is on. It is refused only where a page draws a quiet button inside an inverse panel or an action-filled section and its words could not be read there (IR528).

**Footer links and menu rows** keep `--highlight-surface`. A footer drawn as a bar has `--footer-surface`, and a link in a navigation has `--nav-link-hover-surface`.

A brand value may not write a gradient (IR514). The product draws two from a brand's parts: the [page backdrop](#page-backdrop) glows, and the action wash from one colour to another.

### A panel filled with a gradient

A stack with `"wash": "action"` is one flat colour. Give the brand a second colour and it runs from one to the other ([0111](decisions/0111-the-action-wash-may-run-to-a-second-colour.md)). This is the hero panel, the summary tile and the side of a sign-in page.

| Setting | What it decides | Default |
|---|---|---|
| `--wash-action-end` | The colour the wash runs to. Solid | unset, so the wash is flat |
| `--wash-action-direction` | `to bottom`, `to right`, `to bottom right` or `to bottom left` (IR534) | `to bottom` |

```css
--wash-action: #123a63;
--wash-action-text: #ffffff;
--wash-action-end: #1a1a2e;
--wash-action-direction: to bottom right;
```

The words must reach 4.5 at both ends and everywhere between, so the check measures the whole way and names the worst point (IR505). A field or a menu inside takes the first colour, solid. Forced colours and paper draw the wash flat. Everything else with `"wash": "action"`, such as a badge or a button, is drawn the same way. For a small part that stays flat beside it, such as an icon's tile, write `"wash": "solid"`.

### A tick in a tone

`checkbox`, `radio` and `switch` take `tone` for the box or the track. The mark or knob in it is the page's colour, and the check holds the tone at 3 to 1 on everything the control can stand on: the page, field, raised and overlay surfaces, the pale washes of a stack, `--footer-surface`, `--disclosure-surface`, `--table-head-surface`, a table's tinted rows, `--card-hover-surface`, `--halo-tint`, a picked card's fill and the data fill of a tag that holds it (IR505). A data colour rarely reads on a data fill, so keep a tone off a tick in a filled tag.

On an inverse panel, a filled stack or a band the tick takes the area's words, or the tone the area points at, so a data colour or the disabled grey is not drawn there (IR533 says so for a data colour in a filled stack). Off, a tick is drawn as it always is.

### Chosen controls

`--pick-surface` and `--pick-line` are the box of a tick: its fill and its outline. A chosen control takes them too, until a brand gives it colours of its own.

| Setting | What it colours | Unset |
|---|---|---|
| `--chosen-surface` | The fill of a pressed toggle button, the chosen segment of a row (`look: "segments"`, radios or toggle buttons) and a picked card | `--pick-surface` |
| `--chosen-text` | The words and icons on them, and a focus ring drawn inside a chosen segment | The colours they have |
| `--chosen-line` | Their edge | `--pick-line` |
| `--chosen-weight` | The weight of the words of a chosen segment, a pressed toggle button and a picked day | 700 for a segment and a day; `--button-weight` for a toggle button on its own |

A chosen control is also marked by its edge, fill or tick, so it never rests on colour, at any weight.

`--toggle-surface` is the other side: the fill of a toggle button that is not pressed. Unset, it is the page's surface. The check holds words (4.5), disabled words (3) and the fill under a pointer on it. Inside a dark area, and on a picked card with `--chosen-text`, it is not drawn: the button takes the fill of the place it is in.

A near-black chosen button with near-white words and no visible edge:

```css
--chosen-surface: #101418;
--chosen-text: #f7f7f5;
--chosen-line: #101418;
```

The words must reach 4.5 on the fill, and an edge of your own 3 on the page. A segment has no other look under a pointer or while pressed. A toggle button has one only when the brand sets `--toggle-hover-tint`: that share of its words colour is laid over it under a pointer, such as `8%`. The default, `0%`, draws none. The check holds words and symbols readable on it, on the page and in a dark area. A brand whose button pair is close to 4.5 can take only a small share.

One use of a toggle button can give its pressed state a fill of its own (`pressedwash`) or its symbol a tone (`pressedtone`, `icontone`). See [a small mark that stays pressed](blocks-guide.md#a-small-mark-that-stays-pressed).

With `--chosen-text` set, a picked card draws what it holds as an [inverse panel](#the-settings-by-purpose) does: every word and line in that colour, and every box in the chosen fill. A button keeps its brand's fill and words, and a tick box keeps its own. A tab and the current link of a navigation are not drawn on this fill and do not change. Inside an inverse panel or a band, and on paper, a chosen control takes the colours of the place it is in.

## The focus ring

The ring round what has the keyboard focus is `--tier-border-width` thick, in the text colour. A brand may set its own:

- `--focus-ring-width`, at least 2px (IR558).
- `--focus-ring-offset`, how far it stands from the control, from 0px to 4px. It is never drawn over the control.
- `--focus-ring-color`.
- `--focus-ring-softness`, how much of the surface behind shows in it, from 0% to 100%.

The ring it makes is at least 3 to 1 against the page, a raised and an overlay surface and a field (IR559). In a dark area it is the area's words, as before.

## Page backdrop

A page may sit on soft radial glows behind everything, such as a faint blue light in one top corner and a green one in the other. They are brand settings, drawn by the page frame (a page set to `full`, the default), so no site writes them in its own CSS ([0042](decisions/0042-a-page-backdrop-from-brand-colours-and-site-steps-in-the-middle.md)).

```css
--page-backdrop-1: color-mix(in srgb, var(--palette-blue) 3%, transparent);
--page-backdrop-1-at: 0% 0%;
--page-backdrop-1-size: 55% 40%;
```

| Setting | Default | What it decides |
|---|---|---|
| `--page-backdrop-1` to `--page-backdrop-3` | `transparent` (off) | The colour of each glow, at its middle. It fades to nothing at its edge |
| `--page-backdrop-1-at` to `--page-backdrop-3-at` | `0% 0%`, `100% 0%`, `50% 100%` | Where the middle of each glow sits, across then down |
| `--page-backdrop-1-size` to `--page-backdrop-3-size` | `60% 50%` | How far each glow reaches: one length for a circle, or two lengths or percentages for an ellipse |

- **Built from brand colours only.** A glow is one colour, usually a see-through brand colour written with `color-mix(in srgb, var(--palette-name) 14%, transparent)`. The product writes the gradient, so a brand never writes one (a gradient in a brand value is refused anyway, IR514). A glow that is not one colour the check can read, a place that is not a position or a size that is not a size is refused (IR518).
- **Every floor still holds.** Words and edges on the page may sit over any glow, so the check lays every glow at full strength over the page colour, the way they meet at their brightest, and measures every floor that sits on the page against that again (IR505). A brand that wants stronger glows picks colours nearer its page colour.
- **Only a look.** The glows are not drawn in print, where the page stays plain, or in forced colours, where the person's own colours rule. They carry no meaning. A page set to `plain` draws no frame, so no glows.
- The sample's brand A has two faint glows. Brands B and C have none.
- **Apart from the frame.** A page set to `full` has its backdrop unless it says `"backdrop": false`, and a page set to `plain` may ask for it with `"backdrop": true`, with no padding ([0049](decisions/0049-type-per-screen-and-a-backdrop-apart-from-the-frame.md)).

### Page padding, grain, canvas and selected words

| Setting | Default | What it decides |
|---|---|---|
| `--page-padding` | `var(--space-5)` | The room round a page set to `full`. Its own setting, so the page's edge can be matched without moving a space step other blocks share. It may follow the screen, such as `clamp(2rem, 4vw, 3rem)` |
| `--page-grain` | `0` (off) | How strong a fine grain over the backdrop is, from 0 to 1 |
| `--page-grain-color` | `var(--color-text)` | The grain's colour: one colour the check can read |
| `--page-grain-size` | `180px` | How large one tile of the grain is. Smaller is finer |
| `--selection-surface` | `var(--mark-surface)` | The fill behind words a person selects on a drawn page |
| `--selection-text` | `var(--mark-text)` | Selected words, held to 4.5 on `--selection-surface` |

- **The grain is the product's.** The frame draws a noise, written once in the product's stylesheet as a picture with no script and nothing fetched, in the brand's grain colour at the brand's strength. It lies over the glows and under every word. A strength that is not a number from 0 to 1, a colour that is not one colour, or a tile that is not one length is refused (IR518).
- **Every floor holds where the grain is strongest.** A grain can make a place lighter or darker, so the check lays it at full strength over the bare page, and over the glows, and measures every floor that sits on the page against each (IR505).
- **Only a look.** The grain is not drawn in print, in forced colours, or for a person who asked for less data.
- **The canvas.** A page that draws its frame or its backdrop paints the document behind it in its surface, in the brand the page is drawn in, so nothing of another colour shows past its edge. A site's own rule for its document still wins. Where brands are nested inside one another on one document, the canvas takes the last brand in the list that the page sits inside.
- **Selected words** take the brand's selection colours on every drawn page, framed or plain. In forced colours the browser uses the person's own.
- The sample's brand C has a faint grain in its text colour. Brands A and B have none.

## Print

A brand holds one set of print values, sized for the page; phones take none ([0032](decisions/0032-print-looks-are-brand-settings.md)). Each is optional, with a default.

| Setting | Default | What it decides |
|---|---|---|
| `--print-ink` | `#000000` | The colour of words on paper. The paper is always white, so a dark brand prints dark on white |
| `--print-muted` | `#4D4D4D` | Quieter words on paper: captions, hints |
| `--print-action` | `var(--print-ink)` | Links on paper. Every link also prints its address after its words |
| `--print-line` | `#767676` | Edges and lines on paper |
| `--print-text-size` | `11pt` | Body text on paper. Not under 10.5pt (IR523) |
| `--print-margin` | `18mm` | The page's margins, one to four lengths. None under 5mm (IR523). The default brand's value is used for the whole page |
| `--print-data-<n>`, `--print-data-<n>-text` | the screen colours | A data colour, and the words on it, on paper. A dark brand with light chart colours gives darker ones here |

On paper, every setting the floors measure points at the white paper (a surface) or at one of the inks (words, edges), and every floor is measured again there (IR522). What is on paper is said by each block's card and each use's `print` (`show`, `hide` or `only`), never by a brand. The a11y gate prints the atoms page in every brand and checks it.

## Motion

Motion is a brand setting, so a brand can make everything snappier or calmer.

| Setting | Default | What it decides |
|---|---|---|
| `--motion-quick` | `150ms` | How long a small thing takes to appear or go: a popover, a menu, a list of choices, a tooltip. `0s` turns it off |
| `--motion-steady` | `250ms` | How long a bigger thing takes to open or close: a drawer, a dialog, an accordion, a panel of links. `0s` turns it off |
| `--motion-ease` | `cubic-bezier(0.2, 0, 0, 1)` | The pace of every move, as a CSS timing function. A value that goes past 1 overshoots a little |
| `--motion-rise` | `4px` | How far a popover, menu, list or tooltip travels as it appears, and how far a dialog rises |
| `--motion-wait` | `150ms` | How long a button waits before it shows a spinner while its action runs, so an action that ends at once never flashes one |
| `--motion-slide` | `24px` | How far a block moves as it slides in or out with `enter` or `leave` set to `slide` |

A node may also arrive when it first comes into view (`enterOn: view`), and the items of one `each` may arrive one after another (`stagger`, a step of the stagger scale). The a11y gate proves that a person who asked for less motion sees every item at once, still.

Motion runs only for a person who has not asked for less motion (`prefers-reduced-motion`). Popovers, menus, lists, tooltips, dialogs and drawers fade and move in browsers that support `@starting-style`. Accordions and disclosures are uncovered from the top, and covered again, in browsers that support `::details-content`; what follows takes its place at once. Elsewhere they simply appear. The blocks take their motion from shared utilities in `packages/web/src/styles.css` (`ir-motion-overlay`, `ir-motion-dialog`, `ir-motion-drawer`, `ir-motion-disclosure`, `ir-motion-panel`, `ir-motion-reveal`), so one place defines it.

## Icons

Every icon is drawn from the brand's icon set. A brand picks one with `--icon-set`, by the set's registered name:

```css
--icon-set: material;
```

A brand that leaves it out draws from `lucide`, the base set of about 2,200 line icons. The sample's Brand B picks `material`, a selection of Material Symbols registered in `definition/assets/material.json`, so switching from Brand A to Brand B changes every icon from Lucide's lines to Material's shapes with no page changed. The Material drawings are its outlined style, so this is not a filled set.

A filled twin of a symbol, such as for the current page in a side bar (`currenticon` on a link), is an icon of its own. The base set has `star-filled` and `thumbs-down-filled` only. For others, such as users, a chart or a gear, register a small set with `"style": "fill"` and ask for its icons as `"<set>:<name>"`.

- Pages ask for an icon by its shared name, which is Lucide's name (`x`, `chevron-right`), or by an older name (`close`, `next`). Each set maps the shared names onto its own with `aliases`.
- `"material:close"` pins an icon to one set. It looks the same in every brand.
- Line sets are drawn at the width of `--icon-line`; every set is drawn at `--icon-size`, in the colour of the text around it.
- A two-tone icon gives a part `"opacity"` from `0.2` to `1`. At least one part is at full strength, so the symbol reads in the colour of the words ([0109](decisions/0109-an-icon-may-have-a-faint-part.md)). A symbol in several colours is a registered `image`.
- The check refuses a page that asks for an icon some brand's set does not have (IR803), a brand that names a set nobody registered (IR802), and a set with anything but plain shapes in it (IR801). See [troubleshooting](troubleshooting.md).

Register a set with MCP `register`, as `{ "assets": { "iconSets": [ ... ] } }`; see [the registry](registry.md). A site gets only the icons its pages use, in each set its brands pick.

## Fonts

A font is a registered asset, like an icon set. The brand never ships font files.

**Register a font.** Put the font's WOFF2 files in `assets/files/`, each named by the sha256 of its bytes. Then write `assets/<name>.json`:

```json
{
  "name": "figtree",
  "kind": "font",
  "family": "Figtree",
  "fallback": "sans",
  "display": "swap",
  "licence": "SIL Open Font Licence 1.1",
  "faces": [
    { "file": "<sha256>", "weight": "300 900", "style": "normal", "subset": "latin", "unicodeRange": "U+0000-00FF" }
  ]
}
```

A face has a `file`, a `weight` (one number, or a range for a variable font) and a `style`. It may have a `stretch`, a `unicodeRange` and a `subset`. `fallback` says which kind of local font stands in while this one loads: `sans`, `serif` or `mono`.

**Pick it in a brand.** Put the family first in the setting, in plain CSS:

```css
--font-body: "Figtree", system-ui, sans-serif;
```

The first family decides. The rest of the stack is yours. A family nobody registered is a system font. It is allowed, but the check warns (IR816), because it looks different on each device.

**The device's own font.** To draw in the font the device uses for its own interface, put CSS's name for it first, without quotes. There is nothing to register and no warning:

```css
--font-body: system-ui, sans-serif;
```

`system-ui` or `ui-sans-serif` is the interface font, `ui-serif`, `ui-monospace` and `ui-rounded` are its other forms (not every browser knows the last three, so follow them with `serif`, `monospace` or `sans-serif`). The registry cannot measure it, so it writes no fallback face and checks no weight. The readability floors hold as for any brand. iPhone gets a `Font.Design` in place of a family name, and MAUI an empty family, which is the platform default (for the serif and monospace forms MAUI keeps the stack as written) ([0071](decisions/0071-a-brand-may-ask-for-the-devices-own-font.md)).

**A font the site loads itself.** A site that already loads a font, with its framework's font loader or its own `@font-face`, registers the family with no files:

```json
{ "name": "inter", "kind": "font", "family": "Inter", "fallback": "sans", "licence": "SIL Open Font Licence 1.1", "loaded": "site", "variable": "--font-inter" }
```

A brand then names it by family, `--font-body: "Inter", system-ui, sans-serif;`, with no warning. The registry writes no `@font-face`, no stand-in and no preload for it: the site's loader does that. When the loader gives the font a variable, `variable` names it, and the stylesheet writes `--ir-font-body: var(--font-inter, "Inter"), system-ui, sans-serif;`, so the stack follows the loader's own family name and stand-in. The variable may be any name but one starting with `--ir-`, so it may be `--font-body` itself. The check cannot see the font's weights, so it does not warn about a missing one (IR815).

**Taking an asset out.** The check warns about a font, icon set or image nothing uses (IR830) and a stored file nothing names (IR831). Remove them with `register`: `"remove": { "assets": ["inter"], "files": ["<sha256>"] }`. One that is still used is refused.

**What the registry writes, and why.**

- One `@font-face` for each face of each font some brand uses. A font no brand uses writes nothing.
- `font-display: swap`, unless the font says `optional`. Text shows at once in the stand-in, then changes to the real font.
- A matched stand-in for each way a brand draws a font, named "<family> Fallback" for body text and "<family> Fallback 900 75 caps italic" for a heading at that weight, width, case and style (`--heading-weight`, `--heading-stretch`, `--heading-case`, `--heading-style`). It is a local font made to take the same room as the real one (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`), measured from the font file at that weight, width and style. The page does not jump when the real font arrives. Only a stand-in some stack names is written, and a stack names only one that was written.
- Each brand block holds that brand's own heading, body and code stacks, from its own setting or the shared one, with the stand-in put right after the family, so you never write it. A face whose file is not stored, or whose values could break out of a rule, is never written.
- Every `--font-*` setting is written in the stylesheet as `--ir-font-*` (`--ir-font-body`, `--ir-font-heading`, `--ir-font-code`, `--ir-font-display`). A brand file still says `--font-body`. The prefix keeps the stylesheet away from a site's own font variables: framework font loaders often name theirs `--font-body` or `--font-display`, and the two would overwrite each other. A site that wants the brand's stack in its own CSS reads `var(--ir-font-body)`.
- No letter smoothing unless a brand asks. `--letter-smoothing` is optional and `auto` by default, which writes nothing. `antialiased` draws thinner letters in the browsers that take it, for everything in the brand.
- No `font-synthesis` unless a brand asks. `--font-synthesis` is optional and `auto` by default, which writes nothing, so the site's own choice stands. A brand that never wants an invented bold or italic sets `--font-synthesis: none`; it may also list `weight`, `style`, `small-caps` and `position`. Anything else is refused (IR516). The check warns when a brand asks for a weight the font lacks (IR815): `--heading-weight`, `--button-weight`, and the normal, medium, semibold and bold weights the blocks use for body text.
- A list of files each brand's first screen should preload: its body font's plain Latin face, and its heading font's when that is another file. A site puts these in `<link rel="preload">` in the head. `web/definition.json` carries them as `fonts.preload`.
- The files themselves, under `/assets/files/<sha256>.woff2`, byte for byte. The name is the hash of the bytes, so a file never changes. A site can cache it for as long as it likes.

The check refuses a font that is the wrong shape (IR811), a file that is not stored (IR812) or not a font (IR813), and two fonts with one family (IR814). See [troubleshooting](troubleshooting.md).

## Images and logos

An image is a registered asset, like a font. A page never carries its address: it names the image, and the registry knows the file, its size and what it shows. The one exception is a picture from content, on a host the definition lists (see [Pictures from content](#pictures-from-content)).

**Register an image.** Upload the file (`PUT /assets/files`, see [the registry](registry.md#image-files)), or put it in `assets/files/` named by the sha256 of its bytes. Then write `assets/<name>.json`:

```json
{
  "name": "logo",
  "kind": "image",
  "alt": "images.logo.alt",
  "licence": "Own work",
  "variants": {
    "default": { "file": "<sha256>", "width": 32, "height": 32 },
    "b": { "file": "<sha256>", "width": 32, "height": 32 }
  }
}
```

- `variants.default` is what every brand shows. A key that is a brand id (`b`) is that brand's own picture. This is how each brand has its own logo.
- `alt` is the key of a shared word that says what the picture shows. It has to exist in every language. A picture that is only decoration says `"decorative": true` instead, and a screen reader skips it. An image with neither, or both, is refused (IR821).
- `width` and `height` are the file's size in pixels. The page keeps that room while the picture loads, so nothing jumps.
- A page draws it with the `image` block: `{ "image": { "name": "logo" } }`. For a registered image the block takes no address, no size and no alt text (a picture from content is below). Showing a picture in another shape (fit, ratio, rounded corners) is not decided yet, and is not a block setting.

The stylesheet carries one rule for each image that has more than one picture, and each brand block says which one it shows, the same way icon sets work. So a page drawn on a server is right for every brand, and a section in another brand shows that brand's logo.

The check refuses an image that is the wrong shape (IR817), a file that is not stored (IR818) or not an image (IR819), an SVG that could run code or reach outside itself (IR820), no alt text or decoration mark (IR821), alt text missing in a language (IR822), a picture for a brand that does not exist (IR823), and a page that asks for an image nobody registered (IR824). See [troubleshooting](troubleshooting.md).

### Pictures from content

A picture that lives in a content system, such as a photo for an article, need not be registered ([0031](decisions/0031-content-may-supply-a-picture-address-from-listed-hosts.md)). A photo your own site serves is a path on the site, such as `/assets/product-1.webp`, and needs nothing listed ([0101](decisions/0101-small-display-parts.md)). For pictures from anywhere else, the definition lists the hosts they may come from, exactly, in `inregister.json`:

```json
{ "pictureHosts": ["pictures.example.com"] }
```

The page binds the image block's `picture` to content, never types it in: `{ "use": "image", "props": { "picture": { "$bind": "content.photo" } } }`. In content a picture is `{ "src": "https://pictures.example.com/team.jpg", "alt": "The team at their desks", "width": 1200, "height": 800 }`. The alt text is required, in every language. `width` and `height` are optional, and keep the room while the picture loads.

- The address must be a path on this site (one `/` first, never `//`, no scheme), or `https:` on a listed host exactly, with no port, name or password. Anything else is refused: by the check for content in files (IR826 to IR828), and by the block for content handed in while the app runs, which then draws nothing and says why on the console.
- `avatar`, `video` and `audio` hold their `src`, `poster` and `captions` to the same rule, and leave out an address that breaks it. An avatar then shows the initials. They also take a `data:` address of their own kind, since it is the file itself.
- A content picture has no picture per brand and no stored file, so the registry cannot vouch for what is at the address. Register a logo or anything a brand changes.
- `fromContentfulAsset` turns a Contentful asset into this shape: the file's address made `https:`, the description (or title) as alt text, and the size.
- List the same hosts in your site's Content Security Policy (`img-src`, and `media-src` for a video or a recording).

## Colour scheme

`--color-scheme` is `light` or `dark`. It is passed to the CSS `color-scheme` property inside the blocks, so the parts the browser draws itself, such as date picker icons, player controls and scrollbars, match the brand. A dark brand must set it to `dark`. The sample's `c` brand does.

## A dark side

A brand may have a **dark side**: a file beside it that holds only what differs when the reader wants dark ([0130](decisions/0130-a-brand-may-have-a-dark-and-a-more-contrast-side.md)). It is still the same brand, so pages, blocks and `data-brand` say nothing new. The sample's brand `a` has one.

```css
/* definition/brands/a.dark.css */
--color-scheme: dark;
--palette-night: #101522;
--color-surface: var(--palette-night);
```

- It applies on a screen whose reader prefers dark. It never applies in print.
- To hold one side, put `data-color-scheme="light"` or `"dark"` on the root element or on a part's host. It wins over the reader's setting, both ways. A part drawn in the page, not in a shadow root, says `data-brand` beside it, since the values come from a brand. A page drawn on a server with parts in shadow roots passes `colorScheme` to `renderPageToHtml`.
- It may set colours, gradients, shadows, images and `--color-scheme`, which must be `dark`. A size, a font, a motion time or a print ink is refused (IR540). A look that changes those is another brand.
- A setting it names is one the brand has, or a raw value of its own that starts with `--palette-` (IR539).
- Every brand rule runs on the side laid over its brand, so the floors hold in the dark too. A problem there is said of `brands/<brand>.dark.css`.
- **Say what an inverse panel is there.** Left alone, `--inverse-panel` is the page's text colour, which on a dark side is a light slab. Set it to a deep colour, with light words in `--inverse-text`. To keep the light panel, write `--inverse-panel: var(--color-text);` in the side. The check warns only while the side says nothing (IR547, [0146](decisions/0146-what-inverse-looks-like-is-the-brands-choice.md)). The same goes for `--inverse-raised`, and for a wash a page fills a `stack` with, such as `--wash-action`.
- An image may have another picture on a dark side: the variant `a.dark` of brand `a`.
- A brand with no dark side looks the same for everyone. A brand that is always dark, such as `c`, stays as it is.
- Through the door it is `register { "dark": { "a": { "--color-surface": "#101522" } } }`. `null` takes a setting out, and a side with nothing left is taken away.
- The Swift and MAUI outputs carry the dark side too, and a Laravel site takes it from the web stylesheet. See [the dark side outside the web](#the-dark-side-outside-the-web).

### The dark side outside the web

A brand with no dark side is written as it always was.

- **Swift.** A colour that is solid (`#RRGGBB`) in both light and dark follows the system's appearance. You read it as before. To hold one side, use `.preferredColorScheme(.light)` or `.dark`. A watch is always dark.
- **Swift, everything else.** A shadow, a gradient, an image's name or a mixed colour such as a wash is plain data, so it cannot follow by itself. `BrandA.shadowLow` stays light and `BrandA.Dark.shadowLow` is the dark one. Read it when `@Environment(\.colorScheme)` is `.dark`.
- **MAUI.** The keys you know stay light. Each value that differs has a second key, `Dark.` and then the name. Bind the pair: `{AppThemeBinding Light={StaticResource ColorText}, Dark={StaticResource Dark.ColorText}}`. A key bound alone stays light. To hold one side, set `Application.Current.UserAppTheme`.
- **Laravel.** The generator writes words and scales for Laravel, not brand settings. A Laravel site's pages take their looks from the web stylesheet, so `web` must be among the `targets`. That stylesheet has the dark side already. To hold one side, write `<html data-color-scheme="dark">` (or `"light"`) in the Blade layout.
- **Pictures.** The phone outputs carry no picture files, so a dark picture is not in them. Use your app's own dark image.

## A more contrast side

A brand may also say what differs for a reader who asks for more contrast (`prefers-contrast: more`, [0130](decisions/0130-a-brand-may-have-a-dark-and-a-more-contrast-side.md)). `brands/<brand>.more-contrast.css` is read on the light, and `brands/<brand>.dark.more-contrast.css` on the dark side. The sample's brand `a` has both.

```css
/* definition/brands/a.more-contrast.css */
--palette-slate: #333C5C;
--rule-width: 2px;
```

- A missing file means that reader sees the brand unchanged. Light values are never laid over a dark page. A brand with no dark side looks the same for everyone, so its one more contrast side is for every reader who asks.
- It may set colours and line widths (`--rule-width`, a setting ending in `-border-width` or `-line-width`, `--card-top-width`, `--tick-mark-width`, `--icon-line` and the like), and raw `--palette-` colours. Anything else is refused (IR543). A line may not be drawn thinner (IR544).
- Every text floor is measured at 7, and every other floor at 4.5. This holds for every floor of the brand, not only the pairs the side touches, so a side brings the whole brand up.
- No pair of settings a floor reads is brought closer than it is without the side (IR545). The row tints the product mixes from a brand's colours move with those colours, and are held to their floors.
- A dark more contrast side needs a dark side to lie over (IR546). Taking a dark side away takes this one with it, in the same change.
- It follows `data-color-scheme` as the dark side does. It applies on a screen, never in print. Forced colours still replace every colour.
- Through the door it is `register { "more-contrast": { "a": { "--rule-width": "2px" } } }`, or `"dark.more-contrast"`.
- The Swift and MAUI outputs carry both sides too. See [more contrast outside the web](#more-contrast-outside-the-web).
- A change to the brand itself is checked against its sides too. A colour made stronger than the side's own is refused until the side is changed with it. The message names the side's file.

### More contrast outside the web

A brand with no more contrast side is written as it always was.

- **Swift.** A solid colour follows the reader's Increase Contrast setting, in light and in dark. You read it as before. A watch gives no way to follow it, so a watch shows the dark side.
- **Swift, everything else.** A line width or a mixed colour cannot follow by itself. `BrandA.MoreContrast.ruleWidth` is the one to read when `@Environment(\.colorSchemeContrast)` is `.increased`, and `BrandA.DarkMoreContrast.ruleWidth` when `colorScheme` is `.dark` too. Each holds only what differs.
- **MAUI.** It has no binding for more contrast, so the side is a dictionary of its own, `Brand.a.MoreContrast.xaml`, under the same keys. Lay it over the brand as the app starts, before the first page is made, and every binding you wrote stays as it is:

```xml
<ResourceDictionary xmlns="http://schemas.microsoft.com/dotnet/2021/maui" xmlns:x="http://schemas.microsoft.com/winfx/2009/xaml" x:Class="MyApp.MoreContrast">
  <ResourceDictionary.MergedDictionaries>
    <ResourceDictionary Source="Brand.a.MoreContrast.xaml" />
  </ResourceDictionary.MergedDictionaries>
</ResourceDictionary>
```

```csharp
if (readerWantsMoreContrast) Resources.MergedDictionaries.Add(new MoreContrast());
```

  MAUI does not say what the reader asked for, so ask the device: `UIKit.UIAccessibility.DarkerSystemColorsEnabled` on iPhone, and `UiModeManager.Contrast` above 0 on Android 14 and later.
- **Laravel.** The web stylesheet has the side already, as for the dark side.

## A finger needs more room

`--tap-min-coarse` is the tap size where the pointer is coarse, such as a finger on a touch screen. It takes the place of `--tap-min` there and may only be larger (IR542). A brand that leaves it out reads `--tap-min` everywhere. A step one use names (`compact`, `roomy`) keeps its own size. It is read when the stylesheet is written, so a page cannot change it live.

## A dark area

**A side bar.** `stack` takes `surface`, as a drawer does, so a dark side bar beside a light page is `{ "stack": { "surface": "inverse", "height": "stays", "screens": "lg", "children": [...] } }`. A drawer for a phone takes `surface: inverse` too, and its surface runs to its foot. Its primary button is drawn light unless the brand sets `--inverse-button-surface` and `--inverse-button-text`. A quiet button keeps its fill unless the brand sets `--inverse-quiet-surface` (such as `transparent`) and `--inverse-quiet-text`. Its links are a `region` with `look: side`; the current one takes `--nav-current-surface`, `--nav-current-text`, `--nav-current-mark`, and on the dark surface `--inverse-nav-current-surface` ([0110](decisions/0110-a-side-bar-has-a-surface-of-its-own.md)) and `--inverse-nav-current-mark`. That mark must be seen (3) on the item's fill. `transparent` draws none, and then the fill must be seen (3) on the panel, so something always shows the current page (IR505, [0114](decisions/0114-the-current-item-of-a-dark-side-has-a-mark-of-its-own.md)). A link with no `tone` takes `--side-link-text` at rest, and `--inverse-side-link-text` on the dark surface, each held at 4.5 on what a side bar is drawn on, so the links can be apart from the muted words. A link in it keeps its own `tone` at rest, such as `"tone": "muted"`; under a pointer it takes the words' colour, and current it takes the current item's. On the dark surface `muted` is the words' colour unless the brand sets `--inverse-muted`, at least 4.5 on the panel and on a card in it. A quiet link never needs a brand of its own.

**A box filled with data.** A `stack` or a `card` with `fill: data-3` is filled with that colour, and everything in it takes `--data-3-text`, as on the action wash. A tile with white words is this, with `--data-3-text` white.

**A pale box on a dark one.** A `stack`, a `card` or a `bar` with a pale wash, such as `wash: muted`, is a page again inside a filled area or an inverse panel: words, links, edges and controls in it are drawn as on the page.

**A button with no box on a fill.** A button with `wash: clear` in a filled area or an inverse panel takes the area's words, such as a close or an undo on a filled bar.

**A selected tree item.** `--tree-selected-surface` gives it a fill of its own, such as a pale tint of the action colour. Unset, it is `--highlight-surface`.

An inverse panel is `--inverse-panel` with `--inverse-text` as its words. Unset, they are the page's text and surface colours turned round.

An inverse panel, a band and a stack filled with the action wash point the brand's colours at a pair of their own, so words on the dark fill stay readable. Success, warning and error words take the area's words colour. The track of a meter, a progress bar and a spinner is a faint share of it. Buttons need two things more (#350, [0091](decisions/0091-a-dark-area-keeps-what-is-drawn-in-it-readable.md)):

- **A second, quiet or text button keeps its own fill**, so a `tone` on it stays the page's tone there too.
- **Every button with a fill or an edge is ringed in the area's words**, as thick as `--rule-width`. A brand holds a button's edge against the page, not against a dark fill, so the ring is what keeps its shape seen. A quiet or text button has no edge and no ring. A focused button keeps its focus ring.

The ring is a visible change on a site built before it. Its thickness is `--rule-width`; at `0px` there is no ring, and a button's edge is then not held on the dark fill.

A block of your own that swaps colours this way also sets two things on the same element: `--ir-area-words`, its words colour, and `--ir-area-ring`, such as `var(--rule-width) solid var(--ir-my-words)`.

The check refuses (IR528) a tone that cannot be read on the fill of the button that names it, and a see-through button fill whose words cannot be read on the inverse panel or on the action wash.

## Words over a picture

A hero image, a blog lead or a picture card puts words on a photo. Put the picture in a `layer`, and over it a `stack` with `"wash": "scrim"`. With `push: last-down` and one stack inside, the words sit at the bottom ([example](decisions/0107-words-over-a-picture-go-on-a-scrim.md)). Words, muted words, links and icons inside take the scrim's words colour, so a `tone` there is not drawn (IR533).

| Setting | What it is | Default |
|---|---|---|
| `--wash-scrim-color` | The colour of the layer. Solid | `#000000` |
| `--wash-scrim-strength` | How much of it lies over the picture | `65%` |
| `--wash-scrim-text` | The words. Solid | `#ffffff` |

The check cannot see the photo. It measures the words over a pure white and a pure black pixel behind the layer, at 4.5, and refuses words whose lightness could match some picture between the two (IR505). For white words on black, 55% passes and 40% does not.

## The readability floors

A floor is a pair that must stay readable. The base lists the product's, in `packages/definition/base/brands/floors.json`, and a definition adds its own in `brands/floors.json`:

```json
{ "text": "--button-text", "on": "--button-surface", "min": 4.5, "kind": "text", "why": "A button's label must be readable on the button." }
```

- `text` and `on` are two settings. `min` is the least contrast ratio. `why` is said in the error.
- `kind` is `text` (needs 4.5, WCAG 1.4.3) or `non-text` (needs 3, WCAG 1.4.11, for an edge, a ring or a fill). It defaults to `text`.
- The check works out both values in every brand (following every `var()`), measures the contrast, and refuses a brand under `min` with IR505. Example, from running the registry:

```text
IR505 brands/a.css: --button-text on --button-surface: In brand "a", "--button-text" (#c2185b) on "--button-surface" (#c2185b) has a contrast of 1.00. The least allowed is 4.5. A button's label must be readable on the button. Fix: Pick a darker or lighter colour for one of the two, until the contrast is at least 4.5.
```

- Contrast is measured for hex (3, 4, 6 or 8 digits), `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklch()`, `oklab()`, `color-mix(in srgb, ...)` and colour names, after every `var()` is followed. A colour outside what a screen can draw is clamped to the nearest one it can. A see-through surface is laid over `--color-surface`, and see-through text over its surface, before measuring. For anything else (a gradient, a `var()` with a fallback) the check warns (IR506). If a see-through surface has no solid page colour behind it, the check warns (IR509). Neither warning measures the pair.
- A floor that names a setting the brand lacks is IR507.

To add a floor, add an entry to `floors.json`: the base's for one every definition must keep, your own for one of yours. The check applies it to every brand at once. The current floors, with each sample brand's measured ratio, are in [brand settings](reference/brand-settings.md#readability-floors). The same standard is held in the browser by `bun run a11y`, which measures what is really drawn: see [accessibility](accessibility.md).

## When a block needs a setting that does not exist

A block never types a colour, size or timing (the check refuses it: IR708, IR709, and a test holds the blocks' code to it). If a block needs one:

1. Add the setting to `packages/web/src/styles.css`'s `@theme inline` block if a utility class should use it.
2. Add it to every brand file, or to `optional.json` (the base's for a setting of the product, your own for one of yours) with a default so brands may leave it out. A setting every brand must set says its kind in `brands/kinds.json` or through a scale.
3. If text or an edge sits on a fill, add a floor.
4. Run `bun run check` and `bun run a11y`.

See [the blocks guide](blocks-guide.md).

## Variants

A brand owns every value a variant points at. A variant names a look for one block from steps, so switching brand restyles every variant. The soft fills (`wash`) and edge colours (`edge`) it uses are optional brand settings with defaults. See [Variants](variants.md).
