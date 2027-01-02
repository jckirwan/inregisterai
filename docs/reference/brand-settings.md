# Brand settings

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A brand is one file of settings. Every block draws itself from them and holds no colour, size or timing of its own. This definition has 3 brands: `a` (Calm and corporate), `b` (Loud and bold), `c` (Quiet luxury). Values below are the final values, with every `var(--name)` followed through.

Read [brands](../brands.md) for how to add or change a brand, and what each group is for.

## Settings every brand must set

There are 95. A brand that leaves one out, or sets one the others do not, is refused (IR501, IR502).

### Colour

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--color-surface` | colour | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--color-text` | colour | `#111A33` | `#000000` | `#F3EBDD` |
| `--color-muted` | colour | `#55607F` | `#1C1C1C` | `#B9B4A6` |
| `--color-line` | colour | `#C5CEE6` | `#000000` | `#635F3A` |
| `--color-action` | colour | `#2447F9` | `#C00066` | `#C9A45C` |
| `--color-danger` | colour | `#B3261E` | `#9E0031` | `#F2A08C` |
| `--color-disabled` | colour | `#888D96` | `#70747E` | `#747983` |
| `--color-warning` | colour | `#92540C` | `#7D480A` | `#F1A650` |
| `--color-success` | colour | `#176B33` | `#145C2C` | `#27B958` |
| `--color-secondary` | colour | `#3A4566` | `#2E2E2E` | `#DCD3C3` |
| `--color-raised` | colour | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--color-overlay` | colour | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--color-action-hover` | colour | `#1A35C4` | `#8F004C` | `#DDBD7E` |
| `--color-accent` | colour | `#0E7C66` | `#0047AB` | `#8FBFAE` |
| `--color-line-strong` | colour | `#111A33` | `#000000` | `#F3EBDD` |

### Colour scheme

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--color-scheme` | keyword, `light` `dark` `light dark` `dark light` `normal` `only light` `only dark` | `light` | `light` | `dark` |

### Type

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--font-heading` | font | `"Archivo", system-ui, sans-serif` | `"Big Shoulders Display", system-ui, sans-serif` | `"Source Serif 4", Georgia, serif` |
| `--font-body` | font | `"Figtree", system-ui, sans-serif` | `"Nunito Sans", system-ui, sans-serif` | `"Source Serif 4", Georgia, serif` |
| `--heading-weight` | weight, 1 to 1000, `normal` `bold` | `900` | `800` | `400` |
| `--heading-style` | keyword, `normal` `italic` `oblique` | `normal` | `normal` | `italic` |
| `--heading-case` | keyword, `none` `uppercase` `lowercase` `capitalize` | `none` | `uppercase` | `none` |
| `--heading-tracking` | tracking, -0.1em to 0.5em | `-0.01em` | `0` | `0.01em` |
| `--heading-size` | length, 0px to 400px | `1.6875rem` | `1.875rem` | `1.75rem` |

### Shape and spacing

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--radius-control` | length, 0px to 9999px | `4px` | `0px` | `0px` |
| `--radius-card` | length, 0px to 9999px | `4px` | `0px` | `0px` |
| `--rule-width` | length, 0px to 32px in steps of 0.5px | `1px` | `3px` | `1px` |
| `--radius-avatar` | length, 0px to 9999px | `9999px` | `0px` | `9999px` |

### Cards

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--card-border-width` | length, 0px to 32px in steps of 0.5px | `1px` | `4px` | `1px` |
| `--card-top-width` | length, 0px to 64px in steps of 0.5px | `4px` | `4px` | `1px` |
| `--card-top-color` | colour | `#2447F9` | `#000000` | `#635F3A` |
| `--card-shadow` | shadow | `0 1px 2px rgb(17 26 51 / 0.05)` | `9px 9px 0 #000000` | `0 0 0 0 transparent` |

### Buttons

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--button-surface` | colour | `#2447F9` | `#E8007A` | `#10261E` |
| `--button-text` | colour | `#FFFFFF` | `#000000` | `#C9A45C` |
| `--button-border-width` | length, 0px to 32px in steps of 0.5px | `0px` | `3px` | `1px` |
| `--button-border-color` | colour | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-shadow` | shadow | `0 0 0 0 transparent` | `4px 4px 0 #000000` | `0 0 0 0 transparent` |
| `--button-case` | keyword, `none` `uppercase` `lowercase` `capitalize` | `none` | `uppercase` | `uppercase` |
| `--button-tracking` | tracking, -0.1em to 0.5em | `0` | `0.04em` | `0.18em` |
| `--button-weight` | weight, 1 to 1000, `normal` `bold` | `600` | `800` | `400` |
| `--button-size` | length, 8px to 96px in steps of 0.5px | `0.9375rem` | `0.9375rem` | `0.75rem` |
| `--button-secondary-surface` | colour | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--button-secondary-text` | colour | `#111A33` | `#000000` | `#F3EBDD` |
| `--button-secondary-border-color` | colour | `#55607F` | `#000000` | `#B9B4A6` |
| `--button-quiet-surface` | colour | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-quiet-text` | colour | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-quiet-border-color` | colour | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-danger-surface` | colour | `#B3261E` | `#9E0031` | `#F2A08C` |
| `--button-danger-text` | colour | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--button-danger-border-color` | colour | `#B3261E` | `#000000` | `#F2A08C` |

### Fields and ticks

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--field-surface` | colour | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--field-line` | colour | `#7683A6` | `#000000` | `#8C887A` |
| `--field-border-width` | margin, 0px to 32px | `2px` | `3px` | `0 0 1px 0` |
| `--tier-border-width` | length, 0px to 32px in steps of 0.5px | `2px` | `3px` | `1px` |
| `--pick-surface` | colour | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--pick-line` | colour | `#2447F9` | `#000000` | `#C9A45C` |

### Badges, marks, avatars and quotes

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--badge-surface` | colour | `#EEF1FD` | `#000000` | `#10261E` |
| `--badge-text` | colour | `#111A33` | `#FFE600` | `#C9A45C` |
| `--badge-border-width` | length, 0px to 32px in steps of 0.5px | `1px` | `0px` | `1px` |
| `--badge-border-color` | colour | `#C5CEE6` | `#000000` | `#635F3A` |
| `--badge-style` | keyword, `normal` `italic` `oblique` | `normal` | `normal` | `italic` |
| `--mark-surface` | colour | `#FFE9A8` | `#000000` | `#C9A45C` |
| `--mark-text` | colour | `#111A33` | `#FFE600` | `#10261E` |
| `--avatar-surface` | colour | `#2447F9` | `#000000` | `#635F3A` |
| `--avatar-text` | colour | `#FFFFFF` | `#FFE600` | `#F3EBDD` |
| `--quote-style` | keyword, `normal` `italic` `oblique` | `normal` | `normal` | `italic` |

### Overlays: dialog, tooltip, panels

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--dialog-backdrop` | colour | `#111A33` | `#000000` | `#050D0A` |
| `--dialog-backdrop-cover` | share, 0% to 100% | `60%` | `70%` | `75%` |
| `--tip-surface` | colour | `#111A33` | `#000000` | `#F3EBDD` |
| `--overlay-shadow` | shadow | `0 1px 2px rgb(17 26 51 / 0.06), 0 8px 24px -6px rgb(17 26 51 / 0.18)` | `6px 6px 0 #000000` | `0 16px 40px -12px rgb(0 0 0 / 0.6)` |
| `--highlight-surface` | colour | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |

### Other

| Setting | Takes | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|
| `--data-1` | colour | `#275DA7` | `#224F8F` | `#8CB1E4` |
| `--data-1-text` | colour | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-2` | colour | `#196B3B` | `#165C33` | `#2FC76E` |
| `--data-2-text` | colour | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-3` | colour | `#B47B2A` | `#A57127` | `#A87327` |
| `--data-3-text` | colour | `#000000` | `#000000` | `#000000` |
| `--data-4` | colour | `#AB285F` | `#932352` | `#E797B8` |
| `--data-4-text` | colour | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-5` | colour | `#7F30CD` | `#6D29B1` | `#C49FE9` |
| `--data-5-text` | colour | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-6` | colour | `#239595` | `#208989` | `#218B8B` |
| `--data-6-text` | colour | `#000000` | `#000000` | `#000000` |
| `--data-7` | colour | `#655F18` | `#575114` | `#BDB12C` |
| `--data-7-text` | colour | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-8` | colour | `#B02929` | `#982424` | `#E79A9A` |
| `--data-8-text` | colour | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--ring-thin` | shadow | `0 0 0 2px #2447F9` | `0 0 0 2px #000000` | `0 0 0 2px #C9A45C` |
| `--ring-thick` | shadow | `0 0 0 4px #2447F9` | `0 0 0 4px #000000` | `0 0 0 4px #C9A45C` |
| `--glow-soft` | shadow | `0 0 16px 2px rgb(36 71 249 / 0.3)` | `0 0 16px 2px rgb(192 0 102 / 0.35)` | `0 0 16px 2px rgb(201 164 92 / 0.3)` |
| `--glow-strong` | shadow | `0 0 32px 8px rgb(36 71 249 / 0.45)` | `0 0 32px 8px rgb(192 0 102 / 0.5)` | `0 0 32px 8px rgb(201 164 92 / 0.45)` |
| `--shadow-none` | shadow | `0 0 0 0 transparent` | `0 0 0 0 transparent` | `0 0 0 0 transparent` |
| `--shadow-low` | shadow | `0 1px 2px rgb(17 26 51 / 0.05)` | `4px 4px 0 #000000` | `0 1px 0 rgb(0 0 0 / 0.4)` |
| `--shadow-raised` | shadow | `0 2px 8px -2px rgb(17 26 51 / 0.14)` | `6px 6px 0 #000000` | `0 8px 20px -10px rgb(0 0 0 / 0.5)` |
| `--shadow-floating` | shadow | `0 1px 2px rgb(17 26 51 / 0.06), 0 8px 24px -6px rgb(17 26 51 / 0.18)` | `9px 9px 0 #000000` | `0 16px 40px -12px rgb(0 0 0 / 0.6)` |
| `--shadow-top` | shadow | `0 2px 4px rgb(17 26 51 / 0.08), 0 24px 48px -12px rgb(17 26 51 / 0.28)` | `12px 12px 0 #000000` | `0 28px 64px -16px rgb(0 0 0 / 0.75)` |

## Scales

What every setting a step reads takes, whether the brand must set it or not (0129). `brands/scales.json` says it.

| Scale | Its steps take | Settings |
|---|---|---|
| `space` | length, 0px to 320px | `--space-0` `--space-1` `--space-1-5` `--space-2` `--space-2-5` `--space-3` `--space-3-5` `--space-4` `--space-4-5` `--space-5` `--space-6` `--space-7` `--space-8` |
| `size` | length, 0px to 400px | `--text-tiny` `--text-small` `--text-body` `--text-lede` `--text-title` `--heading-size` `--display-size` `--text-figure` |
| `weight` | weight, 100 to 900 | `--weight-regular` `--weight-medium` `--weight-semibold` `--weight-bold` `--weight-heavy` |
| `face` | font | `--font-body` `--font-heading` `--font-code` `--font-display` |
| `leading` | number, 0.8 to 3 | `--leading-tight` `--leading-snug` `--leading-normal` `--leading-loose` |
| `tracking` | tracking, -0.1em to 0.5em | `--tracking-tight` `--tracking-normal` `--tracking-wide` `--tracking-wider` |
| `emphasis` | colour | `--button-surface` `--button-text` `--button-border-color` `--button-hover-surface` `--button-hover-text` `--button-hover-border-color` `--button-press-surface` `--button-press-text` `--button-press-border-color` `--button-secondary-surface` `--button-secondary-text` `--button-secondary-border-color` `--button-secondary-hover-surface` `--button-secondary-hover-text` `--button-secondary-hover-border-color` `--button-secondary-press-surface` `--button-secondary-press-text` `--button-secondary-press-border-color` `--button-quiet-surface` `--button-quiet-text` `--button-quiet-border-color` `--button-quiet-hover-surface` `--button-quiet-hover-text` `--button-quiet-hover-border-color` `--button-quiet-press-surface` `--button-quiet-press-text` `--button-quiet-press-border-color` `--button-danger-surface` `--button-danger-text` `--button-danger-border-color` `--button-danger-hover-surface` `--button-danger-hover-text` `--button-danger-hover-border-color` `--button-danger-press-surface` `--button-danger-press-text` `--button-danger-press-border-color` `--button-success-surface` `--button-success-text` `--button-success-border-color` `--button-success-hover-surface` `--button-success-hover-text` `--button-success-hover-border-color` `--button-success-press-surface` `--button-success-press-text` `--button-success-press-border-color` `--button-warning-surface` `--button-warning-text` `--button-warning-border-color` `--button-warning-hover-surface` `--button-warning-hover-text` `--button-warning-hover-border-color` `--button-warning-press-surface` `--button-warning-press-text` `--button-warning-press-border-color` `--button-bare-surface` `--button-bare-text` `--button-bare-border-color` `--button-bare-hover-surface` `--button-bare-hover-text` `--button-bare-hover-border-color` `--button-bare-press-surface` `--button-bare-press-text` `--button-bare-press-border-color` |
| `density` | length, 0px to 160px | `--control-height-compact` `--control-height` `--control-height-roomy` |
| `tap` | length, 0px to 160px | `--tap-compact` `--tap-roomy` |
| `extent` | length-or-share, 0px to 3840px | `--extent-xs` `--extent-sm` `--extent-md` `--extent-lg` `--extent-xl` `--extent-2xl` `--extent-3xl` `--extent-4xl` `--extent-full` |
| `ratio` | number, 0.1 to 10 | `--ratio-square` `--ratio-wide` `--ratio-classic` `--ratio-tall` `--ratio-portrait` |
| `radius` | length, 0px to 9999px | `--radius-none` `--radius-small` `--radius-medium` `--radius-control` `--radius-card` `--radius-avatar` |
| `media` | length-or-share, 0px to 1200px | `--icon-size` `--avatar-size` `--media-thumb` `--media-card` `--media-full` |
| `panel` | length, 0px to 3840px | `--panel-small` `--panel-regular` `--panel-large` `--panel-half` `--panel-full` |
| `frame` | length, 0px to 3840px, `none` | `--frame-narrow` `--frame-regular` `--frame-wide` `--frame-wider` |
| `maxwidth` | length, 0px to 3840px | `--max-width-tiny` `--max-width-short` `--max-width-narrow` `--max-width-regular` `--max-width-wide` `--max-width-full` |
| `measure` | length, 0px to 3840px, `none` | `--measure-narrow` `--measure-regular` `--measure-wide` `--measure-none` |
| `column` | length, 0px to 3840px | `--column-narrow` `--column-regular` `--column-wide` |
| `icon` | length, 0px to 160px | `--icon-size-tiny` `--icon-size-small` `--icon-size-small-5` `--icon-size-small-75` `--icon-size` `--icon-size-regular-5` `--icon-size-large` `--icon-size-huge` |
| `ring` | shadow | `--ring-none` `--ring-thin` `--ring-thick` |
| `glow` | shadow | `--glow-none` `--glow-soft` `--glow-strong` |
| `shadow` | shadow | `--shadow-none` `--shadow-low` `--shadow-raised` `--shadow-floating` `--shadow-top` |
| `thickness` | length, 0px to 160px | `--thickness-hairline` `--thickness-thin` `--meter-height` `--thickness-thick` `--thickness-heavy` |
| `tone` | colour | `--color-text` `--color-muted` `--color-secondary` `--color-action` `--color-accent` `--color-danger` `--color-success` `--color-warning` `--color-disabled` `--data-1` `--data-2` `--data-3` `--data-4` `--data-5` `--data-6` `--data-7` `--data-8` |
| `fill` | colour | `--data-1` `--data-1-text` `--data-2` `--data-2-text` `--data-3` `--data-3-text` `--data-4` `--data-4-text` `--data-5` `--data-5-text` `--data-6` `--data-6-text` `--data-7` `--data-7-text` `--data-8` `--data-8-text` |
| `stagger` | time, 0s to 2s | `--stagger-short` `--stagger-regular` `--stagger-long` |
| `surface` | colour | `--color-surface` `--color-raised` `--color-overlay` `--inverse-panel` |
| `blur` | length, 0px to 160px | `--blur-none` `--blur-soft` `--blur-strong` |
| `panelheight` | length, 0px to 2160px, `auto` | `--panel-height-fit` `--panel-height-half` `--panel-height-tall` `--panel-height-full` |
| `mediaheight` | length, 0px to 2160px | `--media-height-short` `--media-height-regular` `--media-height-tall` |
| `wash` | colour | `--wash-muted` `--wash-muted-text` `--wash-danger` `--wash-danger-text` `--wash-clear` `--wash-clear-text` `--wash-action` `--wash-action-text` `--wash-success` `--wash-success-text` `--wash-warning` `--wash-warning-text` `--wash-scrim` `--wash-scrim-text` `--wash-solid` `--wash-solid-text` `--wash-info` `--wash-info-text` `--wash-pale` `--wash-pale-text` `--wash-data-1` `--wash-data-1-text` `--wash-data-2` `--wash-data-2-text` `--wash-data-3` `--wash-data-3-text` `--wash-data-4` `--wash-data-4-text` `--wash-data-5` `--wash-data-5-text` `--wash-data-6` `--wash-data-6-text` `--wash-data-7` `--wash-data-7-text` `--wash-data-8` `--wash-data-8-text` `--wash-faint` `--wash-faint-text` `--wash-success-solid` `--wash-success-solid-text` `--wash-warning-solid` `--wash-warning-solid-text` `--wash-danger-solid` `--wash-danger-solid-text` `--wash-info-solid` `--wash-info-solid-text` `--wash-secondary-solid` `--wash-secondary-solid-text` |
| `edge` | colour | `--edge-none` `--edge-faint` `--edge-strong` `--edge-tone` |
| `controlsize` | length, 0px to 160px | `--controlsize-small` `--controlsize-large` |

## Optional settings

A brand may leave these out. It is then given the default, so every brand still ends up with the same list.

| Setting | Takes | Default | What it does | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|---|---|
| `--card-border-image` | image | `none` | A registered image drawn in a card's border, by its name, then how it is cut, such as frame 30 stretch. The card's border widths say how thick it is drawn. none keeps the plain border. | `none` | `none` | `none` |
| `--title-fill` | gradient | `none` | A gradient drawn inside the letters of the page's own title, such as linear-gradient(to top right, #bc5e3c 45%, #f3eb80). none keeps the plain text colour. | `none` | `none` | `none` |
| `--title-fill-ink` | colour | `currentColor` | The colour of the title's letters over the fill. Set it to transparent when --title-fill is a gradient, so the gradient shows. currentColor keeps the text colour. | `currentColor` | `currentColor` | `currentColor` |
| `--words-fill` | gradient, `none` | `none` | A gradient drawn inside the letters of a text or heading with gradient, such as linear-gradient(to right, #7a1f5c, #123a63). Each of its colours must be readable as small words. none keeps the plain text colour. | `none` | `none` | `none` |
| `--words-fill-ink` | colour | `currentColor` | The colour of the letters over --words-fill. Set it to transparent when --words-fill is a gradient, so the gradient shows. currentColor keeps the text colour. | `currentColor` | `currentColor` | `currentColor` |
| `--code-keyword` | colour | `var(--color-action)` | The colour of a language's own words in a coloured code sample. | `#2447F9` | `#C00066` | `#C9A45C` |
| `--code-string` | colour | `var(--color-success)` | The colour of quoted words in a coloured code sample. | `#176B33` | `#145C2C` | `#27B958` |
| `--code-number` | colour | `var(--color-warning)` | The colour of numbers and variables in a coloured code sample. | `#92540C` | `#7D480A` | `#F1A650` |
| `--code-comment` | colour | `var(--color-muted)` | The colour of comments, line numbers and signs in a code sample. | `#55607F` | `#1C1C1C` | `#B9B4A6` |
| `--code-name` | colour | `var(--color-secondary)` | The colour of names, such as a function or a property, in a coloured code sample. | `#3A4566` | `#2E2E2E` | `#DCD3C3` |
| `--display-size` | length, 0px to 400px | `calc(var(--heading-size) * 2.2)` | The size of a heading set at display size, for the one big statement of a page. It may follow the width of the screen, such as clamp(2.75rem, 7.5vw, 6.5rem). The default is a little over twice the heading size. | `clamp(2.6rem, 7.4vw, 6.5rem)` | `calc(1.875rem * 2.2)` | `calc(1.75rem * 2.2)` |
| `--display-wrap` | keyword, `balance` `wrap` | `balance` | How the lines of a heading at display size break: balance makes them about as long as each other (the default), and wrap fills each line before the next. | `balance` | `balance` | `balance` |
| `--heading-stretch` | stretch | `normal` | How wide or narrow the heading typeface is drawn, for a typeface that has a width of its own to set, such as 75%. normal keeps the typeface as it comes. | `75%` | `normal` | `normal` |
| `--tap-min` | length, 0px to 160px in steps of 2px | `2.75rem` | The least width and height of anything a person presses: a button, a field, a tab, a menu item. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029). The default, 44px, is the larger AAA size (2.5.5). | `2.75rem` | `2.75rem` | `2.75rem` |
| `--tap-min-coarse` | length, 0px to 160px in steps of 2px | `var(--tap-min)` | The least width and height of anything a person presses where the pointer is coarse, such as a finger on a touch screen (record 0130). It takes the place of --tap-min there, and may only be larger. Left out, --tap-min is read everywhere. | `2.75rem` | `2.75rem` | `2.75rem` |
| `--tap-compact` | length, 0px to 160px | `2rem` | The least width and height of a pressed block whose use names the compact step of the tap scale, for a dense row of controls. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029), and it may not be larger than the roomy step. | `2rem` | `2rem` | `2rem` |
| `--tap-roomy` | length, 0px to 160px | `3.5rem` | The least width and height of a pressed block whose use names the roomy step of the tap scale, for a target that must be easy to hit. It may not be under 24px, and it may not be smaller than the compact step. | `3.5rem` | `3.5rem` | `3.5rem` |
| `--media-height-short` | length, 0px to 2160px | `12rem` | The most a picture given the short step of the mediaheight scale may be tall before it is cut. It may not be taller than the regular step. | `12rem` | `12rem` | `12rem` |
| `--media-height-regular` | length, 0px to 2160px | `25rem` | The most a picture given the regular step of the mediaheight scale may be tall before it is cut, such as a screenshot in a card. | `25rem` | `25rem` | `25rem` |
| `--media-height-tall` | length, 0px to 2160px | `40rem` | The most a picture given the tall step of the mediaheight scale may be tall before it is cut. It may not be shorter than the regular step. | `40rem` | `40rem` | `40rem` |
| `--button-fill-box` | keyword, `padding-box` `border-box` | `padding-box` | Where a button's fill stops, for every kind and state of button and a link drawn as one. padding-box, the default, stops it inside the edge, so a clear edge shows a thin ring of what is behind the button. border-box runs it under the edge, out to the button's outside, so a clear edge looks like the fill. The button stays the same size. A half clear edge is then seen over the fill, and the check measures it so. | `padding-box` | `padding-box` | `padding-box` |
| `--button-open-look` | keyword, `none` `hover` `press` | `none` | What the main button looks like while the menu, popover or panel it opens is open. none keeps its look at rest, hover holds the fill, words and edge it has under a pointer, and press holds those it has while pressed. The other kinds follow this unless they set their own. A toggle button and a disclosure keep their own look. | `none` | `none` | `none` |
| `--button-secondary-open-look` | keyword, `none` `hover` `press` | `var(--button-open-look)` | What a secondary button looks like while the menu, popover or panel it opens is open. none keeps its look at rest, hover holds the fill, words and edge it has under a pointer, and press holds those it has while pressed. | `none` | `none` | `none` |
| `--button-quiet-open-look` | keyword, `none` `hover` `press` | `var(--button-open-look)` | What a quiet button looks like while the menu, popover or panel it opens is open. none keeps its look at rest, hover holds the fill, words and edge it has under a pointer, and press holds those it has while pressed. | `none` | `none` | `none` |
| `--button-danger-open-look` | keyword, `none` `hover` `press` | `var(--button-open-look)` | What a danger button looks like while the menu, popover or panel it opens is open. none keeps its look at rest, hover holds the fill, words and edge it has under a pointer, and press holds those it has while pressed. | `none` | `none` | `none` |
| `--button-success-open-look` | keyword, `none` `hover` `press` | `var(--button-open-look)` | What a success button looks like while the menu, popover or panel it opens is open. none keeps its look at rest, hover holds the fill, words and edge it has under a pointer, and press holds those it has while pressed. | `none` | `none` | `none` |
| `--button-warning-open-look` | keyword, `none` `hover` `press` | `var(--button-open-look)` | What a warning button looks like while the menu, popover or panel it opens is open. none keeps its look at rest, hover holds the fill, words and edge it has under a pointer, and press holds those it has while pressed. | `none` | `none` | `none` |
| `--button-bare-open-look` | keyword, `none` `hover` `press` | `var(--button-open-look)` | What a button drawn as words alone looks like while the menu, popover or panel it opens is open. none keeps its look at rest, hover holds the fill, words and edge it has under a pointer, and press holds those it has while pressed. A button in a menu bar has --menubar-open-surface. | `none` | `none` | `none` |
| `--button-leading` | number, 0.8 to 3, `inherit` `normal` | `initial` | The line height of the words on a button, a toggle button and a link drawn as a button, as a plain number such as 1.25, or normal to leave it to the typeface. A leading step on one button wins. The default, initial, leaves it unset, so the words keep the line height round them, or the one for small words (--small-leading). The button's height is held by its own settings. | `initial` | `initial` | `initial` |
| `--button-quiet-border-width` | length, 0px to 16px in steps of 0.5px | `0px` | How thick the edge of a quiet button is, drawn in --button-quiet-border-color and, under a pointer and while pressed, in its hover and press edge colours. A quiet button's words already mark it, so this edge has no contrast floor and may be faint. 0px draws no edge. | `0px` | `0px` | `0px` |
| `--button-secondary-border-width` | length, 0px to 16px in steps of 0.5px | `var(--button-border-width)` | How thick the edge of a second button is, drawn in --button-secondary-border-color. The default is the button's own edge, so a brand whose main button has no edge (a filled one) can still draw an outlined second button. 0px draws no edge. The edge keeps its contrast floor. | `0px` | `3px` | `1px` |
| `--text-tiny` | length, 0px to 400px | `var(--text-small)` | The size of the tiny step of the size scale, under small, such as 12px for captions and small labels. It may not be under 12px (record 0030) unless the site allows small words (0082), and may not be larger than small text. Left out, tiny is as small. | `0.8125rem` | `0.8125rem` | `0.8125rem` |
| `--tiny-tracking` | tracking, -0.1em to 0.5em, `inherit` | `initial` | The space added between the letters of words at the tiny step, such as 0.01em. The default, initial, leaves them spaced as small words are. | `initial` | `initial` | `initial` |
| `--tiny-leading` | number, 0.8 to 3, `inherit` | `initial` | How far apart the lines of words at the tiny step are, as a plain number such as 1.33. A leading step on one block wins. The default, initial, leaves them as the lines of small words are. | `initial` | `initial` | `initial` |
| `--text-small` | length, 0px to 400px | `0.8125rem` | The size of the small step of the size scale: fine print, captions, hints and badges. It may not be under 12px (record 0030) unless the site allows small words (0082). It may not be larger than body text. | `0.8125rem` | `0.8125rem` | `0.8125rem` |
| `--text-body` | length, 0px to 400px | `0.9375rem` | The size of body text, the body step of the size scale, read by text, rich-text, list and every block that holds running words. It may not be under 14px (record 0030). | `0.9375rem` | `0.9375rem` | `0.9375rem` |
| `--text-lede` | length, 0px to 400px | `calc(var(--text-body) * 1.35)` | The size of text set as a lede: the opening lines of a page or a section. The default is a third larger than body text. | `clamp(1.1rem, 1.6vw, 1.4rem)` | `calc(0.9375rem * 1.35)` | `calc(0.9375rem * 1.35)` |
| `--motion-quick` | time, 0s to 2s | `150ms` | How long a small thing takes to appear or go: a popover, a menu, a list of choices, a tooltip. A time such as 150ms. 0s turns the motion off. | `140ms` | `160ms` | `240ms` |
| `--motion-steady` | time, 0s to 2s | `250ms` | How long a bigger thing takes to open or close: a drawer, a dialog, an accordion, a panel of links. A time such as 250ms. 0s turns the motion off. | `220ms` | `260ms` | `400ms` |
| `--motion-ease` | easing | `cubic-bezier(0.2, 0, 0, 1)` | The pace of every move: how it speeds up and slows down, as a CSS timing function. The default starts quickly and settles gently. A value that goes past 1, such as cubic-bezier(0.34, 1.4, 0.64, 1), overshoots a little. | `cubic-bezier(0.2, 0, 0, 1)` | `cubic-bezier(0.34, 1.4, 0.64, 1)` | `cubic-bezier(0.25, 0.1, 0.25, 1)` |
| `--motion-rise` | length, 0px to 64px in steps of 1px | `4px` | How far a popover, menu, list or tooltip travels as it appears, and how far a dialog rises. A small length such as 4px. 0px keeps them still while they fade. | `4px` | `8px` | `3px` |
| `--motion-wait` | time, 0s to 2s | `150ms` | How long a button waits before it shows a spinner while its action is still running, so an action that ends at once never flashes one. A time such as 150ms. 0s shows it straight away. | `150ms` | `120ms` | `250ms` |
| `--tip-wait` | time, 0s to 3s | `300ms` | How long a tooltip waits under a resting pointer before it shows, and after the pointer leaves before it goes, so a pointer passing over does not flash it and can cross onto it. Focus shows it at once. A time such as 300ms. | `300ms` | `300ms` | `300ms` |
| `--popup-wait-short` | time, 5s to 600s | `15s` | How long a window that opens by itself waits, where it asks for a short wait. A time such as 15s. | `15s` | `15s` | `15s` |
| `--popup-wait-long` | time, 5s to 600s | `60s` | How long a window that opens by itself waits, where it asks for a long wait. A time such as 60s. | `60s` | `60s` | `60s` |
| `--scrollbar-stay-short` | time, 0s to 10s | `600ms` | How long a scroll bar shown on hover stays after the pointer has gone, where a scroll box asks for a short stay. A time such as 600ms. | `600ms` | `600ms` | `600ms` |
| `--scrollbar-stay-long` | time, 0s to 10s | `1500ms` | How long a scroll bar shown on hover stays after the pointer has gone, where a scroll box asks for a long stay. A time such as 1500ms. | `1500ms` | `1500ms` | `1500ms` |
| `--menu-hold-page` | keyword, `hold` `free` | `hold` | Whether an open menu holds the page still, so scrolling goes to the menu and the page keeps its place. Hold, or free to leave the page scrollable; any other word is refused (IR525). The menu fits the window and scrolls inside itself when it is taller, and the room the page's scrollbar took stays reserved so nothing shifts. | `hold` | `hold` | `hold` |
| `--select-hold-page` | keyword, `hold` `free` | `hold` | Whether an open select list holds the page still, so scrolling goes to the list and the page keeps its place. Hold, or free to leave the page scrollable; any other word is refused (IR525). The list fits the window and scrolls inside itself when it is taller, and the room the page's scrollbar took stays reserved so nothing shifts. | `hold` | `hold` | `hold` |
| `--notice-time` | time, 0s to 60s | `6s` | How long a toast stays before it goes by itself, while no pointer is over it and no focus is in it. A time such as 6s. It may not be under 5s, the product's least (IR524), so a person has time to read it. | `6s` | `6s` | `6s` |
| `--icon-frame-size` | length, 0px to 160px in steps of 2px | `3rem` | How wide and tall the frame of a framed icon is (icon with framed). The default is 3rem. | `3rem` | `3rem` | `3rem` |
| `--icon-set` | icon-set | `lucide` | The icon set the brand draws every icon from, by the set's registered name, such as material. lucide, the base set, is used when a brand does not pick one. | `lucide` | `material` | `lucide` |
| `--ratio-cap` | length, 0px to 2160px in steps of 4px | `100vh` | How much of the screen height a box set to cap: screen may take, such as 70vh. The box keeps its shape, so it grows narrower as it is capped. 100vh is the whole screen. | `100vh` | `100vh` | `100vh` |
| `--space-1` | length, 0px to 320px | `0.25rem` | Space step 1 of the space scale: the room a block puts between or inside things when a page names step 1. Steps must not shrink as they go up. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--space-1-5` | length, 0px to 320px | `calc((var(--space-1) + var(--space-2)) / 2)` | Space step 1-5 of the space scale, between steps 1 and 2, for a close layout. A length such as 6px. The default is half way between them. | `calc((0.25rem + 0.5rem) / 2)` | `calc((0.25rem + 0.5rem) / 2)` | `calc((0.25rem + 0.5rem) / 2)` |
| `--space-2` | length, 0px to 320px | `0.5rem` | Space step 2 of the space scale: the room a block puts between or inside things when a page names step 2. Steps must not shrink as they go up. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--space-2-5` | length, 0px to 320px | `calc((var(--space-2) + var(--space-3)) / 2)` | Space step 2-5 of the space scale, between steps 2 and 3, for a close layout. A length such as 12px. The default is half way between them. | `calc((0.5rem + 0.875rem) / 2)` | `calc((0.5rem + 0.875rem) / 2)` | `calc((0.5rem + 0.875rem) / 2)` |
| `--space-3` | length, 0px to 320px | `0.875rem` | Space step 3 of the space scale: the room a block puts between or inside things when a page names step 3. Steps must not shrink as they go up. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--space-3-5` | length, 0px to 320px | `calc((var(--space-3) + var(--space-4)) / 2)` | Space step 3-5 of the space scale, between steps 3 and 4, for a close layout. A length such as 16px. The default is half way between them. | `calc((0.875rem + 1.25rem) / 2)` | `calc((0.875rem + 1.25rem) / 2)` | `calc((0.875rem + 1.25rem) / 2)` |
| `--space-4` | length, 0px to 320px | `1.25rem` | Space step 4 of the space scale: the room a block puts between or inside things when a page names step 4. Steps must not shrink as they go up. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--space-4-5` | length, 0px to 320px | `calc((var(--space-4) + var(--space-5)) / 2)` | Space step 4-5 of the space scale, between steps 4 and 5, for a close layout. A length such as 24px. The default is half way between them. | `calc((1.25rem + 2rem) / 2)` | `calc((1.25rem + 2rem) / 2)` | `calc((1.25rem + 2rem) / 2)` |
| `--space-5` | length, 0px to 320px | `2rem` | Space step 5 of the space scale: the room a block puts between or inside things when a page names step 5. Steps must not shrink as they go up. | `2rem` | `2rem` | `2rem` |
| `--space-6` | length, 0px to 320px | `3rem` | Space step 6 of the space scale: the room a block puts between or inside things when a page names step 6. Steps must not shrink as they go up. | `3rem` | `3rem` | `3rem` |
| `--space-7` | length, 0px to 320px | `4rem` | Space step 7 of the space scale: the room a block puts between or inside things when a page names step 7. Steps must not shrink as they go up. | `4rem` | `4rem` | `4rem` |
| `--space-8` | length, 0px to 320px | `6rem` | Space step 8 of the space scale: the room a block puts between or inside things when a page names step 8. Steps must not shrink as they go up. | `6rem` | `6rem` | `6rem` |
| `--section-gap` | length, 0px to 320px in steps of 1px | `var(--space-6)` | The room between the sections of a stack with the sections look, such as the parts of a page, in place of a gap per use. It is one value for the whole brand, so every page keeps the same rhythm. The default is space step 6. | `3rem` | `3rem` | `3rem` |
| `--section-heading-gap` | length, 0px to 160px in steps of 1px | `var(--space-3)` | The room between a heading and what follows it in a stack with the sections look, so a heading sits with its own section rather than halfway between two. The default is space step 3. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--text-title` | length, 0px to 400px | `calc(var(--heading-size) * 0.85)` | The size of the title step of the size scale: text a little larger than lede, below a heading. The default is the size of a rank 3 heading. | `calc(1.6875rem * 0.85)` | `calc(1.875rem * 0.85)` | `calc(1.75rem * 0.85)` |
| `--text-figure` | length, 0px to 400px | `var(--display-size)` | The size of the figure step of the size scale: a large number such as a score or a price. The default is the display size. | `clamp(2.6rem, 7.4vw, 6.5rem)` | `calc(1.875rem * 2.2)` | `calc(1.75rem * 2.2)` |
| `--weight-regular` | weight, 100 to 900 | `400` | The weight of the regular step of the weight scale. A number from 100 to 900. The font must have a face at this weight. | `400` | `400` | `400` |
| `--weight-medium` | weight, 100 to 900 | `500` | The weight of the medium step of the weight scale. | `500` | `500` | `500` |
| `--weight-semibold` | weight, 100 to 900 | `600` | The weight of the semibold step of the weight scale, between medium and bold. The font must have a face at this weight. | `600` | `600` | `600` |
| `--weight-bold` | weight, 100 to 900 | `700` | The weight of the bold step of the weight scale. | `700` | `700` | `700` |
| `--weight-heavy` | weight, 100 to 900 | `900` | The weight of the heavy step of the weight scale. | `900` | `900` | `900` |
| `--font-display` | font | `var(--font-heading)` | The typeface of the display step of the face scale, for a big statement or a large number. The default is the heading typeface. | `"Archivo", system-ui, sans-serif` | `"Big Shoulders Display", system-ui, sans-serif` | `"Source Serif 4", Georgia, serif` |
| `--control-height` | length, 0px to 160px | `var(--tap-min)` | The least height of a control at the regular density step. The default is the tap size, so a regular control is as easy to press as ever. | `2.75rem` | `2.75rem` | `2.75rem` |
| `--control-height-compact` | length, 0px to 160px | `2rem` | The least height of a control at the compact density step, for dense forms and tables. It may not be under 24px (WCAG 2.5.8). | `2rem` | `2rem` | `2rem` |
| `--button-height` | length, 0px to 160px in steps of 2px | `var(--tap-min)` | The least height of a button with no density step, so a brand can draw its buttons shorter or taller than its fields, such as a 32px button. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029). A use given a tap step takes that step's size instead. The default is the tap size. | `2.75rem` | `2.75rem` | `2.75rem` |
| `--button-padding-block` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room above and below a button's words. The default is space step 2. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--button-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-4)` | The room to each side of a button's words, at the regular and roomy density steps and with no step. A text button has none. The default is space step 4. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--button-padding-inline-compact` | length, 0px to 160px in steps of 1px | `var(--space-3)` | The room to each side of a button's words at the compact density step. The default is space step 3. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--field-parts` | keyword, `full` `inside` | `full` | How tall a button or a part of a date is inside a field's frame. full (the default) gives each the whole tap size, so the frame is that and its edge. inside gives up the edge, so the frame keeps --field-height. A part is never under 24px. | `full` | `full` | `full` |
| `--choice-row` | keyword, `tap` `words` | `tap` | How tall the row of a checkbox, a radio or a switch is. tap (the default) makes it at least the tap size. words makes it as tall as its box and words, and a press still counts within 24px of height, so leave that much from the middle of one row to the middle of the next. | `tap` | `tap` | `tap` |
| `--colour-knob` | length, 0px to 160px in steps of 2px | `var(--tap-min)` | How big the knob of a colour square or strip is. A press on the square or the strip moves it, so the knob may be small. | `2.75rem` | `2.75rem` | `2.75rem` |
| `--colour-strip-height` | length, 0px to 160px in steps of 2px | `var(--tap-min)` | How thick a colour strip is. It is never under 24px, since a press lands on it. | `2.75rem` | `2.75rem` | `2.75rem` |
| `--segment-width` | length, 0px to 160px in steps of 2px | `initial` | The least width of each part of a date or a time in a segment-field, such as 24px. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029). The default, initial, leaves it unset, so a part is as wide as the tap size. | `initial` | `initial` | `initial` |
| `--field-text` | colour | `initial` | The colour of what is typed or chosen in a field, such as darker than the words of the page. The default, initial, leaves it unset, so it is the brand's text colour. | `initial` | `initial` | `initial` |
| `--table-caption-gap` | length, 0px to 160px in steps of 2px | `initial` | The room between a table and its caption, above or below it, such as 10px. The default, initial, leaves it unset: the second space step above the table and the fourth below it. | `initial` | `initial` | `initial` |
| `--label-leading` | number, 0.8 to 3, `inherit` `normal` | `initial` | The line height of a field's own label and a field group's heading, as a plain number such as 1.25, or normal to leave it to the typeface. A leading step on one label wins. The default, initial, leaves it unset, so the label keeps the line height round it, or the one for small words (--small-leading). | `initial` | `initial` | `initial` |
| `--tick-wrong-box-surface` | colour | `initial` | The fill of a tick box or a radio that is wrong and not ticked, such as a pale red. Its edge stays the danger colour. The default, initial, leaves it unset, so the box is filled as any box is. | `initial` | `initial` | `initial` |
| `--button-tone-hover` | keyword, `own` `tone` | `own` | What a secondary, quiet or text button with a tone of its own does under a pointer and pressed. own, the default, takes the look its kind has there. tone keeps its words in the tone on the fill it has at rest, and a secondary button's edge takes the tone, such as a red button that stays red. | `own` | `own` | `own` |
| `--field-height` | length, 0px to 160px in steps of 2px | `var(--tap-min)` | The least height of a field with no density step: a text field, a select, a number, date, time, file or colour field. It is apart from the button height, so a brand can draw 56px fields beside 36px buttons. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029). A use given a tap step takes that step's size instead. The default is the tap size. | `2.75rem` | `2.75rem` | `2.75rem` |
| `--control-height-roomy` | length, 0px to 160px | `3.5rem` | The least height of a control at the roomy density step, for a large button or field. It may not be smaller than the regular step. | `3.5rem` | `3.5rem` | `3.5rem` |
| `--tick-mark-width` | length, 0px to 16px in steps of 0.5px | `2px` | The width of the line that draws the tick in a ticked checkbox drawn from the brand's settings. A small length such as 2px. It is drawn in the button text colour on the action colour. | `2px` | `2px` | `2px` |
| `--tick-size` | length, 0px to 160px in steps of 2px | `1.25rem` | How wide and tall the box of a checkbox or a radio is. The row it sits in keeps the tap height, so the target stays as large. The default is 20px. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--toggle-padding-inline-compact` | length, 0px to 160px in steps of 1px | `var(--space-4)` | The room to each side of a toggle button's words at the compact density step, such as 11px. The default is space step 4, its room at any density. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--toggle-padding-block-compact` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room above and below a toggle button's words at the compact density step. With 0px it is the compact control height. The default is space step 2. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--switch-width` | length, 0px to 160px in steps of 2px | `2.75rem` | How wide a switch's track is. The knob travels the width less the height. | `2.75rem` | `2.75rem` | `2.75rem` |
| `--switch-height` | length, 0px to 160px in steps of 2px | `1.5rem` | How tall a switch's track is. Its box is never under 24px tall, so a shorter track still meets WCAG 2.5.8. | `1.5rem` | `1.5rem` | `1.5rem` |
| `--switch-thumb` | length, 0px to 160px in steps of 2px | `calc(var(--switch-height) - var(--tier-border-width) * 2 - 4px)` | How big a switch's knob is. The default fits inside the track with 2px round it. A knob larger than the track hangs over it: the switch grows by the part that hangs over, so nothing is cut off. | `calc(1.5rem - 2px * 2 - 4px)` | `calc(1.5rem - 3px * 2 - 4px)` | `calc(1.5rem - 1px * 2 - 4px)` |
| `--switch-thumb-shadow` | shadow, a step of shadow, `none` | `var(--shadow-none)` | The shadow under a switch's knob, as a box-shadow value. The default is no shadow. | `0 0 0 0 transparent` | `0 0 0 0 transparent` | `0 0 0 0 transparent` |
| `--switch-thumb-on` | colour | `var(--pick-surface)` | The colour of a switch's knob when the switch is on. The default is the surface colour of a tick box. | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--switch-track-on-mix` | share, 0% to 100% | `100%` | How much of the action colour an on switch's track is drawn in, as a percentage. 100% is the full colour; a lower share is a tint of it. The knob still shows where the switch is. | `100%` | `100%` | `100%` |
| `--halo-size` | length, a step of space | `0px` | How far a circle drawn round a checkbox or a radio, and round a switch's knob, reaches past it on hover and keyboard focus. 0px draws none. The focus ring is drawn as well, so focus stays as clear as it is. | `0px` | `0px` | `0px` |
| `--halo-tint` | colour | `transparent` | The colour of that halo. Use a faint tint of the action colour; it is drawn behind the box and never carries a word. | `transparent` | `transparent` | `transparent` |
| `--slider-track` | length, 0px to 160px in steps of 2px | `0.375rem` | How thick a slider's track is. | `0.375rem` | `0.375rem` | `0.375rem` |
| `--slider-thumb` | length, 0px to 160px in steps of 2px | `1.25rem` | How big a slider's thumb is. The slider keeps the tap height, so the target stays as large. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--max-width-tiny` | length, 0px to 3840px | `min(6rem, var(--max-width-narrow))` | The most a field or a button given the tiny step of the maxwidth scale may be wide, such as a box for a short number. It follows the narrow step when that is smaller. | `min(6rem, 12rem)` | `min(6rem, 12rem)` | `min(6rem, 12rem)` |
| `--max-width-short` | length, 0px to 3840px | `min(11rem, var(--max-width-narrow))` | The most a field, a select or a button given the short step of the maxwidth scale may be wide, such as a short list of choices. It follows the narrow step when that is smaller. | `min(11rem, 12rem)` | `min(11rem, 12rem)` | `min(11rem, 12rem)` |
| `--max-width-narrow` | length, 0px to 3840px | `12rem` | The most a field, a button or a card given the narrow step of the maxwidth scale may be wide, such as a short field on its own. It may not be wider than the regular step. | `12rem` | `12rem` | `12rem` |
| `--max-width-regular` | length, 0px to 3840px | `20rem` | The most a field, a button or a card given the regular step of the maxwidth scale may be wide. | `20rem` | `20rem` | `20rem` |
| `--max-width-wide` | length, 0px to 3840px | `24rem` | The most a field, a button or a card given the wide step of the maxwidth scale may be wide. It may not be narrower than the regular step. | `24rem` | `24rem` | `24rem` |
| `--max-width-full` | length, 0px to 3840px | `100%` | The most a field, a button or a card given the full step of the maxwidth scale may be wide: the whole width it is given. | `100%` | `100%` | `100%` |
| `--media-thumb` | length-or-share, 0px to 1200px | `96px` | The width of a picture at the thumb step. | `96px` | `96px` | `96px` |
| `--media-card` | length-or-share, 0px to 1200px | `320px` | The width of a picture at the card step. | `320px` | `320px` | `320px` |
| `--sheet-max` | length, 0px to 2160px in steps of 4px | `80dvh` | How tall a sheet that slides in from the top or the bottom may grow. | `80dvh` | `80dvh` | `80dvh` |
| `--motion-slide` | length, 0px to 400px in steps of 1px | `24px` | How far a block moves as it slides in or out. The slide, fade and rise steps of enter and leave use the other motion settings for time and pace. | `24px` | `24px` | `24px` |
| `--motion-spring` | easing | `cubic-bezier(0.34, 1.4, 0.64, 1)` | The pace of a move that springs: it goes a little past where it stops and settles back, as a CSS timing function. A drawer set to spring uses it. The default overshoots gently. | `cubic-bezier(0.34, 1.4, 0.64, 1)` | `cubic-bezier(0.34, 1.4, 0.64, 1)` | `cubic-bezier(0.34, 1.4, 0.64, 1)` |
| `--motion-nudge` | length, 0px to 32px in steps of 1px | `var(--space-1)` | How far a part of a card, such as an arrow, slides along the line when its card is hovered or focused. A small length such as 4px. 0px keeps it still. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--card-hover-lift` | length, 0px to 32px in steps of 1px | `var(--space-1)` | How far a card that reacts rises when it is hovered or something in it has focus. A small length such as 4px. 0px keeps it in place. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--card-press-lift` | length, 0px to 32px in steps of 1px | `0px` | How far a card that reacts stays raised while it is pressed. Less than the hover lift makes it look pushed in. 0px sets it back down. | `0px` | `0px` | `0px` |
| `--card-hover-line` | colour | `var(--color-action)` | The colour of the edge of a card that reacts, while it is hovered or something in it has focus. | `#2447F9` | `#C00066` | `#C9A45C` |
| `--card-hover-shadow` | shadow, a step of shadow, `none` | `0 8px 24px color-mix(in oklab, var(--color-text) 16%, transparent)` | The shadow of a card that reacts, while it is hovered or something in it has focus, as a CSS box-shadow value. none draws no shadow. | `0 8px 24px color-mix(in oklab, #111A33 16%, transparent)` | `0 8px 24px color-mix(in oklab, #000000 16%, transparent)` | `0 8px 24px color-mix(in oklab, #F3EBDD 16%, transparent)` |
| `--rule-gradient-start` | colour | `var(--color-action)` | The colour a divider drawn with the gradient line starts with, at the reading start. It blends into the end colour along the line. | `#2447F9` | `#C00066` | `#C9A45C` |
| `--rule-gradient-end` | colour | `transparent` | The colour a divider drawn with the gradient line ends with, at the reading end. transparent fades the line out. | `transparent` | `transparent` | `transparent` |
| `--rule-gradient-middle` | colour | `color-mix(in srgb, var(--rule-gradient-start), var(--rule-gradient-end))` | A colour in the middle of a gradient divider, for a line of three colours. The default is half way between its two ends, which draws as two colours do. | `color-mix(in srgb, #2447F9, transparent)` | `color-mix(in srgb, #C00066, transparent)` | `color-mix(in srgb, #C9A45C, transparent)` |
| `--qr-ink` | colour | `#000000` | The dark of a QR code. Keep it far darker than --qr-paper: a camera reads dark on light. | `#000000` | `#000000` | `#000000` |
| `--qr-paper` | colour | `#FFFFFF` | The light of a QR code and of the margin round it. | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--watermark-ink` | colour | `color-mix(in srgb, var(--color-text) 6%, transparent)` | The colour of a watermark's words, usually a faint share of the text colour. Words over it are held readable. | `color-mix(in srgb, #111A33 6%, transparent)` | `color-mix(in srgb, #000000 6%, transparent)` | `color-mix(in srgb, #F3EBDD 6%, transparent)` |
| `--watermark-picture-strength` | number, 0 to 0.15 | `0.15` | How strongly a watermark's picture is drawn, from 0 to 1. The words over it must stay readable, so it may be fainter than the default and never stronger. | `0.15` | `0.15` | `0.15` |
| `--panel-small` | length, 0px to 3840px | `24rem` | The width of a dialog or a drawer at the small step of the panel scale. The default is the width of a side drawer. | `24rem` | `24rem` | `24rem` |
| `--panel-regular` | length, 0px to 3840px | `32rem` | The width of a dialog or a drawer at the regular step of the panel scale. The default is the width of a dialog. | `32rem` | `32rem` | `32rem` |
| `--panel-large` | length, 0px to 3840px | `48rem` | The width of a dialog or a drawer at the large step of the panel scale. | `48rem` | `48rem` | `48rem` |
| `--panel-half` | length, 0px to 3840px | `max(50vw, var(--panel-regular))` | The width of a dialog or a drawer at the half step of the panel scale: half the screen, and never less than the regular step. | `max(50vw, 32rem)` | `max(50vw, 32rem)` | `max(50vw, 32rem)` |
| `--panel-full` | length, 0px to 3840px | `100%` | The width of a dialog or a drawer at the full step of the panel scale. A panel at this step fills the whole screen. | `100%` | `100%` | `100%` |
| `--leading-tight` | number, 0.8 to 3 | `1.1` | The tight step of the leading scale: how far apart lines are for big words such as a heading. A plain number, a share of the size of the words (IR516). | `1.1` | `1` | `1.15` |
| `--leading-snug` | number, 0.8 to 3 | `1.3` | The snug step of the leading scale: lines a little closer than body text, such as a lede or a card title. A plain number. | `1.3` | `1.25` | `1.35` |
| `--leading-normal` | number, 0.8 to 3 | `1.5` | The normal step of the leading scale: how far apart the lines of body text are. A plain number. | `1.5` | `1.5` | `1.6` |
| `--leading-loose` | number, 0.8 to 3 | `1.75` | The loose step of the leading scale: lines set wide apart, for long reading. A plain number. | `1.75` | `1.7` | `1.85` |
| `--tracking-tight` | tracking, -0.1em to 0.5em | `-0.02em` | The tight step of the tracking scale: letters drawn closer, for big words. A length in em, or 0 (IR516). | `-0.02em` | `-0.01em` | `-0.01em` |
| `--tracking-normal` | tracking, -0.1em to 0.5em | `0em` | The normal step of the tracking scale: the letter spacing the typeface comes with. A length in em, or 0. | `0em` | `0em` | `0.01em` |
| `--tracking-wide` | tracking, -0.1em to 0.5em | `0.05em` | The wide step of the tracking scale: letters drawn a little apart, such as small words in capitals. A length in em. | `0.04em` | `0.05em` | `0.08em` |
| `--tracking-wider` | tracking, -0.1em to 0.5em | `0.12em` | The wider step of the tracking scale: letters drawn well apart, such as a short line in capitals above a heading. A length in em. | `0.1em` | `0.12em` | `0.18em` |
| `--button-bare-surface` | colour | `var(--color-surface)` | The fill of a button at the text step of the emphasis scale, a button drawn as words alone. The default is the page colour. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-bare-text` | colour | `var(--color-action)` | The words of a button at the text step of the emphasis scale. They must be readable on its fill (4.5). The default is the action colour. | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-bare-border-color` | colour | `var(--button-bare-surface)` | The edge of a button at the text step of the emphasis scale. It has no edge of its own, so the default is its fill. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--heading-1-case` | keyword, `none` `uppercase` `lowercase` `capitalize` | `var(--heading-case)` | The case of a rank 1 heading, such as uppercase. The default is the case of every heading. | `none` | `uppercase` | `none` |
| `--heading-2-case` | keyword, `none` `uppercase` `lowercase` `capitalize` | `var(--heading-case)` | The case of a rank 2 heading. The default is the case of every heading. | `none` | `uppercase` | `none` |
| `--heading-3-case` | keyword, `none` `uppercase` `lowercase` `capitalize` | `var(--heading-case)` | The case of a rank 3 heading. The default is the case of every heading. | `none` | `uppercase` | `none` |
| `--heading-4-case` | keyword, `none` `uppercase` `lowercase` `capitalize` | `var(--heading-case)` | The case of a rank 4 heading, such as uppercase for a small line above a section. The default is the case of every heading. | `none` | `uppercase` | `none` |
| `--heading-1-tracking` | tracking, -0.1em to 0.5em | `var(--heading-tracking)` | The letter spacing of a rank 1 heading. The default is the letter spacing of every heading. | `-0.01em` | `0` | `0.01em` |
| `--heading-2-tracking` | tracking, -0.1em to 0.5em | `var(--heading-tracking)` | The letter spacing of a rank 2 heading. The default is the letter spacing of every heading. | `-0.01em` | `0` | `0.01em` |
| `--heading-3-tracking` | tracking, -0.1em to 0.5em | `var(--heading-tracking)` | The letter spacing of a rank 3 heading. The default is the letter spacing of every heading. | `-0.01em` | `0` | `0.01em` |
| `--heading-4-tracking` | tracking, -0.1em to 0.5em | `var(--heading-tracking)` | The letter spacing of a rank 4 heading. The default is the letter spacing of every heading. | `-0.01em` | `0` | `0.01em` |
| `--letter-smoothing` | keyword, `auto` `antialiased` | `auto` | How the edges of letters are smoothed. antialiased draws them a little thinner, in the browsers that take it (on a Mac or an iPhone). Everything in the brand follows it, the words in a drawing too. auto, the default, writes nothing, so the site's own choice stands. | `auto` | `auto` | `auto` |
| `--font-synthesis` | synthesis | `auto` | Whether the browser may draw a bold or an italic the font does not have, as a CSS font-synthesis value: none, or any of weight, style, small-caps and position. auto, the default, writes nothing, so the site's own choice stands. | `auto` | `auto` | `auto` |
| `--icon-size-small-5` | length, 0px to 160px | `calc((var(--icon-size-small) + var(--icon-size)) / 2)` | How big a symbol is at the small-5 step of the icon scale, between small and regular. The default is half way between the two. | `calc((1rem + 1.25rem) / 2)` | `calc((1rem + 1.25rem) / 2)` | `calc((1rem + 1.25rem) / 2)` |
| `--icon-size-small-75` | length, 0px to 160px | `calc((var(--icon-size-small) + var(--icon-size) * 3) / 4)` | How big a symbol is at the small-75 step of the icon scale, between small-5 and regular. The default is three quarters of the way from small to regular. | `calc((1rem + 1.25rem * 3) / 4)` | `calc((1rem + 1.25rem * 3) / 4)` | `calc((1rem + 1.25rem * 3) / 4)` |
| `--icon-size-regular-5` | length, 0px to 160px | `calc((var(--icon-size) + var(--icon-size-large)) / 2)` | How big a symbol is at the regular-5 step of the icon scale, between regular and large. The default is half way between them. | `calc((1.25rem + 2rem) / 2)` | `calc((1.25rem + 2rem) / 2)` | `calc((1.25rem + 2rem) / 2)` |
| `--icon-size-tiny` | length, 0px to 160px | `0.875rem` | How big a symbol is at the tiny step of the icon scale, for a mark in a long list. It may not be larger than the small step. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--toggle-hover-tint` | share, 0% to 100% | `0%` | How much of a toggle button's own words colour fills it while a pointer is on it, such as 8%. 0%, the default, draws none. The words and symbols must stay readable on it. | `0%` | `0%` | `0%` |
| `--chosen-surface` | colour | `initial` | The fill behind a chosen control: a pressed toggle button, the chosen segment of a row, and a picked card. Left unset, they take --pick-surface, the fill of a tick box. Set it to give the chosen control a fill of its own, such as a near-black one, and leave the tick boxes as they are. | `initial` | `initial` | `initial` |
| `--chosen-text` | colour | `initial` | The colour of the words and icons on a chosen control: a pressed toggle button, the chosen segment of a row, and a picked card. Left unset, they keep the colours they have. Set, every word in them takes this colour, and a picked card draws what it holds as an inverse panel does. It must reach 4.5 on the chosen fill. | `initial` | `initial` | `initial` |
| `--chosen-line` | colour | `initial` | The colour of the edge of a chosen control: a pressed toggle button, the chosen segment of a row, and a picked card. Left unset, it takes --pick-line, the outline of a tick box. Set it to draw the edge in the colour of the chosen fill. It must be seen on the page (3). | `initial` | `initial` | `initial` |
| `--chosen-weight` | weight, 100 to 900, `inherit` | `initial` | How heavy the words of a chosen control are, as a font weight: the chosen segment of a row, a pressed toggle button and a picked day. Left unset, a segment and a day are bold (700) and a toggle button keeps --button-weight. A chosen control is also marked by its edge, fill or tick, so it never rests on colour. | `initial` | `initial` | `initial` |
| `--toggle-surface` | colour | `initial` | The fill of a toggle button that is not pressed. Left unset, it takes the page's surface. Words must reach 4.5 on it, and disabled words 3. It is not drawn inside a dark area or on a picked card, where the button takes the fill of the place it is in. | `initial` | `initial` | `initial` |
| `--reason-place` | keyword, `below` `beside` `request` | `below` | Where a disabled button, tick, switch or typed field says why: below it (below, the default), or beside it where the line has room, and below it otherwise (beside), or in a box on focus, hover or a touch press, taking no room (request). A radio keeps its reason in sight. A button with its reason beside it is as wide as its words. | `below` | `below` | `below` |
| `--required-mark` | keyword, `none` `asterisk` `asterisk-danger` | `none` | What marks the label of a required field: nothing (none, the default), an asterisk in the label's own colour (asterisk) or in the danger colour (asterisk-danger). A screen reader does not read it: the field itself is heard as required. | `none` | `none` | `none` |
| `--required-mark-place` | keyword, `end` `start` | `end` | Where the required mark of a field's own label stands: after the words (end, the default) or before them (start). | `end` | `end` | `end` |
| `--term-width` | length, 0px to 1200px in steps of 4px | `12rem` | How wide the names column of a list of terms is on a wide container, such as 12rem. The definitions take the rest. | `12rem` | `12rem` | `12rem` |
| `--menu-width-min` | length, 0px to 1200px in steps of 4px | `12rem` | The least width of a menu of actions, such as 12rem. A menu grows to fit its longest item. | `12rem` | `12rem` | `12rem` |
| `--menu-list-width-min` | length, 0px to 1200px in steps of 4px | `var(--menu-width-min)` | The least width of a list of menu rows drawn on its own, a stack with the menu look. The default is the menu width. A brand whose menu card holds its own least width, and whose bare list should not widen it, sets 0px. | `12rem` | `12rem` | `12rem` |
| `--menu-row-size` | length, 0px to 48px in steps of 0.5px | `var(--text-small)` | The size of the words of a menu's rows. The default is the small text size. | `0.8125rem` | `0.8125rem` | `0.8125rem` |
| `--drawer-width` | length, 0px to 1200px in steps of 4px | `24rem` | How wide a drawer that slides in from the start or the end is, such as 24rem. It is never wider than the screen. | `24rem` | `24rem` | `24rem` |
| `--overlay-width-max` | length, 0px to 1200px in steps of 4px | `24rem` | The widest a popover or a list of choices may grow, such as 24rem. It always keeps a margin from the screen edges. | `24rem` | `24rem` | `24rem` |
| `--list-height-max` | length, 0px to 2160px in steps of 4px | `18rem` | The tallest a list of choices may grow before it scrolls, such as 18rem. | `18rem` | `18rem` | `18rem` |
| `--sidebar-width` | length, 0px to 1200px in steps of 4px | `16rem` | The widest a sidebar of links is when it is open, such as 16rem. The side column of columns with proportions side:rest or rest:side is as wide, unless the brand sets --side-column-width or the columns name a sidewidth. | `16rem` | `16rem` | `16rem` |
| `--side-column-width` | length, 0px to 1200px in steps of 4px | `var(--sidebar-width)` | The width of the side column of columns with proportions side:rest or rest:side that name no sidewidth, such as a list beside what is picked from it, 20rem. The default is --sidebar-width, so a brand sets it only when that column is not as wide as its side bar. | `16rem` | `16rem` | `16rem` |
| `--side-item-room` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room at the start and end inside a link and a group heading of a navigation down the side of a page (a region with look side), where its icon and words start. The default is step 2 of the space scale. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--side-item-room-block` | length, 0px to 160px in steps of 0.5px | `initial` | The room above and below the words of a row in a navigation down the side of a page (a region with look side): a link, a button drawn as words, and a group heading. The row is then as tall as one line of its words with that room, and never under 24px. 10px round a 21px line is a 41px row. The default, initial, leaves it unset, so a link is as tall as --row-height, a button as --tap-min and a heading as --group-label-height. A link or a button with a tap step of its own keeps it. | `initial` | `initial` | `initial` |
| `--side-item-gap` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room between the icon and the words of a link in a navigation down the side of a page (a region with look side), and between its words and a count beside them. The default is step 2 of the space scale. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--button-hover-surface` | colour | `var(--mark-surface)` | The fill of a primary button under a pointer, such as a coloured edge on a pill. The default is its fill at rest, so nothing changes. | `#1A35C4` | `#C00066` | `#C9A45C` |
| `--button-press-surface` | colour | `var(--button-hover-surface)` | The fill of a primary button while it is pressed. The default is its fill under a pointer. | `#1A35C4` | `#C00066` | `#C9A45C` |
| `--button-hover-text` | colour | `var(--mark-text)` | The words of a primary button under a pointer, such as a coloured edge on a pill. They must be readable on its fill under a pointer (4.5). The default is its words at rest, so nothing changes. | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--button-press-text` | colour | `var(--button-hover-text)` | The words of a primary button while it is pressed. They must be readable on its fill while pressed (4.5). The default is its words under a pointer. | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--button-hover-border-color` | colour | `var(--button-border-color)` | The edge of a primary button under a pointer, such as a coloured edge on a pill. It must be seen on the page (3). The default is its edge at rest, so nothing changes. | `#1A35C4` | `#000000` | `#C9A45C` |
| `--button-press-border-color` | colour | `var(--button-hover-border-color)` | The edge of a primary button while it is pressed. It must be seen on the page (3). The default is its edge under a pointer. | `#1A35C4` | `#000000` | `#C9A45C` |
| `--button-secondary-hover-surface` | colour | `var(--button-secondary-surface)` | The fill of a secondary button under a pointer, such as a coloured edge on a pill. The default is its fill at rest, so nothing changes. | `#EEF1FD` | `#000000` | `#10261E` |
| `--button-secondary-press-surface` | colour | `var(--button-secondary-hover-surface)` | The fill of a secondary button while it is pressed. The default is its fill under a pointer. | `#EEF1FD` | `#000000` | `#10261E` |
| `--button-secondary-hover-text` | colour | `var(--button-secondary-text)` | The words of a secondary button under a pointer, such as a coloured edge on a pill. They must be readable on its fill under a pointer (4.5). The default is its words at rest, so nothing changes. | `#111A33` | `#FFE600` | `#F3EBDD` |
| `--button-secondary-press-text` | colour | `var(--button-secondary-hover-text)` | The words of a secondary button while it is pressed. They must be readable on its fill while pressed (4.5). The default is its words under a pointer. | `#111A33` | `#FFE600` | `#F3EBDD` |
| `--button-secondary-hover-border-color` | colour | `var(--button-secondary-border-color)` | The edge of a secondary button under a pointer, such as a coloured edge on a pill. It must be seen on the page (3). The default is its edge at rest, so nothing changes. | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-secondary-press-border-color` | colour | `var(--button-secondary-hover-border-color)` | The edge of a secondary button while it is pressed. It must be seen on the page (3). The default is its edge under a pointer. | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-quiet-hover-surface` | colour | `var(--button-quiet-surface)` | The fill of a quiet button under a pointer, such as a coloured edge on a pill. The default is its fill at rest, so nothing changes. | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |
| `--button-quiet-press-surface` | colour | `var(--button-quiet-hover-surface)` | The fill of a quiet button while it is pressed. The default is its fill under a pointer. | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |
| `--button-quiet-hover-text` | colour | `var(--button-quiet-text)` | The words of a quiet button under a pointer, such as a coloured edge on a pill. They must be readable on its fill under a pointer (4.5). The default is its words at rest, so nothing changes. | `#1A35C4` | `#000000` | `#DDBD7E` |
| `--button-quiet-press-text` | colour | `var(--button-quiet-hover-text)` | The words of a quiet button while it is pressed. They must be readable on its fill while pressed (4.5). The default is its words under a pointer. | `#1A35C4` | `#000000` | `#DDBD7E` |
| `--button-quiet-hover-border-color` | colour | `var(--button-quiet-border-color)` | The edge of a quiet button under a pointer, such as a coloured edge on a pill. It has no edge of its own, so this is not drawn. The default is its edge at rest, so nothing changes. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-quiet-press-border-color` | colour | `var(--button-quiet-hover-border-color)` | The edge of a quiet button while it is pressed. It has no edge of its own, so this is not drawn. The default is its edge under a pointer. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-danger-hover-surface` | colour | `var(--button-danger-surface)` | The fill of a danger button under a pointer, such as a coloured edge on a pill. The default is its fill at rest, so nothing changes. | `#8C1D17` | `#000000` | `#F3EBDD` |
| `--button-danger-press-surface` | colour | `var(--button-danger-hover-surface)` | The fill of a danger button while it is pressed. The default is its fill under a pointer. | `#8C1D17` | `#000000` | `#F3EBDD` |
| `--button-danger-hover-text` | colour | `var(--button-danger-text)` | The words of a danger button under a pointer, such as a coloured edge on a pill. They must be readable on its fill under a pointer (4.5). The default is its words at rest, so nothing changes. | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--button-danger-press-text` | colour | `var(--button-danger-hover-text)` | The words of a danger button while it is pressed. They must be readable on its fill while pressed (4.5). The default is its words under a pointer. | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--button-danger-hover-border-color` | colour | `var(--button-danger-border-color)` | The edge of a danger button under a pointer, such as a coloured edge on a pill. It must be seen on the page (3). The default is its edge at rest, so nothing changes. | `#8C1D17` | `#000000` | `#F3EBDD` |
| `--button-danger-press-border-color` | colour | `var(--button-danger-hover-border-color)` | The edge of a danger button while it is pressed. It must be seen on the page (3). The default is its edge under a pointer. | `#8C1D17` | `#000000` | `#F3EBDD` |
| `--button-bare-hover-surface` | colour | `var(--button-bare-surface)` | The fill of a button drawn as words alone under a pointer, such as a coloured edge on a pill. The default is its fill at rest, so nothing changes. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--menubar-hover-surface` | colour | `var(--button-bare-hover-surface)` | The fill of a menu bar's button under a pointer, where it is drawn as words alone. The default is what any such button takes. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--menubar-open-surface` | colour | `var(--button-bare-surface)` | The fill of a menu bar's button while its menu is open, where it is drawn as words alone. The default is its fill at rest. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-bare-press-surface` | colour | `var(--button-bare-hover-surface)` | The fill of a button drawn as words alone while it is pressed. The default is its fill under a pointer. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-bare-hover-text` | colour | `var(--button-bare-text)` | The words of a button drawn as words alone under a pointer, such as a coloured edge on a pill. They must be readable on its fill under a pointer (4.5). The default is its words at rest, so nothing changes. | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-bare-press-text` | colour | `var(--button-bare-hover-text)` | The words of a button drawn as words alone while it is pressed. They must be readable on its fill while pressed (4.5). The default is its words under a pointer. | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-bare-hover-border-color` | colour | `var(--button-bare-border-color)` | The edge of a button drawn as words alone under a pointer, such as a coloured edge on a pill. It has no edge of its own, so this is not drawn. The default is its edge at rest, so nothing changes. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-bare-press-border-color` | colour | `var(--button-bare-hover-border-color)` | The edge of a button drawn as words alone while it is pressed. It has no edge of its own, so this is not drawn. The default is its edge under a pointer. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--page-backdrop-1` | colour | `transparent` | The colour of glow 1 of the page backdrop: a soft radial glow the page frame draws behind everything, fading to nothing at its edge. One colour, usually a see-through brand colour such as color-mix(in srgb, var(--palette-cyan) 14%, transparent) (IR518). Every floor on the page must still hold where the glows are strongest (IR505). It is not drawn in print or in forced colours. transparent turns it off. | `color-mix(in srgb, #2447F9 3%, transparent)` | `transparent` | `transparent` |
| `--page-backdrop-1-at` | place | `0% 0%` | Where the middle of glow 1 sits on the page: one or two of a percentage, a length, left, center, right, top or bottom, across then down, such as 20% 0% (IR518). | `0% 0%` | `0% 0%` | `0% 0%` |
| `--page-backdrop-1-size` | extent | `60% 50%` | How far glow 1 reaches before it fades out: one length for a circle, such as 40rem, or two lengths or percentages of the page for an ellipse, across then down, such as 60% 50% (IR518). | `55% 40%` | `60% 50%` | `60% 50%` |
| `--page-backdrop-2` | colour | `transparent` | The colour of glow 2 of the page backdrop: a soft radial glow the page frame draws behind everything, fading to nothing at its edge. One colour, usually a see-through brand colour such as color-mix(in srgb, var(--palette-cyan) 14%, transparent) (IR518). Every floor on the page must still hold where the glows are strongest (IR505). It is not drawn in print or in forced colours. transparent turns it off. | `color-mix(in srgb, #0E7C66 3%, transparent)` | `transparent` | `transparent` |
| `--page-backdrop-2-at` | place | `100% 0%` | Where the middle of glow 2 sits on the page: one or two of a percentage, a length, left, center, right, top or bottom, across then down, such as 20% 0% (IR518). | `100% 0%` | `100% 0%` | `100% 0%` |
| `--page-backdrop-2-size` | extent | `60% 50%` | How far glow 2 reaches before it fades out: one length for a circle, such as 40rem, or two lengths or percentages of the page for an ellipse, across then down, such as 60% 50% (IR518). | `45% 35%` | `60% 50%` | `60% 50%` |
| `--page-backdrop-3` | colour | `transparent` | The colour of glow 3 of the page backdrop: a soft radial glow the page frame draws behind everything, fading to nothing at its edge. One colour, usually a see-through brand colour such as color-mix(in srgb, var(--palette-cyan) 14%, transparent) (IR518). Every floor on the page must still hold where the glows are strongest (IR505). It is not drawn in print or in forced colours. transparent turns it off. | `transparent` | `transparent` | `transparent` |
| `--page-backdrop-3-at` | place | `50% 100%` | Where the middle of glow 3 sits on the page: one or two of a percentage, a length, left, center, right, top or bottom, across then down, such as 20% 0% (IR518). | `50% 100%` | `50% 100%` | `50% 100%` |
| `--page-backdrop-3-size` | extent | `60% 50%` | How far glow 3 reaches before it fades out: one length for a circle, such as 40rem, or two lengths or percentages of the page for an ellipse, across then down, such as 60% 50% (IR518). | `60% 50%` | `60% 50%` | `60% 50%` |
| `--print-ink` | colour | `#000000` | The colour of words on paper (record 0032). The paper is always white, so a dark brand prints dark on white. Every word the brand draws in its text colour, and every word on a surface, prints in it. It must be readable on white: at least 4.5 (IR522). | `#000000` | `#000000` | `#000000` |
| `--print-muted` | colour | `#4D4D4D` | The colour of quieter words on paper, such as a caption, a hint or a disabled control. It must be readable on white: at least 4.5 (IR522). | `#4D4D4D` | `#4D4D4D` | `#4D4D4D` |
| `--print-action` | colour | `var(--print-ink)` | The colour of links on paper. Each link prints its address after its words, so it need not stand out by colour. It must be readable on white: at least 4.5 (IR522). | `#000000` | `#000000` | `#000000` |
| `--print-line` | colour | `#767676` | The colour of edges and lines on paper: a card's border, a divider, a field's edge. It must be seen on white: at least 3 (IR522). | `#767676` | `#767676` | `#767676` |
| `--print-text-size` | length, 0px to 48px in steps of 0.5pt | `11pt` | The size of body text on paper, in pt, px or rem, such as 11pt. One size for every screen and phone, sized for the page. It may not be under 10.5pt (14px), the floor for body text (record 0030, IR523). | `11pt` | `11pt` | `11pt` |
| `--print-margin` | margin, 0mm to 100mm | `18mm` | The margins of the printed page: one to four lengths in mm, cm, in, pt or px, as the CSS margin property takes them, such as 18mm or 20mm 15mm. The page's default brand sets them for the whole page. None may be under 5mm, where a printer cannot reach (IR523). | `18mm` | `18mm` | `18mm` |
| `--print-data-1` | colour | `var(--data-1)` | Data colour 1 on paper (record 0032). The paper is white, so a dark brand whose data colours are light gives darker ones here. It must be seen on white (3) and hold the words on it (4.5) (IR522). The default is the screen colour. | `#275DA7` | `#224F8F` | `#275DA7` |
| `--print-data-1-text` | colour | `var(--data-1-text)` | The words on data colour 1 on paper. They must be readable on --print-data-1: at least 4.5 (IR522). The default is the screen colour. | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--print-data-2` | colour | `var(--data-2)` | Data colour 2 on paper (record 0032). The paper is white, so a dark brand whose data colours are light gives darker ones here. It must be seen on white (3) and hold the words on it (4.5) (IR522). The default is the screen colour. | `#196B3B` | `#165C33` | `#196B3B` |
| `--print-data-2-text` | colour | `var(--data-2-text)` | The words on data colour 2 on paper. They must be readable on --print-data-2: at least 4.5 (IR522). The default is the screen colour. | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--print-data-3` | colour | `var(--data-3)` | Data colour 3 on paper (record 0032). The paper is white, so a dark brand whose data colours are light gives darker ones here. It must be seen on white (3) and hold the words on it (4.5) (IR522). The default is the screen colour. | `#B47B2A` | `#A57127` | `#A87327` |
| `--print-data-3-text` | colour | `var(--data-3-text)` | The words on data colour 3 on paper. They must be readable on --print-data-3: at least 4.5 (IR522). The default is the screen colour. | `#000000` | `#000000` | `#000000` |
| `--print-data-4` | colour | `var(--data-4)` | Data colour 4 on paper (record 0032). The paper is white, so a dark brand whose data colours are light gives darker ones here. It must be seen on white (3) and hold the words on it (4.5) (IR522). The default is the screen colour. | `#AB285F` | `#932352` | `#AB285F` |
| `--print-data-4-text` | colour | `var(--data-4-text)` | The words on data colour 4 on paper. They must be readable on --print-data-4: at least 4.5 (IR522). The default is the screen colour. | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--print-data-5` | colour | `var(--data-5)` | Data colour 5 on paper (record 0032). The paper is white, so a dark brand whose data colours are light gives darker ones here. It must be seen on white (3) and hold the words on it (4.5) (IR522). The default is the screen colour. | `#7F30CD` | `#6D29B1` | `#7F30CD` |
| `--print-data-5-text` | colour | `var(--data-5-text)` | The words on data colour 5 on paper. They must be readable on --print-data-5: at least 4.5 (IR522). The default is the screen colour. | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--print-data-6` | colour | `var(--data-6)` | Data colour 6 on paper (record 0032). The paper is white, so a dark brand whose data colours are light gives darker ones here. It must be seen on white (3) and hold the words on it (4.5) (IR522). The default is the screen colour. | `#239595` | `#208989` | `#218B8B` |
| `--print-data-6-text` | colour | `var(--data-6-text)` | The words on data colour 6 on paper. They must be readable on --print-data-6: at least 4.5 (IR522). The default is the screen colour. | `#000000` | `#000000` | `#000000` |
| `--print-data-7` | colour | `var(--data-7)` | Data colour 7 on paper (record 0032). The paper is white, so a dark brand whose data colours are light gives darker ones here. It must be seen on white (3) and hold the words on it (4.5) (IR522). The default is the screen colour. | `#655F18` | `#575114` | `#655F18` |
| `--print-data-7-text` | colour | `var(--data-7-text)` | The words on data colour 7 on paper. They must be readable on --print-data-7: at least 4.5 (IR522). The default is the screen colour. | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--print-data-8` | colour | `var(--data-8)` | Data colour 8 on paper (record 0032). The paper is white, so a dark brand whose data colours are light gives darker ones here. It must be seen on white (3) and hold the words on it (4.5) (IR522). The default is the screen colour. | `#B02929` | `#982424` | `#B02929` |
| `--print-data-8-text` | colour | `var(--data-8-text)` | The words on data colour 8 on paper. They must be readable on --print-data-8: at least 4.5 (IR522). The default is the screen colour. | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--page-padding` | length, 0px to 320px in steps of 1px | `var(--space-5)` | The room round a page set to full, between the screen's edge and the page's blocks. A setting of its own, apart from the space steps, so a page's edge can be matched without moving a step other blocks share. It may follow the width of the screen, such as clamp(2rem, 4vw, 3rem). The default is space step 5. | `2rem` | `2rem` | `2rem` |
| `--page-grain` | number, 0 to 1 | `0` | How strong the grain over the page backdrop is: a number from 0 to 1, where 0 is none (IR518). The grain is a fine noise the product draws in --page-grain-color, over the glows and under every word. Every floor on the page must still hold where the grain is at its strongest (IR505). It is not drawn in print, in forced colours, or for a person who asked for less data. The default is 0. | `0` | `0` | `0.04` |
| `--page-grain-color` | colour | `var(--color-text)` | The colour of the grain over the page backdrop: one colour the check can read (IR518), usually the text colour or white. The default is the text colour. | `#111A33` | `#000000` | `#F3EBDD` |
| `--page-grain-size` | length, 1px to 1000px in steps of 4px | `180px` | How large one tile of the grain is, as one length such as 180px (IR518). Smaller is finer. | `180px` | `180px` | `160px` |
| `--selection-surface` | colour | `var(--mark-surface)` | The fill behind words a person selects on a drawn page. Its words, --selection-text, must be readable on it (4.5). The default is the highlight's fill, --mark-surface. | `#FFE9A8` | `#000000` | `#C9A45C` |
| `--selection-text` | colour | `var(--mark-text)` | The colour of words a person selects on a drawn page, on --selection-surface (4.5). The default is the highlight's words, --mark-text. | `#111A33` | `#FFE600` | `#10261E` |
| `--dialog-fade` | length, 0px to 160px in steps of 1px | `var(--space-4)` | How tall the fade at the end of a dialog's scrolling part is, from the dialog's surface colour to clear, to show there is more to scroll. It goes once the part is scrolled to its end, so it never covers words that cannot be scrolled to, and it is not drawn in forced colours. 0px turns it off. The default is the fourth space step. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--inverse-panel` | colour | `var(--color-text)` | The fill of a panel on the inverse surface, such as a light panel on a dark page. Its words are --inverse-text, and must reach 4.5 on it. The default is the page's text colour, the page's own pair turned round. On a dark side that is a light panel, so a side says here what its own is (IR547). | `#111A33` | `#000000` | `#F3EBDD` |
| `--inverse-text` | colour | `var(--color-surface)` | The words of an inverse panel, and every edge, field, tick and badge drawn on it. They must reach 4.5 on --inverse-panel and on --inverse-raised. The default is the page's surface colour. A dark side with a deep panel sets light words here. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--inverse-accent` | colour | `var(--inverse-text)` | The accent colour inside an inverse panel: coloured titles, rules and words keep a colour of the brand's instead of turning into the panel's words. It must reach 4.5 on --inverse-panel. The default is --inverse-text, the panel's own words. | `#5EEAD4` | `#FFE600` | `#10261E` |
| `--inverse-raised` | colour | `var(--inverse-panel)` | The fill of a card inside an inverse panel, such as a light card on a grey panel. Its words are --inverse-text, and must reach 4.5 on it. The default is --inverse-panel, so a card is drawn on the panel's own colour. | `#1F2B4F` | `#000000` | `#F3EBDD` |
| `--inverse-button-surface` | colour | `var(--inverse-text)` | The fill of a primary button on the inverse surface, such as a dark side bar that keeps the action colour. The default is --inverse-text, the panel's words. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--inverse-button-text` | colour | `var(--inverse-panel)` | The words of a primary button on the inverse surface. They must reach 4.5 on --inverse-button-surface. The default is --inverse-panel. | `#111A33` | `#000000` | `#F3EBDD` |
| `--inverse-quiet-surface` | colour | `var(--button-quiet-surface)` | The fill of a quiet button on the inverse surface, such as transparent. The default is the quiet button's own fill. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--inverse-quiet-text` | colour | `var(--button-quiet-text)` | The words of a quiet button on the inverse surface. With a transparent fill they are read on the panel. The default is the quiet button's own words. | `#2447F9` | `#000000` | `#C9A45C` |
| `--inverse-quiet-hover-surface` | colour | `var(--button-quiet-hover-surface)` | The fill of a quiet button on the inverse surface under a pointer and while pressed. The default is the quiet button's own. | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |
| `--inverse-quiet-hover-text` | colour | `var(--button-quiet-hover-text)` | The words of a quiet button on the inverse surface under a pointer and while pressed. The default is the quiet button's own. | `#1A35C4` | `#000000` | `#DDBD7E` |
| `--nav-current-surface` | colour | `initial` | The fill of the current item of a navigation down a side. Left unset, the highlight surface. | `initial` | `initial` | `initial` |
| `--nav-current-text` | colour | `initial` | The words of the current item of a navigation down a side. Left unset, the words' colour. | `initial` | `initial` | `initial` |
| `--button-press-shift` | length, 0px to 4px in steps of 0.5px | `initial` | How far a button moves down while it is pressed, such as 1px. Left unset, it does not move. | `initial` | `initial` | `initial` |
| `--key-edge-foot` | length, 0px to 8px in steps of 0.5px | `initial` | How thick the lower edge of a keyboard key is, such as 3px. Left unset, twice the rule width. | `initial` | `initial` | `initial` |
| `--tag-height-compact` | length, 0px to 160px in steps of 2px | `1.25rem` | The least height of a tag at the compact density, such as a small chip. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--tag-height-roomy` | length, 0px to 160px in steps of 2px | `2rem` | The least height of a tag at the roomy density. | `2rem` | `2rem` | `2rem` |
| `--nav-current-weight` | weight, 100 to 900 | `600` | The weight of the words of the current item of a navigation down a side. The default is 600, semibold. A brand that sets 400 marks it by its fill and its bar alone. | `600` | `600` | `600` |
| `--nav-current-mark` | colour | `initial` | The mark down the start edge of the current item of a navigation down a side. Left unset, the action colour. | `initial` | `initial` | `initial` |
| `--side-link-text` | colour | `initial` | The words of a link in a side navigation (a region with look side) at rest, for a link with no tone of its own. Under a pointer it takes the words' colour, and current it takes --nav-current-text. At least 4.5 on every surface a side bar is drawn on. Left unset, the words' colour. | `initial` | `initial` | `initial` |
| `--inverse-muted` | colour | `initial` | Muted words on the inverse surface, such as a quiet link in a dark side bar (tone muted). Left unset, the words' colour there, --inverse-text. At least 4.5 on the panel and on a card inside it. | `initial` | `initial` | `initial` |
| `--inverse-nav-current-surface` | colour | `initial` | The fill of the current item of a navigation on the inverse surface. Left unset, the panel, so the mark and the weight say it. | `initial` | `initial` | `initial` |
| `--inverse-nav-current-mark` | colour | `initial` | The mark down the start edge of the current item of a side navigation on the inverse surface, such as a bright line in a dark side bar. Left unset, the words' colour there. It must be seen (3) on the item's fill. transparent draws no mark, and then the fill must be seen (3) on the panel, so something always shows the current page. | `initial` | `initial` | `initial` |
| `--inverse-side-link-text` | colour | `initial` | The words of a link in a side navigation on the inverse surface at rest, such as a soft grey in a dark side bar, for a link with no tone of its own. At least 4.5 on the panel and on a card inside it. Left unset, the words' colour there. | `initial` | `initial` | `initial` |
| `--inverse-line` | colour | `var(--color-muted)` | The colour of edges and rules between parts inside an inverse panel, such as a card's edge. The default is the page's muted colour. | `#3B4A75` | `#1C1C1C` | `#B9B4A6` |
| `--wash-muted` | colour | `color-mix(in srgb, var(--color-text) 6%, var(--color-surface))` | The fill of the muted wash (a quiet fill for a secondary label). Words on it use --wash-muted-text, at least 4.5 against it. | `color-mix(in srgb, #111A33 6%, #FFFFFF)` | `color-mix(in srgb, #000000 6%, #FFE600)` | `color-mix(in srgb, #F3EBDD 6%, #10261E)` |
| `--wash-muted-text` | colour | `var(--color-text)` | The words on the muted wash. At least 4.5 against --wash-muted. | `#111A33` | `#000000` | `#F3EBDD` |
| `--wash-danger` | colour | `color-mix(in srgb, var(--color-danger) 12%, var(--color-surface))` | The fill of the danger wash (a tint of the danger colour). Words on it use --wash-danger-text, at least 4.5 against it. | `color-mix(in srgb, #B3261E 12%, #FFFFFF)` | `color-mix(in srgb, #9E0031 12%, #FFE600)` | `color-mix(in srgb, #F2A08C 12%, #10261E)` |
| `--wash-danger-text` | colour | `color-mix(in srgb, var(--color-danger) 70%, var(--color-text))` | The words on the danger wash. At least 4.5 against --wash-danger. | `color-mix(in srgb, #B3261E 70%, #111A33)` | `color-mix(in srgb, #9E0031 70%, #000000)` | `color-mix(in srgb, #F2A08C 70%, #F3EBDD)` |
| `--wash-clear` | colour | `transparent` | The fill of the clear wash (no fill, for an outlined label). Words on it use --wash-clear-text, at least 4.5 against it. | `transparent` | `transparent` | `transparent` |
| `--wash-clear-text` | colour | `var(--color-text)` | The words on the clear wash. At least 4.5 against --wash-clear. | `#111A33` | `#000000` | `#F3EBDD` |
| `--wash-action` | colour | `var(--color-action)` | The fill of the action wash (a section or a label filled with the brand's colour). Words on it use --wash-action-text, at least 4.5 against it. The default is the action colour. | `#2447F9` | `#C00066` | `#C9A45C` |
| `--wash-action-text` | colour | `var(--color-surface)` | The words on the action wash, and every other colour a stack filled with it draws with. At least 4.5 against --wash-action. The default is the surface colour. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--field-filled-surface` | colour | `color-mix(in srgb, var(--color-text) 3%, var(--color-surface))` | The fill of a field with the filled look (its look setting). A field's floors hold on it where a page draws one. The default is a light tint of the words colour over the page. | `color-mix(in srgb, #111A33 3%, #FFFFFF)` | `color-mix(in srgb, #000000 3%, #FFE600)` | `color-mix(in srgb, #F3EBDD 3%, #10261E)` |
| `--wash-action-end` | colour | `initial` | A second colour for the action wash, which then runs from --wash-action to it. The product writes the gradient. Both colours are solid, and every floor on the wash holds at both ends and between them. Left unset, the wash is one colour. | `initial` | `initial` | `initial` |
| `--wash-action-direction` | keyword, `to bottom` `to right` `to bottom right` `to bottom left` | `to bottom` | Which way the action wash runs to --wash-action-end: to bottom (the default), to right, to bottom right or to bottom left. | `to bottom` | `to bottom` | `to bottom` |
| `--wash-solid` | colour | `var(--color-action)` | The fill of the solid wash: one flat colour, for a small filled part such as an icon's tile, beside an action wash that runs to a second colour. Words on it use --wash-solid-text, at least 4.5 against it. The default is the action colour. | `#2447F9` | `#E8007A` | `#10261E` |
| `--wash-solid-text` | colour | `var(--color-surface)` | The words and symbols on the solid wash. At least 4.5 against --wash-solid. The default is the surface colour. | `#FFFFFF` | `#000000` | `#C9A45C` |
| `--wash-scrim-color` | colour | `#000000` | The colour of the scrim, the layer between a picture and the words over it. Solid. What a scrim holds that has a surface of its own, such as a field or a filled button's words, takes it. The default is black. | `#000000` | `#000000` | `#000000` |
| `--wash-scrim-strength` | share, 0% to 100% | `65%` | How much of --wash-scrim-color the scrim lays over its picture, from 0% to 100%. The check measures the words over a pure white and a pure black picture, so too little is refused. The default is 65%. | `65%` | `65%` | `65%` |
| `--wash-scrim` | colour | `color-mix(in srgb, var(--wash-scrim-color) var(--wash-scrim-strength), transparent)` | The fill of the scrim wash, over a picture. Leave it as it is: it is made from --wash-scrim-color and --wash-scrim-strength. Words on it use --wash-scrim-text, at least 4.5 over any picture. | `color-mix(in srgb, #000000 65%, transparent)` | `color-mix(in srgb, #000000 65%, transparent)` | `color-mix(in srgb, #000000 65%, transparent)` |
| `--radius-small` | length, 0px to 9999px | `4px` | The small step of the radius scale, for one tag, badge or button in a brand whose controls and cards are square or rounder (0275). | `4px` | `4px` | `4px` |
| `--radius-medium` | length, 0px to 9999px | `6px` | The medium step of the radius scale, for one alert, card or picture (0275). | `6px` | `6px` | `6px` |
| `--wash-scrim-soft-strength` | share, 0% to 100% | `55%` | The strength of a scrim with scrimstrength soft, on one use. The check holds its words over a white and a black picture where a page asks for it. The default is 55%. | `55%` | `55%` | `55%` |
| `--wash-scrim-strong-strength` | share, 0% to 100% | `80%` | The strength of a scrim with scrimstrength strong, on one use. The default is 80%. | `80%` | `80%` | `80%` |
| `--wash-scrim-soft` | colour | `color-mix(in srgb, var(--wash-scrim-color) var(--wash-scrim-soft-strength), transparent)` | The fill of a scrim with scrimstrength soft. Leave it as it is: it is made from --wash-scrim-color and --wash-scrim-soft-strength. | `color-mix(in srgb, #000000 55%, transparent)` | `color-mix(in srgb, #000000 55%, transparent)` | `color-mix(in srgb, #000000 55%, transparent)` |
| `--wash-scrim-strong` | colour | `color-mix(in srgb, var(--wash-scrim-color) var(--wash-scrim-strong-strength), transparent)` | The fill of a scrim with scrimstrength strong. Leave it as it is: it is made from --wash-scrim-color and --wash-scrim-strong-strength. | `color-mix(in srgb, #000000 80%, transparent)` | `color-mix(in srgb, #000000 80%, transparent)` | `color-mix(in srgb, #000000 80%, transparent)` |
| `--dialog-backdrop-cover-faint` | share, 0% to 100% | `30%` | How much of the backdrop colour a window with backdrop faint lays over the page. The default is 30%. | `30%` | `30%` | `30%` |
| `--dialog-backdrop-cover-deep` | share, 0% to 100% | `90%` | How much of the backdrop colour a window with backdrop deep lays over the page, such as a search window. The default is 90%. | `90%` | `90%` | `90%` |
| `--field-underline-line` | colour | `initial` | The colour of the line of an underlined field (look underlined) at rest. At least 3 against the field and the page, since the line is all that shows where the field is. Left unset, the field line colour as for any field. | `initial` | `initial` | `initial` |
| `--field-underline-focus` | colour | `initial` | The colour of the line of an underlined field (look underlined) while it has focus. At least 3 against the field and the page, since the line is all that shows where the field is. Left unset, the field line colour as for any field. | `initial` | `initial` | `initial` |
| `--field-underline-open` | colour | `initial` | The colour of the line of an underlined field (look underlined) while its list is open. At least 3 against the field and the page, since the line is all that shows where the field is. Left unset, the field line colour as for any field. | `initial` | `initial` | `initial` |
| `--wash-scrim-light-color` | colour | `#FFFFFF` | The colour of the light scrim, a stack with scrim light. Solid. The default is white. | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--wash-scrim-light-strength` | share, 0% to 100% | `80%` | How much of --wash-scrim-light-color the light scrim lays over what is behind it, from 0% to 100%. The check measures its words over a pure white and a pure black picture, so too little is refused. The default is 80%. | `80%` | `80%` | `80%` |
| `--wash-scrim-light` | colour | `color-mix(in srgb, var(--wash-scrim-light-color) var(--wash-scrim-light-strength), transparent)` | The fill of the light scrim. Leave it as it is: it is made from --wash-scrim-light-color and --wash-scrim-light-strength. | `color-mix(in srgb, #FFFFFF 80%, transparent)` | `color-mix(in srgb, #FFFFFF 80%, transparent)` | `color-mix(in srgb, #FFFFFF 80%, transparent)` |
| `--wash-scrim-light-text` | colour | `#000000` | The words on the light scrim. Solid. At least 4.5 over any picture. The default is black. | `#000000` | `#000000` | `#000000` |
| `--wash-scrim-text` | colour | `#ffffff` | The words on the scrim, and every other colour a stack filled with it draws with. Solid. At least 4.5 over any picture. The default is white. | `#ffffff` | `#ffffff` | `#ffffff` |
| `--edge-none` | colour | `transparent` | The edge colour for the none step of the edge scale. No edge. | `transparent` | `transparent` | `transparent` |
| `--edge-faint` | colour | `var(--color-line)` | The edge colour for the faint step of the edge scale. The brand's line colour. | `#C5CEE6` | `#000000` | `#635F3A` |
| `--edge-strong` | colour | `var(--color-line-strong)` | The edge colour for the strong step of the edge scale. The brand's stronger line colour. | `#111A33` | `#000000` | `#F3EBDD` |
| `--tick-radius` | length, 0px to 9999px in steps of 1px | `0.25rem` | The corner radius of a drawn checkbox (a variant that asks the box to be drawn from the brand, not by the browser). A radio is always round. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--tip-text` | colour | `var(--color-surface)` | The colour of the words in a tooltip's note, on --tip-surface. The default is the page's own surface colour, so a note in the text colour reads. A brand with a light --tip-surface sets a dark one. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--tip-arrow-size` | length, a step of space | `0px` | How wide the arrow of a tooltip's note is, drawn on the side that faces the part it describes, in the note's own surface so it keeps the same contrast. 0px draws no arrow. | `0px` | `0px` | `0px` |
| `--icon-size` | length-or-share, 0px to 1200px | `1.25rem` | How big a symbol is when its use names no size: the regular step of the icon scale. A brand that draws its symbols at 16px or 24px sets its own. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--row-height` | length, 0px to 160px in steps of 2px | `2.25rem` | The least height of a row of links or choices: a menu item, a nav link, a crumb, a page number. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029). | `2.25rem` | `2.25rem` | `2.25rem` |
| `--tab-height` | length, 0px to 160px in steps of 2px | `var(--row-height)` | The least height of a tab, apart from the rows of a menu, so a brand can draw 32px tabs beside 36px menu rows. It may not be under 24px (IR512). The default is the row height. | `2.25rem` | `2.25rem` | `2.25rem` |
| `--tab-weight` | weight, 100 to 900 | `500` | How heavy the words of a tab are, as a font weight. The default is 500. | `500` | `500` | `500` |
| `--tab-weight-selected` | weight, 100 to 900 | `600` | How heavy the words of the chosen tab are. Keep it heavier than --tab-weight when the chosen tab is marked by more than colour. The default is 600. | `600` | `600` | `600` |
| `--tip-radius` | length, 0px to 9999px in steps of 1px | `var(--radius-control)` | The corner radius of a tooltip's note. The default is the control radius. | `4px` | `0px` | `0px` |
| `--tip-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room to each side of a tooltip's words. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--tip-padding-block` | length, 0px to 160px in steps of 1px | `var(--space-1)` | The room above and below a tooltip's words. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--slider-rail` | colour | `var(--color-line)` | The colour of the part of a slider's track past its thumb. The default is the brand's line colour. A tint of the action colour suits a brand that draws the track in one hue. The thumb carries the contrast, not the track. | `#C5CEE6` | `#000000` | `#635F3A` |
| `--slider-thumb-surface` | colour | `var(--pick-surface)` | The fill of a slider's thumb. The default is the surface of a tick box. Its ring is --slider-thumb-ring. | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--slider-thumb-hover` | colour | `var(--highlight-surface)` | The fill of a slider's thumb under a pointer. The default is the highlight surface. | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |
| `--tip-width-max` | length, 0px to 1200px in steps of 4px | `var(--overlay-width-max)` | How wide a tooltip's note may grow before its words wrap, such as 32rem. It always keeps a margin from the screen edges. The default is --overlay-width-max. | `24rem` | `24rem` | `24rem` |
| `--tip-size` | length, 0px to 48px in steps of 0.5px | `var(--text-body)` | The size of the words in a tooltip's note. It may not be under 12px (record 0030) unless the site allows small words (0082). The default is the body size. | `0.9375rem` | `0.9375rem` | `0.9375rem` |
| `--overlay-border-width` | length, 0px to 16px in steps of 0.5px | `var(--rule-width)` | How thick the edge round a panel that opens over the page is: a popover, a menu, a list of choices or a dialog. 0px leaves it to its shadow. The default is the rule width. | `1px` | `3px` | `1px` |
| `--overlay-radius` | length, 0px to 9999px in steps of 1px | `initial` | The corner radius of a dialog, a drawer or a sheet. One on a side rounds only the corners away from the screen's edge. A use's own round step wins. The default, initial, leaves it unset: the card radius, and square corners on a side. | `initial` | `initial` | `initial` |
| `--panel-radius` | length, 0px to 9999px in steps of 1px | `var(--radius-card)` | The corner radius of the panel of a popover and the list of a menu. The default is the card radius. | `4px` | `0px` | `0px` |
| `--popover-width` | length, 0px to 1200px in steps of 4px, `fit-content` | `18rem` | How wide the panel of a popover is, such as 20rem, or fit-content for as wide as what it holds. It never goes wider than --overlay-width-max or the screen. The default is 18rem. | `18rem` | `18rem` | `18rem` |
| `--row-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room to each side of the words in a row of a menu's list, such as 16px. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--menu-padding-block` | length, 0px to 160px in steps of 1px | `var(--space-1)` | The room above the first row and below the last row of a menu's list, such as 8px. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--menu-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-1)` | The room to each side of the rows of a menu's list, such as 0px for rows that run edge to edge. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--popover-padding` | length, 0px to 160px in steps of 1px | `var(--space-4)` | The room between the edge of a popover's panel and what it holds, such as 10px. The default is the fourth space step. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--dialog-shadow` | shadow, a step of shadow, `none` | `var(--card-shadow)` | The shadow under a dialog, a window in the middle of the screen, when its page names no shadow step. The default is the card shadow. It is apart from the drawer's, so a brand can draw a dialog higher than a drawer. | `0 1px 2px rgb(17 26 51 / 0.05)` | `9px 9px 0 #000000` | `0 0 0 0 transparent` |
| `--dialog-top` | length, 0px to 640px in steps of 4px | `var(--panel-margin)` | How far below the top of the screen a window stands when its place is top. The default is the panel margin. | `2rem` | `2rem` | `2rem` |
| `--drawer-push` | length, 0px to 480px in steps of 4px | `var(--space-5)` | How far a window that gives way (giveway) moves aside while another is open over it. The default is the fifth space step. | `2rem` | `2rem` | `2rem` |
| `--popover-hold-page` | keyword, `hold` `free` | `hold` | Whether an open popover that holds the page holds it still. Hold, or free to leave the page scrollable; any other word is refused (IR525). | `hold` | `hold` | `hold` |
| `--drawer-shadow` | shadow, a step of shadow, `none` | `var(--card-shadow)` | The shadow under a drawer or a sheet against an edge of the screen, when its page names no shadow step. The default is the card shadow. | `0 1px 2px rgb(17 26 51 / 0.05)` | `9px 9px 0 #000000` | `0 0 0 0 transparent` |
| `--body-leading` | number, 0.8 to 3, `inherit` | `initial` | How far apart the lines of plain words are, as a number such as 1.43, when a page names no leading step. The default, initial, leaves it unset in every brand, so a brand section inside another does not take the outer one's value, and the words keep what the page gives. | `initial` | `initial` | `initial` |
| `--small-leading` | number, 0.8 to 3, `inherit` | `initial` | How far apart the lines of small words are, as a plain number such as 1.43: field labels, hints, errors and reasons, and the words of a button. 1.43 is a 20px line for 14px words. A leading step on one block wins. The default, initial, leaves it unset, so small words keep the line height the page gives. | `initial` | `initial` | `initial` |
| `--body-tracking` | tracking, -0.1em to 0.5em, `inherit` | `initial` | The space added between the letters of plain words, such as 0.01em, when a page names no tracking step. The default, initial, leaves it unset in every brand, so a brand section inside another does not take the outer one's value, and the words keep what the page gives. | `initial` | `initial` | `initial` |
| `--small-tracking` | tracking, -0.1em to 0.5em, `inherit` | `initial` | The space added between the letters of small words, such as 0.01em: text at the small size, field labels, hints, errors, captions and every other word drawn small. A tracking step on one block wins, and buttons, tabs and headings keep their own. The default, initial, leaves it unset, so small words keep the spacing round them. | `initial` | `initial` | `initial` |
| `--notice-inset` | length, 0px to 160px in steps of 1px | `var(--space-4)` | How far a toast stands from the corner of the screen it comes up in, such as 24px. The default is the fourth space step. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--notice-width` | length, 0px to 1200px in steps of 4px | `var(--overlay-width-max)` | How wide a toast is, such as 22rem, never wider than the screen less the room round it. The default is the overlay width. | `24rem` | `24rem` | `24rem` |
| `--panel-margin` | length, 0px to 160px in steps of 1px | `var(--space-5)` | The room a dialog or a drawer keeps from the edge of the screen when the screen is narrow, such as 16px. The default is the fifth space step. | `2rem` | `2rem` | `2rem` |
| `--footer-surface` | colour | `var(--highlight-surface)` | The surface of a footer drawn as a bar, such as a dialog's row of answers, when its page sets footerbar. The default is the highlight surface. | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |
| `--tip-weight` | weight, 100 to 900 | `var(--weight-regular)` | How heavy the words of a tooltip's note are. The default is the regular weight. | `400` | `400` | `400` |
| `--tip-leading` | number, 0.8 to 3 | `var(--leading-normal)` | The line height of the words in a tooltip's note, as a number such as 1.5. The default is the normal leading. | `1.5` | `1.5` | `1.6` |
| `--tip-offset` | length, 0px to 160px in steps of 1px | `var(--space-2)` | How far a tooltip's note stands from the part it describes, a length such as 10px. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--panel-offset` | length, 0px to 160px in steps of 1px | `var(--space-2)` | How far the panel of a popover or the list of a menu stands from the button that opened it, a length such as 4px. 0px sets it against the button. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--tab-selected-text` | colour | `var(--color-text)` | The colour of the chosen tab's words. The default is the page's text colour. A brand that marks the chosen tab in its action colour sets that. It is held readable (4.5) on the page surface, on the highlight surface and on the track of tabs. | `#111A33` | `#000000` | `#F3EBDD` |
| `--table-head-weight` | weight, 100 to 900 | `600` | How heavy the words of a table's column headers are. The default is 600. | `600` | `600` | `600` |
| `--table-head-size` | length, 0px to 48px in steps of 0.5px | `initial` | How big the words of a table's column headers are, a size such as var(--text-small). It is for text and rich text with no size of their own. The default, initial, leaves them at the body size, and at the small size in a table with a muted headlook. | `initial` | `initial` | `initial` |
| `--table-row-head-weight` | weight, 100 to 900 | `600` | How heavy the words of a table's row headers (the first cell of each row, with rowheader) are. The default is 600. | `600` | `600` | `600` |
| `--table-head-line` | colour | `var(--color-text)` | The colour of the rule under a table's column headers. The default is the page's text colour. A quieter brand sets its line colour. It is a mark beside the headers' words, and the words are what say it is a header. | `#111A33` | `#000000` | `#F3EBDD` |
| `--table-head-align` | keyword, `top` `middle` `bottom` | `bottom` | Where the words of a table's column headers sit across the height of their cell: bottom, middle or top. The default is bottom. A grid always keeps them in the middle. | `bottom` | `bottom` | `bottom` |
| `--table-body-align` | keyword, `top` `middle` `bottom` | `top` | Where the words of a table's cells sit across the height of their row: top, middle or bottom. The default is top. A grid always keeps them in the middle. | `top` | `top` | `top` |
| `--table-numbers` | keyword, `tabular-nums` `normal` | `tabular-nums` | How the digits of a table's number columns are drawn: tabular-nums puts every digit at one width so a column lines up (the default), and normal draws each at its own width. | `tabular-nums` | `tabular-nums` | `tabular-nums` |
| `--avatar-fit` | number, 2 to 8 | `initial` | How wide an avatar with a size step is, as a number of times the size of its letters, such as 2.4. The circle then follows the step, apart from the widths of cards. A width or boxwidth on a use wins. The default, initial, leaves it unset: every avatar is --avatar-size. | `initial` | `initial` | `initial` |
| `--avatar-border-width` | length, 0px to 16px in steps of 0.5px | `0px` | How thick the edge of an avatar is, drawn in the edge colour a use picks (outline). The default is 0px, no edge. A faint edge is a mark, not the only cue: the initials or the picture say what it is. | `0px` | `0px` | `0px` |
| `--table-cell-padding-block` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room above and below the words in a table's cell. The default is the second space step. Set it here, not with paddingblock on the table, when the column headers should keep the room of --table-head-padding-block. A table given padding or paddingblock takes that instead. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--table-cell-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-3)` | The room at each side of the words in a table's cells and column headers. The default is the third space step. A table given padding or paddinginline takes that instead, and a grid takes --grid-padding-inline. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--table-head-line-width` | length, 0px to 16px in steps of 0.5px | `var(--tier-border-width)` | How thick the line under a table's column heads is, in a plain table and in a grid. The default is the brand's tier edge width. Its colour is --table-head-line. | `2px` | `3px` | `1px` |
| `--table-head-height` | length, 0px to 160px in steps of 2px | `0px` | The least height of a table's column headers, with their rule. The default is 0px, as tall as the words and the room round them. The words sit in the middle of it. | `0px` | `0px` | `0px` |
| `--table-head-padding-block` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room above and below the words or the control in a table's column header. The default is the second space step, as a cell has. A brand whose head holds a button and is still short sets 0px here and its height in --table-head-height. A table given padding or paddingblock takes that instead, and a grid takes --grid-head-height. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--table-leading` | number, 0.8 to 3 | `var(--leading-normal)` | The line height of the words in a table's cells, a plain number such as 1.43 (IR516). The default is the brand's normal line height. | `1.5` | `1.5` | `1.6` |
| `--table-last-rule-width` | length, 0px to 16px in steps of 0.5px | `var(--rule-width)` | How thick the rule under the last row of a table is. The default is the brand's rule width. 0px draws none, for a brand whose table ends with its last row. | `1px` | `3px` | `1px` |
| `--grid-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-3)` | The room at each side of a cell of a table drawn as a grid (look: grid). The default is the third space step. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--grid-head-height` | length, 0px to 160px in steps of 2px | `3.5rem` | The height of the header of a table drawn as a grid, with its rule. The default is 3.5rem. | `3.5rem` | `3.5rem` | `3.5rem` |
| `--grid-row-height` | length, 0px to 160px in steps of 2px | `3.25rem` | The height of each row of a table drawn as a grid, with its rule. The default is 3.25rem. | `3.25rem` | `3.25rem` | `3.25rem` |
| `--grid-head-mark-height` | length, 0px to 160px in steps of 2px | `1.5rem` | How tall the thin mark at the end of each header cell of a grid is. The default is 1.5rem. | `1.5rem` | `1.5rem` | `1.5rem` |
| `--disclosure-last-rule-width` | length, 0px to 16px in steps of 0.5px | `var(--rule-width)` | How thick the rule under the last of a stack of disclosures, such as an accordion, is. The default is the brand's rule width. 0px draws none, for a brand whose stack ends with its last section. | `1px` | `3px` | `1px` |
| `--disclosure-summary-height` | length, 0px to 160px in steps of 2px | `var(--tap-min)` | The least height of the summary of a disclosure, the part that is pressed to open it. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029). The default is the brand's tap size. | `2.75rem` | `2.75rem` | `2.75rem` |
| `--disclosure-summary-height-open` | length, 0px to 160px in steps of 2px | `initial` | The least height of the summary of a disclosure while it is open, such as a taller one. It may not be under 24px, as --disclosure-summary-height may not. The default, initial, leaves it unset, so an open summary is as tall as a closed one. | `initial` | `initial` | `initial` |
| `--disclosure-size` | length, 0px to 48px in steps of 0.5px | `var(--text-body)` | The size of the words of a disclosure, its summary and what opens. The default is the body text size. | `0.9375rem` | `0.9375rem` | `0.9375rem` |
| `--disclosure-weight` | weight, 100 to 900, `inherit` | `initial` | How heavy the words of a disclosure's summary are. The default, initial, leaves it unset in every brand, so a brand section inside another does not take the outer one's value, and they keep the weight of the words round them. | `initial` | `initial` | `initial` |
| `--disclosure-leading` | number, 0.8 to 3, `inherit` | `initial` | The line height of the words of a disclosure, its summary and what opens, as a number such as 1.5. The default, initial, leaves it unset in every brand, so a brand section inside another does not take the outer one's value, and they keep the line height of the words round them. | `initial` | `initial` | `initial` |
| `--disclosure-tracking` | tracking, -0.1em to 0.5em, `inherit` | `initial` | The space added between the letters of a disclosure's words, such as 0.01em. The default, initial, leaves it unset in every brand, so a brand section inside another does not take the outer one's value, and they keep what the words round them have. | `initial` | `initial` | `initial` |
| `--disclosure-padding-block` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room above and below a disclosure's summary. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--disclosure-padding-inline` | length, 0px to 160px in steps of 1px | `0px` | The room at each side of a disclosure's summary. The default is 0px, so the words sit at the edge. | `0px` | `0px` | `0px` |
| `--disclosure-padding-end` | length, 0px to 160px in steps of 1px | `var(--space-3)` | The room under what a disclosure opens. The default is the third space step. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--disclosure-body-start` | length, 0px to 160px in steps of 1px | `0px` | The room above what a disclosure opens. The default is 0px. | `0px` | `0px` | `0px` |
| `--disclosure-body-inline` | length, 0px to 160px in steps of 1px | `0px` | The room at each side of what a disclosure opens. The default is 0px. | `0px` | `0px` | `0px` |
| `--disclosure-hover-line` | keyword, `none` `underline` | `none` | The line drawn under a disclosure's words while a pointer is over them: underline or none. The default is none. | `none` | `none` | `none` |
| `--disclosure-filled-surface` | colour | `var(--highlight-surface)` | The fill of an open disclosure with look filled. The default is the highlight surface. | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |
| `--disclosure-nested-surface` | colour | `var(--highlight-surface)` | The ground under what a disclosure with look nested opens. The default is the highlight surface. | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |
| `--disclosure-nested-tone` | colour | `var(--color-action)` | The colour of the words of an open disclosure with look nested. The default is the action colour. | `#2447F9` | `#C00066` | `#C9A45C` |
| `--disclosure-icon-tone` | colour | `currentColor` | The colour of a disclosure's arrow. The default is currentColor, so the arrow follows the words, in a band of its own colours too. A brand that sets a colour keeps it visible (3) on the page and on its section's surface, as the arrow is a shape; the check cannot measure currentColor, so it holds no floor for the default. | `currentColor` | `currentColor` | `currentColor` |
| `--disclosure-arrow-turn` | angle, -360deg to 360deg | `0deg` | How far a disclosure's arrow, drawn pointing down, is turned while it is closed. -90deg points it to the reading end, and it is mirrored right to left. The default is 0deg. | `0deg` | `0deg` | `0deg` |
| `--disclosure-arrow-open-turn` | angle, -360deg to 360deg | `180deg` | How far a disclosure's arrow is turned while it is open. 0deg points it down. The default is 180deg, up. | `180deg` | `180deg` | `180deg` |
| `--disclosure-arrow-align` | keyword, `center` `flex-start` | `center` | Where the arrow sits across the summary: center for the middle, or flex-start for level with the first line. The default is center. | `center` | `center` | `center` |
| `--disclosure-surface` | colour | `transparent` | The surface of each section of a stack of disclosures. The default is transparent, so the page shows through. A brand that draws raised sections sets a surface, a shadow, a radius and a join width, and sets both rule widths to 0px. | `transparent` | `transparent` | `transparent` |
| `--disclosure-shadow` | shadow, a step of shadow, `none` | `none` | The shadow under each section of a stack of disclosures. The default is none. | `none` | `none` | `none` |
| `--disclosure-radius` | length, 0px to 9999px in steps of 1px | `0px` | How round the outer corners of a stack of disclosures are: the top of the first and the bottom of the last. The default is 0px. | `0px` | `0px` | `0px` |
| `--disclosure-join-width` | length, 0px to 16px in steps of 0.5px | `0px` | How thick the thin rule between two joined sections is, drawn in the line colour at the top of every section but the first. The default is 0px, none. A raised look sets 1px. | `0px` | `0px` | `0px` |
| `--disclosure-rule-width` | length, 0px to 16px in steps of 0.5px | `var(--rule-width)` | How thick the rule under each section of a stack of disclosures is. The default is the brand's rule width. 0px draws none, for raised sections. | `1px` | `3px` | `1px` |
| `--text-tag` | length, 0px to 48px in steps of 0.5px | `var(--text-badge)` | The size of the words of a tag (a chip, a skill label). The default is the size of a badge's words. It may not be under 12px (record 0030) unless the site allows small words (0082). | `0.75rem` | `0.75rem` | `0.75rem` |
| `--button-size-compact` | length, 0px to 48px in steps of 0.5px | `var(--button-size)` | The size of the words of a button at the compact density. The default is the button's own word size. It may not be under 12px (record 0030) unless the site allows small words (0082). | `0.9375rem` | `0.9375rem` | `0.75rem` |
| `--button-quiet-padding-inline` | length, 0px to 160px in steps of 1px | `var(--button-padding-inline)` | How much room a quiet button has at each side of its words. The default is the button's own side room, so a brand whose text buttons sit closer to their words than its filled ones can say so. A text button, drawn as words alone, has none. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--button-secondary-padding-inline` | length, 0px to 160px in steps of 1px | `var(--button-padding-inline)` | How much room a second button has at each side of its words. The default is the button's own side room. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--button-secondary-padding-block` | length, 0px to 160px in steps of 1px | `var(--button-padding-block)` | How much room a second button has above and below its words. The default is the button's own, so a brand whose outlined button takes the edge out of its padding can say so. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--button-min-width` | length, 0px to 480px in steps of 4px | `0px` | The least width of a button, so a short word is not drawn as a narrow chip. 0px sets none. A brand sets it when its buttons keep a least width. | `0px` | `0px` | `0px` |
| `--field-label-width` | length, 48px to 480px in steps of 4px | `10rem` | How wide a field's own label is where it stands beside the field (labelplace beside), so the fields of a form line up. Where the label and the field do not fit side by side, the label stands above. | `10rem` | `10rem` | `10rem` |
| `--field-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-3)` | How much room a typed field has at each side of its words, edge not counted. The default is the third space step, so a brand whose fields sit closer to or further from their words can say so. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--control-gap` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room between a checkbox and its words. A radio and a switch follow it unless the brand sets their own. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--radio-gap` | length, 0px to 160px in steps of 1px | `var(--control-gap)` | The room between a radio and its words. The default is the control gap. A brand sets its own when its radio is drawn larger than its checkbox and the words of both must start at the same place. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--switch-gap` | length, 0px to 160px in steps of 1px | `var(--control-gap)` | The room between a switch and its words. The default is the control gap. The words start from the edge of the track, which is wider than a box, so a brand may set a room of its own here. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--radio-size` | length, 0px to 160px in steps of 2px | `var(--tick-size)` | The width and height of a radio. The default is the tick size, so a brand whose radio is drawn larger than its checkbox can say so. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--radio-dot` | length-or-share, 0px to 64px in steps of 1px | `34%` | The width and height of the dot in a chosen radio that the brand draws (a page's `drawn`). A length, or a share of the radio such as 34%, which is the default. | `34%` | `34%` | `34%` |
| `--arrow-outset` | length, 0px to 160px in steps of 1px | `0px` | How far the arrow of a button that opens a box sits toward the button's edge, past its side room. 0px keeps it at the side room. A brand whose select draws its arrow close to the edge sets it. A button of words alone has no side room, so it keeps its arrow where it is. | `0px` | `0px` | `0px` |
| `--press-wash` | share, 0% to 100% | `0%` | How much of its own words' colour a button takes where it is pressed, spreading from the point that was pressed: a share from 0% to 100%. The words are held readable on it. 0% draws none. Nothing spreads for a person who asked for less motion. | `0%` | `0%` | `0%` |
| `--symbol-hover-wash` | share, 0% to 100% | `12%` | How much of its own colour a button drawn as its symbol alone takes as a wash under a pointer, such as a close button with the text emphasis: a share from 0% to 100%. The default is 12%. | `12%` | `12%` | `12%` |
| `--arrow-gap` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room between the words of a button that opens a box and the small arrow after them (0065). The default is the second space step, the gap a button keeps between an icon and its words. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--arrow-size` | length, 0px to 160px in steps of 2px | `var(--icon-size)` | The width and height of the small arrow after the words of a button that opens a box (0065). The default is the icon size. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--current-mark-width` | length, 1px to 8px in steps of 0.5px | `initial` | How thick the line or bar of currentmark underline and beside is, and of line and bar. Left unset, a line is 2px and a bar 3px. | `initial` | `initial` | `initial` |
| `--current-mark-offset` | length, 0px to 32px in steps of 1px | `initial` | How far the line of currentmark underline stands under the words, and the bar of currentmark beside from them. Left unset, the line is a quarter of the words' size below them and the bar the first space step before them. | `initial` | `initial` | `initial` |
| `--nav-item-room` | length, 0px to 160px in steps of 1px | `0px` | The room at each side of a link, and of a words-only button that opens a box, when it is placed straight in a row of a navigation (a nav region), as the items of a site's menu are. It sits inside the link or button, so a hover fill covers it. A list of links, such as a breadcrumb, keeps its own room, and a button given room by its use keeps that. 0px, the default, adds none. It never reaches a link in running text (0065). | `0px` | `0px` | `0px` |
| `--nav-link-hover-surface` | colour | `transparent` | The fill under a link in a row of a navigation (a nav region) while a pointer is on it, with the brand's control corners. The words must stay readable on it (4.5). transparent, the default, draws none. It never reaches a link in running text (0065). | `transparent` | `transparent` | `transparent` |
| `--nav-link-line-colour` | colour | `currentColor` | The colour of the line under a link in a navigation (a nav region): currentColor, the default, draws it in the colour of the words, and transparent draws no line. It never reaches a link in running text, and a navigation look that draws no line already keeps none (0065, which amends 0024). | `currentColor` | `currentColor` | `currentColor` |
| `--row-tint` | share, 0% to 100% | `6%` | How much of its colour a tinted row of a table takes, over the surface behind it: a share from 0% to 100%. The words on it must stay readable, which the check holds where rows are tinted. The default is 6%. | `6%` | `3%` | `6%` |
| `--row-chosen-surface` | colour | `initial` | The fill of a chosen row of a table, solid or see-through: a row toned chosen, or one whose tick is on where the table tints ticked rows. The other tints keep --row-tint. A bar at the row's start then marks it in more than colour. The default, initial, leaves it unset: the action colour at --row-tint. | `initial` | `initial` | `initial` |
| `--row-chosen-text` | colour | `initial` | The colour of every word and mark on a chosen row, used where --row-chosen-surface is given. The check holds it at 4.5:1 on that fill. The default, initial, leaves it unset: the text colour. | `initial` | `initial` | `initial` |
| `--row-hover-tint` | share, 0% to 100% | `4%` | How much of the text colour a row of a table takes under a pointer, where the table asks for it. A share from 0% to 100%. The default is 4%. | `4%` | `3%` | `4%` |
| `--placeholder-height` | length, 0px to 160px in steps of 2px | `var(--row-height)` | How tall a placeholder of the row shape is, so a page does not move when its rows arrive. A length such as 36px. The default is the row height. | `2.25rem` | `2.25rem` | `2.25rem` |
| `--link-underline-offset` | length, 0px to 32px in steps of 1px, `auto` | `var(--space-1)` | How far below its words the line under a link is drawn. A length such as 2px, or auto to leave it to the typeface. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--link-line-width` | length, 0.5px to 32px in steps of 0.5px, `auto` `from-font` | `var(--rule-width)` | How thick the line under a link is: on link, outside-link and links in rich text. A length such as 1px, or auto or from-font to leave it to the browser or the typeface, which draw a thicker line under larger words. The default is the brand's rule width. | `1px` | `3px` | `1px` |
| `--link-line-colour` | colour | `currentColor` | The colour of the line under a link: on link, outside-link and links in rich text. currentColor, the default, draws it in the colour of the words. A colour of its own must be seen (3) on every surface words are read on, since the line is what sets a link apart from the words round it. In a dark area the line follows the words. A link in a navigation takes --nav-link-line-colour instead. | `currentColor` | `currentColor` | `currentColor` |
| `--trail-gap` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room between a crumb and the mark after it, and between that mark and the next crumb, in a trail such as a breadcrumb. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--trail-current-weight` | weight, 100 to 900 | `var(--weight-medium)` | How heavy the words of the crumb that is the page being shown are, as a font weight. It is darker than the others as well, so it never rests on weight alone. The default is the medium weight. | `500` | `500` | `500` |
| `--tab-padding-block` | length, 0px to 160px in steps of 1px | `var(--space-1)` | The room above and below a tab's words. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--pages-size` | length, 0px to 160px in steps of 2px | `var(--row-height)` | The least width and height of a link to a page in pagination: a number, previous or next. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029). The default is the row height. | `2.25rem` | `2.25rem` | `2.25rem` |
| `--pages-gap` | length, 0px to 160px in steps of 1px | `var(--space-1)` | The room between two links in pagination. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--pages-radius` | length, 0px to 9999px in steps of 1px | `var(--radius-control)` | The corner radius of a link in pagination. A radius of half the size draws a circle. The default is the control radius. | `4px` | `0px` | `0px` |
| `--pages-weight` | weight, 100 to 900 | `var(--weight-medium)` | How heavy the words of a pagination link are, as a font weight. The default is the medium weight. | `500` | `500` | `500` |
| `--pages-current-weight` | weight, 100 to 900 | `var(--weight-semibold)` | How heavy the words of the page being shown are, in pagination, as a step of the weight scale. The page is also marked by an edge in the text colour, so it never rests on colour. The default is the semibold step. | `600` | `600` | `600` |
| `--pages-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room to each side of the words of a pagination link that is wider than a number, such as previous and next. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--pages-icon-padding` | length, 0px to 160px in steps of 1px | `var(--space-1)` | The room between the edge of previous or next and its symbol, and between that symbol and its words. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--pages-icon-size` | length, 0px to 160px in steps of 2px | `var(--icon-size)` | How big the symbol of previous or next is in pagination. The default is the icon size. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--trail-mark-size` | length, 0px to 160px in steps of 2px | `var(--icon-size)` | How big the symbol between two crumbs is. It does not change words given as the separator. The default is the icon size. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--tab-leading` | number, 0.8 to 3, `inherit` | `initial` | The line height of the words of a tab, such as 1.25. The default, initial, leaves it unset in every brand, so a brand section inside another does not take the outer one's value, and a tab takes the line height of the words round the tabs. | `initial` | `initial` | `initial` |
| `--tab-bar-offset` | length, -16px to 16px in steps of 0.5px | `calc(var(--rule-width) * -1)` | How far below the bottom of a tab the bar that marks the chosen tab is drawn, in a row of tabs that sits on a thin rule. A negative length such as -1px lays the bar over the rule; 0px sits it just above. The default lays it over the rule. | `calc(1px * -1)` | `calc(3px * -1)` | `calc(1px * -1)` |
| `--tab-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-3)` | The room to each side of a tab's words, when the use names no step of its own. The default is the third space step. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--pages-edge` | colour | `initial` | The colour of the edge round every link in pagination, such as the line colour. The page being shown keeps --pages-current-edge. Left unset, only that page has an edge. | `initial` | `initial` | `initial` |
| `--sidebar-folded-width` | length, 24px to 400px in steps of 4px | `initial` | How wide a side or rail look stays while a part placed in it is hidden, such as a folded navigation. Left unset, it is as wide as what still shows. With nothing left to show, it takes no room at all. | `initial` | `initial` | `initial` |
| `--pages-current-edge` | colour | `var(--color-text)` | The colour of the edge round the page being shown in pagination. It is one of the marks that keep the page from resting on colour alone, so it has a contrast floor against the page. The default is the text colour. | `#111A33` | `#000000` | `#F3EBDD` |
| `--pages-current-surface` | colour | `transparent` | The fill behind the page being shown in pagination. The words keep their contrast on it. The default is none. | `transparent` | `transparent` | `transparent` |
| `--pages-current-text` | colour | `initial` | The colour of the words of the page being shown in pagination, such as a light one on a dark --pages-current-surface. They must reach 4.5 on that fill, or on the page when there is none. The default, initial, is the text colour. | `initial` | `initial` | `initial` |
| `--bar-padding` | length, 0px to 160px in steps of 1px | `var(--space-1)` | The room between the edge of a bar of menus and its menus. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--bar-gap` | length, 0px to 160px in steps of 1px | `var(--space-1)` | The room between two menus in a bar of menus. The default is the first space step. | `0.25rem` | `0.25rem` | `0.25rem` |
| `--bar-radius` | length, 0px to 9999px in steps of 1px | `var(--radius-control)` | The corner radius of a bar of menus. The default is the control radius. | `4px` | `0px` | `0px` |
| `--bar-item-height` | length, 0px to 160px in steps of 2px | `var(--row-height)` | The least height of the button of a menu in a bar of menus. It may not be under 24px, the WCAG 2.2 AA floor (2.5.8, record 0029). The default is the row height. | `2.25rem` | `2.25rem` | `2.25rem` |
| `--bar-item-padding-inline` | length, 0px to 160px in steps of 1px | `var(--space-2)` | The room to each side of the words of the button of a menu in a bar of menus. The default is the second space step. | `0.5rem` | `0.5rem` | `0.5rem` |
| `--bar-item-radius` | length, 0px to 9999px in steps of 1px | `var(--radius-control)` | The corner radius of the button of a menu in a bar of menus. The default is the control radius. | `4px` | `0px` | `0px` |
| `--bar-item-weight` | weight, 100 to 900 | `var(--weight-medium)` | How heavy the words of the button of a menu in a bar of menus are, as a font weight. The default is the medium weight. | `500` | `500` | `500` |
| `--button-success-surface` | colour | `var(--color-success)` | The fill of a success button (one that confirms or completes). The default is the success colour. | `#176B33` | `#145C2C` | `#27B958` |
| `--button-success-text` | colour | `var(--color-surface)` | The words of a success button (one that confirms or completes). They must be readable on its fill (4.5). The default is the page colour, which reads on the success colour as the success colour reads on the page. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-success-border-color` | colour | `var(--button-success-surface)` | The edge of a success button (one that confirms or completes). It must be seen on the page (3). The default is its fill. | `#176B33` | `#145C2C` | `#27B958` |
| `--button-success-hover-surface` | colour | `var(--button-success-surface)` | The fill of a success button under a pointer. The default is its fill at rest, so nothing changes. | `#176B33` | `#145C2C` | `#27B958` |
| `--button-success-press-surface` | colour | `var(--button-success-hover-surface)` | The fill of a success button while it is pressed. The default is its fill under a pointer. | `#176B33` | `#145C2C` | `#27B958` |
| `--button-success-hover-text` | colour | `var(--button-success-text)` | The words of a success button under a pointer. They must be readable on its fill under a pointer (4.5). The default is its words at rest. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-success-press-text` | colour | `var(--button-success-hover-text)` | The words of a success button while it is pressed. They must be readable on its fill while pressed (4.5). The default is its words under a pointer. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-success-hover-border-color` | colour | `var(--button-success-border-color)` | The edge of a success button under a pointer. It must be seen on the page (3). The default is its edge at rest. | `#176B33` | `#145C2C` | `#27B958` |
| `--button-success-press-border-color` | colour | `var(--button-success-hover-border-color)` | The edge of a success button while it is pressed. It must be seen on the page (3). The default is its edge under a pointer. | `#176B33` | `#145C2C` | `#27B958` |
| `--button-warning-surface` | colour | `var(--color-warning)` | The fill of a warning button (one that goes ahead despite a risk). The default is the warning colour. | `#92540C` | `#7D480A` | `#F1A650` |
| `--button-warning-text` | colour | `var(--color-surface)` | The words of a warning button (one that goes ahead despite a risk). They must be readable on its fill (4.5). The default is the page colour, which reads on the warning colour as the warning colour reads on the page. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-warning-border-color` | colour | `var(--button-warning-surface)` | The edge of a warning button (one that goes ahead despite a risk). It must be seen on the page (3). The default is its fill. | `#92540C` | `#7D480A` | `#F1A650` |
| `--button-warning-hover-surface` | colour | `var(--button-warning-surface)` | The fill of a warning button under a pointer. The default is its fill at rest, so nothing changes. | `#92540C` | `#7D480A` | `#F1A650` |
| `--button-warning-press-surface` | colour | `var(--button-warning-hover-surface)` | The fill of a warning button while it is pressed. The default is its fill under a pointer. | `#92540C` | `#7D480A` | `#F1A650` |
| `--button-warning-hover-text` | colour | `var(--button-warning-text)` | The words of a warning button under a pointer. They must be readable on its fill under a pointer (4.5). The default is its words at rest. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-warning-press-text` | colour | `var(--button-warning-hover-text)` | The words of a warning button while it is pressed. They must be readable on its fill while pressed (4.5). The default is its words under a pointer. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-warning-hover-border-color` | colour | `var(--button-warning-border-color)` | The edge of a warning button under a pointer. It must be seen on the page (3). The default is its edge at rest. | `#92540C` | `#7D480A` | `#F1A650` |
| `--button-warning-press-border-color` | colour | `var(--button-warning-hover-border-color)` | The edge of a warning button while it is pressed. It must be seen on the page (3). The default is its edge under a pointer. | `#92540C` | `#7D480A` | `#F1A650` |
| `--edge-tone` | colour | `currentColor` | The edge at the tone step of the edge scale. The default, currentColor, is the colour of the block's own words. A button that also names a tone draws its edge in that tone in every state. | `currentColor` | `currentColor` | `currentColor` |
| `--slider-thumb-ring` | colour | `var(--color-action)` | The colour of the ring round a slider's thumb. It must be seen on the page (3). The default is the action colour. | `#2447F9` | `#C00066` | `#C9A45C` |
| `--slider-thumb-ring-width` | length, 0px to 16px in steps of 0.5px | `var(--tier-border-width)` | How thick the ring round a slider's thumb is, inside the thumb, so the thumb keeps its size. It is never drawn under 1px. The default is the brand's tier edge width. | `2px` | `3px` | `1px` |
| `--radius-button` | length, 0px to 9999px in steps of 1px | `initial` | The corner radius of a button and a toggle button, apart from fields and cards, such as 9999px for pill buttons beside square fields. Left unset, a button takes --radius-control. | `initial` | `initial` | `initial` |
| `--tab-selected-surface` | colour | `initial` | The fill behind the chosen tab, in every look of tabs (an underlined row may have its own, --tab-underline-surface), such as a near-black one with --tab-selected-text set light. The highlight surface keeps the menu rows and the links. Left unset, a pill is filled with --highlight-surface, a tab in a track with the page's surface, and an underlined tab has no fill. The words of the chosen tab must reach 4.5 on it, and its focus ring is drawn in their colour. | `initial` | `initial` | `initial` |
| `--tab-underline-surface` | colour | `initial` | The fill behind the chosen tab of an underlined row alone, so pills and a track may be filled with --tab-selected-surface while an underlined tab is not: set it to transparent. Left unset, it is --tab-selected-surface. The words of that tab must reach 4.5 on it. | `initial` | `initial` | `initial` |
| `--tab-underline-text` | colour | `initial` | The colour of the chosen tab's words in an underlined row alone, such as dark words on the page beside light words on a filled pill. At least 4.5 on what is behind them. Left unset, it is --tab-selected-text. | `initial` | `initial` | `initial` |
| `--table-head-surface` | colour | `initial` | The fill of a table's column headers. Words, quieter words and links must reach 4.5 on it. Left unset, the headers have no fill of their own. | `initial` | `initial` | `initial` |
| `--card-line` | colour | `initial` | The colour of a card's edge at rest, apart from the other lines. transparent draws none and keeps the card's size, so a card that reacts can show its edge only under a pointer (--card-hover-line). Left unset, it is the line colour of the place the card is in. The top edge has --card-top-color. | `initial` | `initial` | `initial` |
| `--card-hover-surface` | colour | `initial` | The fill of a card that reacts (react: lift), such as a card that is a link, while it is hovered or something in it has focus. Words, quieter words and links must reach 4.5 on it. Left unset, the card keeps its fill. | `initial` | `initial` | `initial` |
| `--wash-success` | colour | `color-mix(in srgb, var(--color-success) 12%, var(--color-surface))` | The fill of the success wash, a pale tint of the success colour for a status label. Words on it use --wash-success-text, at least 4.5 against it. | `color-mix(in srgb, #176B33 12%, #FFFFFF)` | `color-mix(in srgb, #145C2C 12%, #FFE600)` | `color-mix(in srgb, #27B958 12%, #10261E)` |
| `--wash-success-text` | colour | `color-mix(in srgb, var(--color-success) 70%, var(--color-text))` | The words on the success wash. At least 4.5 against --wash-success. | `color-mix(in srgb, #176B33 70%, #111A33)` | `color-mix(in srgb, #145C2C 70%, #000000)` | `color-mix(in srgb, #27B958 70%, #F3EBDD)` |
| `--wash-warning` | colour | `color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))` | The fill of the warning wash, a pale tint of the warning colour for a status label. Words on it use --wash-warning-text, at least 4.5 against it. | `color-mix(in srgb, #92540C 12%, #FFFFFF)` | `color-mix(in srgb, #7D480A 12%, #FFE600)` | `color-mix(in srgb, #F1A650 12%, #10261E)` |
| `--wash-warning-text` | colour | `color-mix(in srgb, var(--color-warning) 70%, var(--color-text))` | The words on the warning wash. At least 4.5 against --wash-warning. | `color-mix(in srgb, #92540C 70%, #111A33)` | `color-mix(in srgb, #7D480A 70%, #000000)` | `color-mix(in srgb, #F1A650 70%, #F3EBDD)` |
| `--day-picked-surface` | colour | `initial` | The fill behind a picked day of a calendar. Left unset, it takes the chosen fill, --chosen-surface, or that of a tick box. | `initial` | `initial` | `initial` |
| `--day-picked-text` | colour | `initial` | The colour of the number of a picked day. Left unset, it takes --chosen-text, or the page's words. It must reach 4.5 on the picked fill. | `initial` | `initial` | `initial` |
| `--day-picked-line` | colour | `initial` | The colour of the edge of a picked day. Left unset, it takes --chosen-line, or the outline of a tick box. It must be seen on the page (3). | `initial` | `initial` | `initial` |
| `--day-range-surface` | colour | `initial` | The fill of the band between the first and the last day of a range. Left unset, it takes --highlight-surface. The words must reach 4.5 on it. | `initial` | `initial` | `initial` |
| `--day-weekend-surface` | colour | `initial` | The tint of a weekend day, where a calendar asks for it with weekends. Left unset, it takes --highlight-surface. Every kind of day's number must stay readable on it. | `initial` | `initial` | `initial` |
| `--day-today-line` | colour | `initial` | A ring round today, over its underline, in this colour. Left unset, there is none. It must be seen on the page (3). | `initial` | `initial` | `initial` |
| `--day-range-line` | colour | `initial` | A line along the top and bottom of the days between the ends of a picked range, in this colour. Left unset, there is none. It must be seen on the page (3). | `initial` | `initial` | `initial` |
| `--day-range-radius` | length, 0px to 999px in steps of 1px | `initial` | How round the two outer corners at each end of a picked range are. Left unset, a day's own roundness. | `initial` | `initial` | `initial` |
| `--day-refused-text` | colour | `initial` | The number of a day that cannot be picked, which stays struck through. Left unset, the muted colour. Words on the page (4.5). | `initial` | `initial` | `initial` |
| `--day-weekend-text` | colour | `initial` | The number of a weekend day, where the grid marks weekends. Left unset, the colour of any day. Words on the page and on the weekend tint (4.5). | `initial` | `initial` | `initial` |
| `--day-today-decoration` | keyword, `underline` `none` | `underline` | Whether today is underlined: underline, the default, or none. A screen reader is told which day is today either way. | `underline` | `underline` | `underline` |
| `--day-size` | length, 24px to 96px in steps of 4px | `initial` | How wide and tall a day of a calendar is, such as 40px. Never under 24px. Left unset, a day is as wide as a field is tall, and as tall as the brand's tap size. | `initial` | `initial` | `initial` |
| `--day-content-height` | length, 48px to 240px in steps of 8px | `initial` | How tall a day of a calendar is where it holds blocks, such as 96px. It grows where what it holds needs more. Left unset, two and a half of the brand's tap sizes. | `initial` | `initial` | `initial` |
| `--day-radius` | length, 0px to 999px in steps of 1px | `initial` | How round a picked day, a hovered day and today's ring are, such as 999px for a circle. Left unset, it takes the radius of a control. | `initial` | `initial` | `initial` |
| `--plot-room-start` | length, 0px to 200px in steps of 1px | `initial` | The room a plot on axes keeps before the side axis, where its figures are written, such as 48px. Left unset, as much as its words ask for. | `initial` | `initial` | `initial` |
| `--plot-room-end` | length, 0px to 200px in steps of 1px | `initial` | The room a plot on axes keeps after the far end of the axis along the bottom, such as 48px. Left unset, as much as its words ask for. | `initial` | `initial` | `initial` |
| `--plot-room-top` | length, 0px to 200px in steps of 1px | `initial` | The room a plot on axes keeps over the plot, such as 48px. Left unset, as much as its words ask for. | `initial` | `initial` | `initial` |
| `--plot-room-bottom` | length, 0px to 200px in steps of 1px | `initial` | The room a plot on axes keeps under the plot, where the labels along the bottom are written, such as 48px. Left unset, as much as its words ask for. | `initial` | `initial` | `initial` |
| `--schedule-row-height` | length, 24px to 160px in steps of 1px | `initial` | How tall one step of the time view of a schedule is, such as 30px for half an hour. Never under 24px. Left unset, the compact tap size. | `initial` | `initial` | `initial` |
| `--schedule-week-height` | length, 24px to 320px in steps of 1px | `initial` | How tall a week of a schedule's month is at least, such as 100px. Left unset, as tall as its events ask for. A month given a boxheight shares that height instead. | `initial` | `initial` | `initial` |
| `--schedule-head-height` | length, 24px to 96px in steps of 1px | `initial` | How tall the row of day names of a schedule's month is at least, such as 36px. Left unset, as tall as its words. | `initial` | `initial` | `initial` |
| `--day-gap-inline` | length, 0px to 16px in steps of 1px | `initial` | The room between two days of a calendar along a week, such as 4px. A band between the ends of a range is broken by it. Left unset, none. | `initial` | `initial` | `initial` |
| `--day-gap-block` | length, 0px to 16px in steps of 1px | `initial` | The room between two weeks of a calendar, such as 2px. Left unset, a rule's width. | `initial` | `initial` | `initial` |
| `--tree-selected-mark` | colour | `initial` | The colour of a bar down the start edge of a chosen row of a tree. It must be seen on the page (3). Left unset, there is none. A weight under 600 needs it. | `initial` | `initial` | `initial` |
| `--tree-selected-weight` | weight, 100 to 900 | `initial` | How heavy the words of a chosen row of a tree are. Left unset, 600. Under 600 the brand sets --tree-selected-mark too. | `initial` | `initial` | `initial` |
| `--schedule-today-surface` | colour | `initial` | The fill of the circle round today's number in a schedule. It must be seen on the page (3). Left unset, the text colour. | `initial` | `initial` | `initial` |
| `--schedule-today-text` | colour | `initial` | The colour of today's number in that circle. Readable on its fill (4.5). Left unset, the page's surface colour. | `initial` | `initial` | `initial` |
| `--dial-size` | length, 120px to 480px in steps of 1px | `initial` | How wide and tall a dial is where its use names no width, such as 220px. Left unset, 56 times the first space step. | `initial` | `initial` | `initial` |
| `--dial-thumb` | length, 24px to 64px in steps of 1px | `initial` | How wide the thumb of a dial is, which on a clock face is the ring round the chosen number. Never under 24px. Left unset, the slider's thumb. | `initial` | `initial` | `initial` |
| `--dial-dot` | length, 0px to 24px in steps of 1px | `initial` | A dot at the middle of a clock face, where its hand turns, such as 6px. Left unset, there is none. | `initial` | `initial` | `initial` |
| `--dial-surface` | colour | `initial` | The fill of a clock face. Its numbers must be readable on it (4.5) and its hand seen (3). Left unset, none. | `initial` | `initial` | `initial` |
| `--dial-line` | colour | `initial` | The colour of the ring round a clock face. Left unset, the line colour. | `initial` | `initial` | `initial` |
| `--dial-chosen-weight` | weight, 100 to 900 | `initial` | How heavy the chosen number of a clock face is, in its filled thumb. Left unset, 600. | `initial` | `initial` | `initial` |
| `--controlsize-small` | length, 0px to 160px | `2rem` | The height of a control given controlsize small: a button, a toggle or a tab, and the row of a checkbox, radio or switch. It may not be under 24px (WCAG 2.2 AA 2.5.8). | `2rem` | `2rem` | `2rem` |
| `--controlsize-text-small` | length, 0px to 96px in steps of 1px | `0.875rem` | The size of the words of a control given controlsize small. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--controlsize-mark-small` | length, 0px to 160px in steps of 2px | `1rem` | How wide and tall the box of a control given controlsize small is, when it is a checkbox or a radio. | `1rem` | `1rem` | `1rem` |
| `--controlsize-switch-width-small` | length, 0px to 160px in steps of 2px | `2.25rem` | How wide the track of a control given controlsize small is, when it is a switch. | `2.25rem` | `2.25rem` | `2.25rem` |
| `--controlsize-switch-height-small` | length, 0px to 160px in steps of 2px | `1.25rem` | How tall the track of a control given controlsize small is, when it is a switch. | `1.25rem` | `1.25rem` | `1.25rem` |
| `--controlsize-padding-small` | length, 0px to 160px in steps of 1px | `var(--space-3)` | The room to each side of the words of a control given controlsize small, when it is a button or a toggle. | `0.875rem` | `0.875rem` | `0.875rem` |
| `--controlsize-icon-small` | length, 0px to 160px in steps of 1px | `1rem` | How big a symbol of a control given controlsize small is. | `1rem` | `1rem` | `1rem` |
| `--controlsize-large` | length, 0px to 160px | `3.25rem` | The height of a control given controlsize large: a button, a toggle or a tab, and the row of a checkbox, radio or switch. It may not be under 24px (WCAG 2.2 AA 2.5.8). | `3.25rem` | `3.25rem` | `3.25rem` |
| `--controlsize-text-large` | length, 0px to 96px in steps of 1px | `1.125rem` | The size of the words of a control given controlsize large. | `1.125rem` | `1.125rem` | `1.125rem` |
| `--controlsize-mark-large` | length, 0px to 160px in steps of 2px | `1.5rem` | How wide and tall the box of a control given controlsize large is, when it is a checkbox or a radio. | `1.5rem` | `1.5rem` | `1.5rem` |
| `--controlsize-switch-width-large` | length, 0px to 160px in steps of 2px | `3.5rem` | How wide the track of a control given controlsize large is, when it is a switch. | `3.5rem` | `3.5rem` | `3.5rem` |
| `--controlsize-switch-height-large` | length, 0px to 160px in steps of 2px | `1.875rem` | How tall the track of a control given controlsize large is, when it is a switch. | `1.875rem` | `1.875rem` | `1.875rem` |
| `--controlsize-padding-large` | length, 0px to 160px in steps of 1px | `var(--space-5)` | The room to each side of the words of a control given controlsize large, when it is a button or a toggle. | `2rem` | `2rem` | `2rem` |
| `--controlsize-icon-large` | length, 0px to 160px in steps of 1px | `1.5rem` | How big a symbol of a control given controlsize large is. | `1.5rem` | `1.5rem` | `1.5rem` |
| `--slider-length` | length, 0px to 800px in steps of 8px | `10rem` | How long an upright slider is. | `10rem` | `10rem` | `10rem` |
| `--extent-xs` | length-or-share, 0px to 3840px | `2rem` | How wide or tall one box is when a use gives it the xs step of the extent scale, with boxwidth or boxheight. | `2rem` | `2rem` | `2rem` |
| `--extent-sm` | length-or-share, 0px to 3840px | `4rem` | How wide or tall one box is when a use gives it the sm step of the extent scale, with boxwidth or boxheight. | `4rem` | `4rem` | `4rem` |
| `--extent-md` | length-or-share, 0px to 3840px | `8rem` | How wide or tall one box is when a use gives it the md step of the extent scale, with boxwidth or boxheight. | `8rem` | `8rem` | `8rem` |
| `--extent-lg` | length-or-share, 0px to 3840px | `12rem` | How wide or tall one box is when a use gives it the lg step of the extent scale, with boxwidth or boxheight. | `12rem` | `12rem` | `12rem` |
| `--extent-xl` | length-or-share, 0px to 3840px | `16rem` | How wide or tall one box is when a use gives it the xl step of the extent scale, with boxwidth or boxheight. | `16rem` | `16rem` | `16rem` |
| `--extent-2xl` | length-or-share, 0px to 3840px | `20rem` | How wide or tall one box is when a use gives it the 2xl step of the extent scale, with boxwidth or boxheight. | `20rem` | `20rem` | `20rem` |
| `--extent-3xl` | length-or-share, 0px to 3840px | `24rem` | How wide or tall one box is when a use gives it the 3xl step of the extent scale, with boxwidth or boxheight. | `24rem` | `24rem` | `24rem` |
| `--extent-4xl` | length-or-share, 0px to 3840px | `32rem` | How wide or tall one box is when a use gives it the 4xl step of the extent scale, with boxwidth or boxheight. | `32rem` | `32rem` | `32rem` |
| `--extent-full` | length-or-share, 0px to 3840px | `100%` | How wide or tall one box is when a use gives it the full step of the extent scale, with boxwidth or boxheight. | `100%` | `100%` | `100%` |
| `--focus-ring-width` | length, 0px to 16px in steps of 0.5px | `initial` | How thick the ring round what has the keyboard focus is, such as 3px. Never under 2px (IR558). Left unset, it is --tier-border-width. | `initial` | `initial` | `initial` |
| `--focus-ring-offset` | length, 0px to 4px in steps of 0.5px | `initial` | How far the focus ring stands from what it goes round, such as 0px for a ring that touches the control. It is never drawn over the control, where its colour could be lost, and never further off than rings have room for. A ring drawn inside a row, a segment or a day, where nothing may cut it, stays inside. Left unset, it is the first space step round most controls, and 2px round a slider's knob, a dial and a choice drawn as a card, a swatch or a symbol. | `initial` | `initial` | `initial` |
| `--focus-ring-color` | colour | `initial` | The colour of the focus ring. At least 3 against the page, a raised and an overlay surface and a field (IR559). Left unset, it is the text colour, or the words of the dark area the control is in. | `initial` | `initial` | `initial` |
| `--focus-ring-softness` | share, 0% to 100% | `initial` | How much of the surface behind shows in the focus ring, from 0% to 100%, for a softer ring. The softened ring is still at least 3 against every surface (IR559). Left unset, the ring is solid. | `initial` | `initial` | `initial` |
| `--field-wrong-ring` | length, 0px to 8px in steps of 0.5px | `initial` | How wide a soft ring stands round a field that is not right, beside its edge in the error colour and the words of its error. Left unset, there is none. | `initial` | `initial` | `initial` |
| `--field-wrong-words` | share, 0% to 100% | `initial` | How much of the error colour the words typed or chosen in a field that is not right take, and the arrow of a select or a list, from 0% to 100%. Its error's words still say what is wrong. Left unset, they stay the text colour. | `initial` | `initial` | `initial` |
| `--field-disabled-tint` | share, 0% to 6% | `initial` | How much of the text colour tints the fill of a disabled field, under its dashed edge, from 0% to 6%. Left unset, it is the surface colour. | `initial` | `initial` | `initial` |
| `--wash-info` | colour | `color-mix(in srgb, var(--color-muted) 8%, var(--color-surface))` | The fill of the info wash, a pale tint of the info tone (the muted colour). Words on it use --wash-info-text, at least 4.5 against it. | `color-mix(in srgb, #55607F 8%, #FFFFFF)` | `color-mix(in srgb, #1C1C1C 8%, #FFE600)` | `color-mix(in srgb, #B9B4A6 8%, #10261E)` |
| `--wash-info-text` | colour | `color-mix(in srgb, var(--color-muted) 35%, var(--color-text))` | The words on the info wash. At least 4.5 against --wash-info. | `color-mix(in srgb, #55607F 35%, #111A33)` | `color-mix(in srgb, #1C1C1C 35%, #000000)` | `color-mix(in srgb, #B9B4A6 35%, #F3EBDD)` |
| `--wash-pale` | colour | `color-mix(in srgb, var(--color-action) 8%, var(--color-surface))` | The fill of the pale wash, a pale tint of the action colour, pale. Words on it use --wash-pale-text, at least 4.5 against it. | `color-mix(in srgb, #2447F9 8%, #FFFFFF)` | `color-mix(in srgb, #C00066 8%, #FFE600)` | `color-mix(in srgb, #C9A45C 8%, #10261E)` |
| `--wash-pale-text` | colour | `color-mix(in srgb, var(--color-action) 35%, var(--color-text))` | The words on the pale wash. At least 4.5 against --wash-pale. | `color-mix(in srgb, #2447F9 35%, #111A33)` | `color-mix(in srgb, #C00066 35%, #000000)` | `color-mix(in srgb, #C9A45C 35%, #F3EBDD)` |
| `--wash-data-1` | colour | `color-mix(in srgb, var(--data-1) 10%, var(--color-surface))` | The fill of the data-1 wash, a pale tint of data colour 1. Words on it use --wash-data-1-text, at least 4.5 against it. | `color-mix(in srgb, #275DA7 10%, #FFFFFF)` | `color-mix(in srgb, #224F8F 10%, #FFE600)` | `color-mix(in srgb, #8CB1E4 10%, #10261E)` |
| `--wash-data-1-text` | colour | `color-mix(in srgb, var(--data-1) 35%, var(--color-text))` | The words on the data-1 wash. At least 4.5 against --wash-data-1. | `color-mix(in srgb, #275DA7 35%, #111A33)` | `color-mix(in srgb, #224F8F 35%, #000000)` | `color-mix(in srgb, #8CB1E4 35%, #F3EBDD)` |
| `--wash-data-2` | colour | `color-mix(in srgb, var(--data-2) 10%, var(--color-surface))` | The fill of the data-2 wash, a pale tint of data colour 2. Words on it use --wash-data-2-text, at least 4.5 against it. | `color-mix(in srgb, #196B3B 10%, #FFFFFF)` | `color-mix(in srgb, #165C33 10%, #FFE600)` | `color-mix(in srgb, #2FC76E 10%, #10261E)` |
| `--wash-data-2-text` | colour | `color-mix(in srgb, var(--data-2) 35%, var(--color-text))` | The words on the data-2 wash. At least 4.5 against --wash-data-2. | `color-mix(in srgb, #196B3B 35%, #111A33)` | `color-mix(in srgb, #165C33 35%, #000000)` | `color-mix(in srgb, #2FC76E 35%, #F3EBDD)` |
| `--wash-data-3` | colour | `color-mix(in srgb, var(--data-3) 10%, var(--color-surface))` | The fill of the data-3 wash, a pale tint of data colour 3. Words on it use --wash-data-3-text, at least 4.5 against it. | `color-mix(in srgb, #B47B2A 10%, #FFFFFF)` | `color-mix(in srgb, #A57127 10%, #FFE600)` | `color-mix(in srgb, #A87327 10%, #10261E)` |
| `--wash-data-3-text` | colour | `color-mix(in srgb, var(--data-3) 35%, var(--color-text))` | The words on the data-3 wash. At least 4.5 against --wash-data-3. | `color-mix(in srgb, #B47B2A 35%, #111A33)` | `color-mix(in srgb, #A57127 35%, #000000)` | `color-mix(in srgb, #A87327 35%, #F3EBDD)` |
| `--wash-data-4` | colour | `color-mix(in srgb, var(--data-4) 10%, var(--color-surface))` | The fill of the data-4 wash, a pale tint of data colour 4. Words on it use --wash-data-4-text, at least 4.5 against it. | `color-mix(in srgb, #AB285F 10%, #FFFFFF)` | `color-mix(in srgb, #932352 10%, #FFE600)` | `color-mix(in srgb, #E797B8 10%, #10261E)` |
| `--wash-data-4-text` | colour | `color-mix(in srgb, var(--data-4) 35%, var(--color-text))` | The words on the data-4 wash. At least 4.5 against --wash-data-4. | `color-mix(in srgb, #AB285F 35%, #111A33)` | `color-mix(in srgb, #932352 35%, #000000)` | `color-mix(in srgb, #E797B8 35%, #F3EBDD)` |
| `--wash-data-5` | colour | `color-mix(in srgb, var(--data-5) 10%, var(--color-surface))` | The fill of the data-5 wash, a pale tint of data colour 5. Words on it use --wash-data-5-text, at least 4.5 against it. | `color-mix(in srgb, #7F30CD 10%, #FFFFFF)` | `color-mix(in srgb, #6D29B1 10%, #FFE600)` | `color-mix(in srgb, #C49FE9 10%, #10261E)` |
| `--wash-data-5-text` | colour | `color-mix(in srgb, var(--data-5) 35%, var(--color-text))` | The words on the data-5 wash. At least 4.5 against --wash-data-5. | `color-mix(in srgb, #7F30CD 35%, #111A33)` | `color-mix(in srgb, #6D29B1 35%, #000000)` | `color-mix(in srgb, #C49FE9 35%, #F3EBDD)` |
| `--wash-data-6` | colour | `color-mix(in srgb, var(--data-6) 10%, var(--color-surface))` | The fill of the data-6 wash, a pale tint of data colour 6. Words on it use --wash-data-6-text, at least 4.5 against it. | `color-mix(in srgb, #239595 10%, #FFFFFF)` | `color-mix(in srgb, #208989 10%, #FFE600)` | `color-mix(in srgb, #218B8B 10%, #10261E)` |
| `--wash-data-6-text` | colour | `color-mix(in srgb, var(--data-6) 35%, var(--color-text))` | The words on the data-6 wash. At least 4.5 against --wash-data-6. | `color-mix(in srgb, #239595 35%, #111A33)` | `color-mix(in srgb, #208989 35%, #000000)` | `color-mix(in srgb, #218B8B 35%, #F3EBDD)` |
| `--wash-data-7` | colour | `color-mix(in srgb, var(--data-7) 10%, var(--color-surface))` | The fill of the data-7 wash, a pale tint of data colour 7. Words on it use --wash-data-7-text, at least 4.5 against it. | `color-mix(in srgb, #655F18 10%, #FFFFFF)` | `color-mix(in srgb, #575114 10%, #FFE600)` | `color-mix(in srgb, #BDB12C 10%, #10261E)` |
| `--wash-data-7-text` | colour | `color-mix(in srgb, var(--data-7) 35%, var(--color-text))` | The words on the data-7 wash. At least 4.5 against --wash-data-7. | `color-mix(in srgb, #655F18 35%, #111A33)` | `color-mix(in srgb, #575114 35%, #000000)` | `color-mix(in srgb, #BDB12C 35%, #F3EBDD)` |
| `--wash-data-8` | colour | `color-mix(in srgb, var(--data-8) 10%, var(--color-surface))` | The fill of the data-8 wash, a pale tint of data colour 8. Words on it use --wash-data-8-text, at least 4.5 against it. | `color-mix(in srgb, #B02929 10%, #FFFFFF)` | `color-mix(in srgb, #982424 10%, #FFE600)` | `color-mix(in srgb, #E79A9A 10%, #10261E)` |
| `--wash-data-8-text` | colour | `color-mix(in srgb, var(--data-8) 35%, var(--color-text))` | The words on the data-8 wash. At least 4.5 against --wash-data-8. | `color-mix(in srgb, #B02929 35%, #111A33)` | `color-mix(in srgb, #982424 35%, #000000)` | `color-mix(in srgb, #E79A9A 35%, #F3EBDD)` |
| `--wash-info-edge` | colour | `var(--color-muted)` | The edge that matches the info wash, drawn by washedge. At least 3 against the page. | `#55607F` | `#1C1C1C` | `#B9B4A6` |
| `--wash-pale-edge` | colour | `var(--color-action)` | The edge that matches the pale wash, drawn by washedge. At least 3 against the page. | `#2447F9` | `#C00066` | `#C9A45C` |
| `--wash-success-solid` | colour | `var(--color-success)` | The fill of the success-solid wash, a full fill in the success colour. Words on it use --wash-success-solid-text, at least 4.5 against it. | `#176B33` | `#145C2C` | `#27B958` |
| `--wash-success-solid-text` | colour | `var(--color-surface)` | The words on the success-solid wash. At least 4.5 against --wash-success-solid. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--wash-success-solid-edge` | colour | `var(--color-success)` | The edge that matches the success-solid wash, drawn by washedge. At least 3 against the page. | `#176B33` | `#145C2C` | `#27B958` |
| `--wash-warning-solid` | colour | `var(--color-warning)` | The fill of the warning-solid wash, a full fill in the warning colour. Words on it use --wash-warning-solid-text, at least 4.5 against it. | `#92540C` | `#7D480A` | `#F1A650` |
| `--wash-warning-solid-text` | colour | `var(--color-surface)` | The words on the warning-solid wash. At least 4.5 against --wash-warning-solid. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--wash-warning-solid-edge` | colour | `var(--color-warning)` | The edge that matches the warning-solid wash, drawn by washedge. At least 3 against the page. | `#92540C` | `#7D480A` | `#F1A650` |
| `--wash-danger-solid` | colour | `var(--color-danger)` | The fill of the danger-solid wash, a full fill in the danger colour. Words on it use --wash-danger-solid-text, at least 4.5 against it. | `#B3261E` | `#9E0031` | `#F2A08C` |
| `--wash-danger-solid-text` | colour | `var(--color-surface)` | The words on the danger-solid wash. At least 4.5 against --wash-danger-solid. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--wash-danger-solid-edge` | colour | `var(--color-danger)` | The edge that matches the danger-solid wash, drawn by washedge. At least 3 against the page. | `#B3261E` | `#9E0031` | `#F2A08C` |
| `--wash-info-solid` | colour | `var(--color-muted)` | The fill of the info-solid wash, a full fill in the info colour. Words on it use --wash-info-solid-text, at least 4.5 against it. | `#55607F` | `#1C1C1C` | `#B9B4A6` |
| `--wash-info-solid-text` | colour | `var(--color-surface)` | The words on the info-solid wash. At least 4.5 against --wash-info-solid. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--wash-info-solid-edge` | colour | `var(--color-muted)` | The edge that matches the info-solid wash, drawn by washedge. At least 3 against the page. | `#55607F` | `#1C1C1C` | `#B9B4A6` |
| `--wash-secondary-solid` | colour | `var(--color-secondary)` | The fill of the secondary-solid wash, a full fill in the secondary colour. Words on it use --wash-secondary-solid-text, at least 4.5 against it. | `#3A4566` | `#2E2E2E` | `#DCD3C3` |
| `--wash-secondary-solid-text` | colour | `var(--color-surface)` | The words on the secondary-solid wash. At least 4.5 against --wash-secondary-solid. | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--wash-secondary-solid-edge` | colour | `var(--color-secondary)` | The edge that matches the secondary-solid wash, drawn by washedge. At least 3 against the page. | `#3A4566` | `#2E2E2E` | `#DCD3C3` |
| `--wash-faint` | colour | `color-mix(in srgb, var(--color-text) 3%, var(--color-surface))` | The fill of the faint wash, a very light tint that keeps the page's own words, muted words and tones, such as a side bar or a quiet panel. Where a page draws it, words, muted words and tones are held at 4.5 against it. | `color-mix(in srgb, #111A33 3%, #FFFFFF)` | `color-mix(in srgb, #000000 3%, #FFE600)` | `color-mix(in srgb, #F3EBDD 3%, #10261E)` |
| `--wash-faint-text` | colour | `var(--color-text)` | The words on the faint wash. At least 4.5 against --wash-faint. | `#111A33` | `#000000` | `#F3EBDD` |
| `--wash-faint-edge` | colour | `var(--color-muted)` | The edge that matches the faint wash, drawn by washedge. At least 3 against the page. | `#55607F` | `#1C1C1C` | `#B9B4A6` |
| `--wash-edge-width` | length, 1px to 8px in steps of 1px | `initial` | How wide the edge of washedge is drawn, such as 2px round a selected card. Left unset it is as wide as the brand's rule, and a card keeps the width of its own edge. | `initial` | `initial` | `initial` |
| `--tree-selected-surface` | colour | `initial` | The fill of a selected item in a tree, such as a pale tint of the action colour. The words on it are held at 4.5. Left unset it is --highlight-surface. A selected item is also drawn with heavier words. | `initial` | `initial` | `initial` |
| `--wash-success-edge` | colour | `var(--color-success)` | The edge that matches the success wash, drawn by washedge. At least 3 against the page. | `#176B33` | `#145C2C` | `#27B958` |
| `--wash-warning-edge` | colour | `var(--color-warning)` | The edge that matches the warning wash, drawn by washedge. At least 3 against the page. | `#92540C` | `#7D480A` | `#F1A650` |
| `--wash-danger-edge` | colour | `var(--color-danger)` | The edge that matches the danger wash, drawn by washedge. At least 3 against the page. | `#B3261E` | `#9E0031` | `#F2A08C` |
| `--wash-data-1-edge` | colour | `var(--data-1)` | The edge that matches the data-1 wash, drawn by washedge. At least 3 against the page. | `#275DA7` | `#224F8F` | `#8CB1E4` |
| `--wash-data-2-edge` | colour | `var(--data-2)` | The edge that matches the data-2 wash, drawn by washedge. At least 3 against the page. | `#196B3B` | `#165C33` | `#2FC76E` |
| `--wash-data-3-edge` | colour | `var(--data-3)` | The edge that matches the data-3 wash, drawn by washedge. At least 3 against the page. | `#B47B2A` | `#A57127` | `#A87327` |
| `--wash-data-4-edge` | colour | `var(--data-4)` | The edge that matches the data-4 wash, drawn by washedge. At least 3 against the page. | `#AB285F` | `#932352` | `#E797B8` |
| `--wash-data-5-edge` | colour | `var(--data-5)` | The edge that matches the data-5 wash, drawn by washedge. At least 3 against the page. | `#7F30CD` | `#6D29B1` | `#C49FE9` |
| `--wash-data-6-edge` | colour | `var(--data-6)` | The edge that matches the data-6 wash, drawn by washedge. At least 3 against the page. | `#239595` | `#208989` | `#218B8B` |
| `--wash-data-7-edge` | colour | `var(--data-7)` | The edge that matches the data-7 wash, drawn by washedge. At least 3 against the page. | `#655F18` | `#575114` | `#BDB12C` |
| `--wash-data-8-edge` | colour | `var(--data-8)` | The edge that matches the data-8 wash, drawn by washedge. At least 3 against the page. | `#B02929` | `#982424` | `#E79A9A` |
| `--segment-line` | colour | `var(--color-line)` | The line round a row of segments and between them. The default is the box line colour. | `#C5CEE6` | `#000000` | `#635F3A` |
| `--tick-wrong-surface` | colour | `var(--color-action)` | The fill of a drawn box that is ticked and marked wrong. The default is the action colour. The mark in it is drawn in the button's words colour, so keep that readable on it. | `#2447F9` | `#C00066` | `#C9A45C` |
| `--tab-frame-line` | colour | `transparent` | The edge of a tab that is not chosen, in a row of tabs drawn as cards. The default, transparent, draws none. | `transparent` | `transparent` | `transparent` |
| `--tab-frame-surface` | colour | `transparent` | The fill of a tab that is not chosen, in a row of tabs drawn as cards. The default, transparent, draws none. The tab's words are held readable on the page surface, so keep the fill close to it. | `transparent` | `transparent` | `transparent` |
| `--tab-rail-width` | length, 0px to 8px in steps of 1px | `var(--rule-width)` | The line under a row of tabs, or beside an upright one. The default is the rule width. 0px draws the chosen tab's bar with no rail. | `1px` | `3px` | `1px` |

## Palette

Raw values. Each brand has its own, and only that brand uses them. Everything else points at them.

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--palette-black` | - | `#000000` | - |
| `--palette-blood` | - | `#9E0031` | - |
| `--palette-blue` | `#2447F9` | - | - |
| `--palette-brass` | - | - | `#C9A45C` |
| `--palette-butter` | `#FFE9A8` | - | - |
| `--palette-cream` | - | - | `#F3EBDD` |
| `--palette-forest` | - | - | `#10261E` |
| `--palette-ink` | `#111A33` | - | - |
| `--palette-magenta` | - | `#C00066` | - |
| `--palette-mist` | `#C5CEE6` | - | - |
| `--palette-moss` | - | - | `#635F3A` |
| `--palette-night` | - | - | `#050D0A` |
| `--palette-pebble` | - | - | `#8C887A` |
| `--palette-pink` | - | `#E8007A` | - |
| `--palette-red` | `#B3261E` | - | - |
| `--palette-rose` | - | - | `#F2A08C` |
| `--palette-slate` | `#55607F` | - | - |
| `--palette-soot` | - | `#1C1C1C` | - |
| `--palette-steel` | `#7683A6` | - | - |
| `--palette-stone` | - | - | `#B9B4A6` |
| `--palette-white` | `#FFFFFF` | `#FFFFFF` | - |
| `--palette-yellow` | - | `#FFE600` | - |

## Shared settings

The same in every brand. They live in the base, `packages/definition/base/brands/shared.css`.

| Setting | Value |
|---|---|
| `--space-0` | `0px` |
| `--font-code` | `"JetBrains Mono", ui-monospace, monospace` |
| `--icon-line` | `2px` |
| `--avatar-size` | `2.5rem` |
| `--dot-size` | `0.625rem` |
| `--text-area-min` | `6rem` |
| `--scroll-max` | `15rem` |
| `--group-label-height` | `2rem` |
| `--badge-height` | `1.375rem` |
| `--tag-height` | `1.375rem` |
| `--text-badge` | `0.75rem` |
| `--badge-icon-size` | `0.875rem` |
| `--meter-height` | `0.5rem` |
| `--thickness-hairline` | `2px` |
| `--thickness-thin` | `4px` |
| `--thickness-thick` | `1rem` |
| `--thickness-heavy` | `1.5rem` |
| `--radius-none` | `0px` |
| `--media-full` | `100%` |
| `--ratio-square` | `1` |
| `--ratio-wide` | `1.7778` |
| `--ratio-classic` | `1.3333` |
| `--ratio-tall` | `0.75` |
| `--ratio-portrait` | `0.6667` |
| `--icon-size-small` | `1rem` |
| `--icon-size-large` | `2rem` |
| `--icon-size-huge` | `2.5rem` |
| `--ring-none` | `0 0 0 0 transparent` |
| `--glow-none` | `0 0 0 0 transparent` |
| `--frame-narrow` | `40rem` |
| `--frame-regular` | `64rem` |
| `--frame-wide` | `80rem` |
| `--frame-wider` | `96rem` |
| `--measure-narrow` | `45ch` |
| `--measure-regular` | `70ch` |
| `--measure-wide` | `90ch` |
| `--measure-none` | `none` |
| `--column-narrow` | `6rem` |
| `--column-regular` | `9rem` |
| `--column-wide` | `14rem` |
| `--stagger-short` | `40ms` |
| `--stagger-regular` | `80ms` |
| `--stagger-long` | `140ms` |
| `--blur-none` | `0px` |
| `--blur-soft` | `4px` |
| `--blur-strong` | `12px` |
| `--panel-height-fit` | `auto` |
| `--panel-height-half` | `50dvh` |
| `--panel-height-tall` | `85dvh` |
| `--panel-height-full` | `100dvh` |

## Changing a setting on a page

A page may change a setting while it runs, on the element that carries `data-brand` (see [brands](../brands.md#change-a-setting-live-on-a-page)). Every setting keeps the brand file's name there, except these:

| In the brand file | On a page |
|---|---|
| `--button-bare-open-look` | Read when the stylesheet is written, so a page cannot change it |
| `--button-danger-open-look` | Read when the stylesheet is written, so a page cannot change it |
| `--button-open-look` | Read when the stylesheet is written, so a page cannot change it |
| `--button-quiet-open-look` | Read when the stylesheet is written, so a page cannot change it |
| `--button-secondary-open-look` | Read when the stylesheet is written, so a page cannot change it |
| `--button-success-open-look` | Read when the stylesheet is written, so a page cannot change it |
| `--button-tone-hover` | Read when the stylesheet is written, so a page cannot change it |
| `--button-warning-open-look` | Read when the stylesheet is written, so a page cannot change it |
| `--card-border-image` | Read when the stylesheet is written, so a page cannot change it |
| `--choice-row` | Read when the stylesheet is written, so a page cannot change it |
| `--field-parts` | Read when the stylesheet is written, so a page cannot change it |
| `--font-body` | `--ir-font-body` |
| `--font-code` | `--ir-font-code` |
| `--font-display` | `--ir-font-display` |
| `--font-heading` | `--ir-font-heading` |
| `--font-synthesis` | Read when the stylesheet is written, so a page cannot change it |
| `--icon-set` | Read when the stylesheet is written, so a page cannot change it |
| `--letter-smoothing` | Read when the stylesheet is written, so a page cannot change it |
| `--print-margin` | Read when the stylesheet is written, so a page cannot change it |
| `--reason-place` | Read when the stylesheet is written, so a page cannot change it |
| `--required-mark` | Read when the stylesheet is written, so a page cannot change it |
| `--tap-min-coarse` | Read when the stylesheet is written, so a page cannot change it |

## Readability floors

A floor is a pair that must stay readable. The check refuses a brand that goes under one (IR505). Text pairs need 4.5 (WCAG 1.4.3). Pairs marked non-text, such as an edge, a ring or a fill, need 3 (WCAG 1.4.11). The last columns are each brand's measured contrast for the pair.

| Text | On | Least | Kind | Why | Brand a | Brand b | Brand c |
|---|---|---|---|---|---|---|---|
| `--color-text` | `--color-surface` | 4.5 | text | Body text must be readable on its background. | 17.22 | 16.57 | 13.46 |
| `--color-muted` | `--color-surface` | 4.5 | text | Quieter text must still be readable. | 6.24 | 13.45 | 7.69 |
| `--button-text` | `--button-surface` | 4.5 | text | A button's label must be readable on the button. | 6.28 | 4.71 | 6.79 |
| `--badge-text` | `--badge-surface` | 4.5 | text | A badge's label must be readable on the badge. | 15.28 | 16.57 | 6.79 |
| `--color-danger` | `--color-surface` | 4.5 | text | An error message must be readable on its background. | 6.54 | 6.63 | 7.73 |
| `--code-keyword` | `--highlight-surface` | 4.5 | text | A language's own words in a code sample must be readable on its own surface. | 5.57 | 6.12 | 5.28 |
| `--code-keyword` | `--color-surface` | 4.5 | text | A language's own words in a code sample must be readable on the page, where a bare sample sits. | 6.28 | 4.83 | 6.79 |
| `--code-string` | `--highlight-surface` | 4.5 | text | Quoted words in a code sample must be readable on its own surface. | 5.85 | 8.09 | 4.82 |
| `--code-string` | `--color-surface` | 4.5 | text | Quoted words in a code sample must be readable on the page, where a bare sample sits. | 6.59 | 6.38 | 6.20 |
| `--code-number` | `--highlight-surface` | 4.5 | text | Numbers in a code sample must be readable on its own surface. | 5.33 | 7.49 | 6.09 |
| `--code-number` | `--color-surface` | 4.5 | text | Numbers in a code sample must be readable on the page, where a bare sample sits. | 6.01 | 5.91 | 7.82 |
| `--code-comment` | `--highlight-surface` | 4.5 | text | Comments and line numbers in a code sample must be readable on its own surface. | 5.54 | 17.04 | 5.99 |
| `--code-comment` | `--color-surface` | 4.5 | text | Comments and line numbers in a code sample must be readable on the page, where a bare sample sits. | 6.24 | 13.45 | 7.69 |
| `--code-name` | `--highlight-surface` | 4.5 | text | Names in a code sample must be readable on its own surface. | 8.38 | 13.58 | 8.35 |
| `--code-name` | `--color-surface` | 4.5 | text | Names in a code sample must be readable on the page, where a bare sample sits. | 9.45 | 10.72 | 10.73 |
| `--mark-text` | `--mark-surface` | 4.5 | text | Highlighted words must be readable on the highlight. | 14.33 | 16.57 | 6.79 |
| `--avatar-text` | `--avatar-surface` | 4.5 | text | Initials must be readable on the avatar. | 6.28 | 16.57 | 5.49 |
| `--tip-text` | `--tip-surface` | 4.5 | text | A tooltip's words must be readable on the tooltip. | 17.22 | 16.57 | 13.46 |
| `--color-text` | `--field-surface` | 4.5 | text | What is typed in a field must be readable on the field. | 17.22 | 21.00 | 13.46 |
| `--field-text` | `--field-surface` | 4.5 | text | What is typed in a field must be readable on the field in its own colour too. | not measurable | not measurable | not measurable |
| `--color-muted` | `--field-surface` | 4.5 | text | Hint words inside a field must be readable on the field. | 6.24 | 17.04 | 7.69 |
| `--color-danger` | `--field-surface` | 4.5 | text | An error shown with a field must be readable on the field. | 6.54 | 8.41 | 7.73 |
| `--field-line` | `--field-surface` | 3 | non-text | A field's edge must be visible against the field itself. | 3.77 | 21.00 | 4.49 |
| `--field-line` | `--color-surface` | 3 | non-text | A field's edge must be visible against the page. | 3.77 | 16.57 | 4.49 |
| `--field-underline-line` | `--field-surface` | 3 | non-text | The line is all that shows where an underlined field is. | not measurable | not measurable | not measurable |
| `--field-underline-line` | `--color-surface` | 3 | non-text | The line is all that shows where an underlined field is. | not measurable | not measurable | not measurable |
| `--field-underline-focus` | `--field-surface` | 3 | non-text | The line is all that shows where an underlined field is. | not measurable | not measurable | not measurable |
| `--field-underline-focus` | `--color-surface` | 3 | non-text | The line is all that shows where an underlined field is. | not measurable | not measurable | not measurable |
| `--field-underline-open` | `--field-surface` | 3 | non-text | The line is all that shows where an underlined field is. | not measurable | not measurable | not measurable |
| `--field-underline-open` | `--color-surface` | 3 | non-text | The line is all that shows where an underlined field is. | not measurable | not measurable | not measurable |
| `--color-text` | `--color-surface` | 3 | non-text | The focus ring and the edge of a status dot are drawn in the text colour, and must be visible on the page. | 17.22 | 16.57 | 13.46 |
| `--color-text` | `--field-surface` | 3 | non-text | The focus ring drawn around a field must be visible against the field. | 17.22 | 21.00 | 13.46 |
| `--color-action` | `--color-surface` | 3 | non-text | The action colour is used as a fill (ticks, sliders, bars, dots) and must be visible on the page. | 6.28 | 4.83 | 6.79 |
| `--color-action` | `--pick-surface` | 3 | non-text | A ticked checkbox or radio is filled with the action colour and must be visible on its box. | 6.28 | 6.12 | 6.79 |
| `--pick-line` | `--pick-surface` | 3 | non-text | The outline of a checkbox, radio or switch must be visible against its own box. | 6.28 | 21.00 | 6.79 |
| `--pick-line` | `--color-surface` | 3 | non-text | The outline of a checkbox, radio or switch must be visible against the page. | 6.28 | 16.57 | 6.79 |
| `--pick-line` | `--color-raised` | 3 | non-text | The filled symbol of a pressed toggle button with no fill is drawn in this colour, and must be visible on a card and on an overlay. | 6.28 | 16.57 | 6.79 |
| `--pick-line` | `--color-overlay` | 3 | non-text | The filled symbol of a pressed toggle button with no fill is drawn in this colour, and must be visible on a card and on an overlay. | 6.28 | 16.57 | 6.79 |
| `--color-text` | `--highlight-surface` | 4.5 | text | Words in a hovered, focused or active row of a menu, list or navigation must be readable on the row's fill. | 15.28 | 21.00 | 10.47 |
| `--color-text` | `--nav-link-hover-surface` | 4.5 | text | The words of a link in a navigation must be readable on its fill under a pointer. | not measurable | not measurable | not measurable |
| `--button-border-color` | `--color-surface` | 3 | non-text | A button's edge must be visible on the page, or its fill where the edge is fully clear. | 6.28 | 16.57 | 6.79 |
| `--color-action` | `--color-surface` | 4.5 | text | The action colour used as text (a link or a word in the action tone) must be readable on the page. | 6.28 | 4.83 | 6.79 |
| `--color-action` | `--field-surface` | 4.5 | text | The action colour used as text beside or inside a field must be readable on the field. | 6.28 | 6.12 | 6.79 |
| `--color-success` | `--color-surface` | 4.5 | text | Success words must be readable on the page. | 6.59 | 6.38 | 6.20 |
| `--color-warning` | `--color-surface` | 4.5 | text | Warning words must be readable on the page. | 6.01 | 5.91 | 7.82 |
| `--color-disabled` | `--color-surface` | 3 | non-text | A disabled control must still be seen on the page. | 3.33 | 3.69 | 3.65 |
| `--color-success` | `--field-surface` | 4.5 | text | Success words must be readable on a field. | 6.59 | 8.09 | 6.20 |
| `--color-warning` | `--field-surface` | 4.5 | text | Warning words must be readable on a field. | 6.01 | 7.49 | 7.82 |
| `--color-disabled` | `--field-surface` | 3 | non-text | A disabled control must still be seen on a field. | 3.33 | 4.68 | 3.65 |
| `--data-1` | `--color-surface` | 3 | non-text | Data colour 1 is drawn as a shape and must be visible on the page. | 6.54 | 6.42 | 7.23 |
| `--data-1-text` | `--data-1` | 4.5 | text | The words on data colour 1 must be readable on it. | 6.54 | 8.13 | 9.52 |
| `--data-2` | `--color-surface` | 3 | non-text | Data colour 2 is drawn as a shape and must be visible on the page. | 6.55 | 6.34 | 7.22 |
| `--data-2-text` | `--data-2` | 4.5 | text | The words on data colour 2 must be readable on it. | 6.55 | 8.04 | 9.52 |
| `--data-3` | `--color-surface` | 3 | non-text | Data colour 3 is drawn as a shape and must be visible on the page. | 3.62 | 3.32 | 3.90 |
| `--data-3-text` | `--data-3` | 4.5 | text | The words on data colour 3 must be readable on it. | 5.81 | 4.99 | 5.15 |
| `--data-4` | `--color-surface` | 3 | non-text | Data colour 4 is drawn as a shape and must be visible on the page. | 6.56 | 6.37 | 7.22 |
| `--data-4-text` | `--data-4` | 4.5 | text | The words on data colour 4 must be readable on it. | 6.56 | 8.07 | 9.52 |
| `--data-5` | `--color-surface` | 3 | non-text | Data colour 5 is drawn as a shape and must be visible on the page. | 6.55 | 6.37 | 7.19 |
| `--data-5-text` | `--data-5` | 4.5 | text | The words on data colour 5 must be readable on it. | 6.55 | 8.07 | 9.48 |
| `--data-6` | `--color-surface` | 3 | non-text | Data colour 6 is drawn as a shape and must be visible on the page. | 3.62 | 3.31 | 3.89 |
| `--data-6-text` | `--data-6` | 4.5 | text | The words on data colour 6 must be readable on it. | 5.80 | 5.00 | 5.13 |
| `--data-7` | `--color-surface` | 3 | non-text | Data colour 7 is drawn as a shape and must be visible on the page. | 6.56 | 6.39 | 7.20 |
| `--data-7-text` | `--data-7` | 4.5 | text | The words on data colour 7 must be readable on it. | 6.56 | 8.10 | 9.49 |
| `--data-8` | `--color-surface` | 3 | non-text | Data colour 8 is drawn as a shape and must be visible on the page. | 6.57 | 6.34 | 7.20 |
| `--data-8-text` | `--data-8` | 4.5 | text | The words on data colour 8 must be readable on it. | 6.57 | 8.04 | 9.49 |
| `--button-secondary-text` | `--button-secondary-surface` | 4.5 | text | The label of a secondary button must be readable on the button. | 17.22 | 21.00 | 13.46 |
| `--button-quiet-text` | `--button-quiet-surface` | 4.5 | text | The label of a quiet button must be readable on the button. | 6.28 | 16.57 | 6.79 |
| `--button-bare-text` | `--button-bare-surface` | 4.5 | text | The label of a button drawn as words alone must be readable on the button. | 6.28 | 16.57 | 6.79 |
| `--button-danger-text` | `--button-danger-surface` | 4.5 | text | The label of a danger button must be readable on the button. | 6.54 | 8.41 | 7.73 |
| `--button-secondary-border-color` | `--color-surface` | 3 | non-text | The edge of a secondary button must be visible on the page, or its fill where the edge is fully clear. | 6.24 | 16.57 | 7.69 |
| `--button-danger-border-color` | `--color-surface` | 3 | non-text | The edge of a danger button must be visible on the page, or its fill where the edge is fully clear. | 6.54 | 16.57 | 7.73 |
| `--color-secondary` | `--color-surface` | 4.5 | text | Secondary text must be readable on the page. | 9.45 | 10.72 | 10.73 |
| `--color-accent` | `--color-surface` | 4.5 | text | Words in the second accent must be readable on the page. | 5.13 | 6.66 | 7.76 |
| `--color-action-hover` | `--color-surface` | 4.5 | text | A link or action under a pointer must stay readable on the page. | 8.94 | 7.29 | 8.84 |
| `--color-secondary` | `--field-surface` | 4.5 | text | Secondary text must be readable on a field. | 9.45 | 13.58 | 10.73 |
| `--color-accent` | `--field-surface` | 4.5 | text | Words in the second accent must be readable on a field. | 5.13 | 8.44 | 7.76 |
| `--color-action-hover` | `--field-surface` | 4.5 | text | A link or action under a pointer must stay readable on a field. | 8.94 | 9.24 | 8.84 |
| `--color-text` | `--color-raised` | 4.5 | text | Body text must be readable on a raised surface, such as a card. | 17.22 | 16.57 | 13.46 |
| `--color-muted` | `--color-raised` | 4.5 | text | Quieter text must be readable on a raised surface, such as a card. | 6.24 | 13.45 | 7.69 |
| `--color-secondary` | `--color-raised` | 4.5 | text | Secondary text must be readable on a raised surface, such as a card. | 9.45 | 10.72 | 10.73 |
| `--color-action` | `--color-raised` | 4.5 | text | A link or action must be readable on a raised surface, such as a card. | 6.28 | 4.83 | 6.79 |
| `--color-accent` | `--color-raised` | 4.5 | text | Words in the second accent must be readable on a raised surface, such as a card. | 5.13 | 6.66 | 7.76 |
| `--color-danger` | `--color-raised` | 4.5 | text | An error message must be readable on a raised surface, such as a card. | 6.54 | 6.63 | 7.73 |
| `--color-success` | `--color-raised` | 4.5 | text | A success message must be readable on a raised surface, such as a card. | 6.59 | 6.38 | 6.20 |
| `--color-warning` | `--color-raised` | 4.5 | text | A warning must be readable on a raised surface, such as a card. | 6.01 | 5.91 | 7.82 |
| `--color-disabled` | `--color-raised` | 3 | non-text | A disabled control must still be seen on a raised surface, such as a card. | 3.33 | 3.69 | 3.65 |
| `--color-action-hover` | `--color-raised` | 4.5 | text | A link or action under a pointer must stay readable on a raised surface, such as a card. | 8.94 | 7.29 | 8.84 |
| `--color-text` | `--color-overlay` | 4.5 | text | Body text must be readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 17.22 | 16.57 | 13.46 |
| `--color-muted` | `--color-overlay` | 4.5 | text | Quieter text must be readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 6.24 | 13.45 | 7.69 |
| `--color-secondary` | `--color-overlay` | 4.5 | text | Secondary text must be readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 9.45 | 10.72 | 10.73 |
| `--color-action` | `--color-overlay` | 4.5 | text | A link or action must be readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 6.28 | 4.83 | 6.79 |
| `--color-accent` | `--color-overlay` | 4.5 | text | Words in the second accent must be readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 5.13 | 6.66 | 7.76 |
| `--color-danger` | `--color-overlay` | 4.5 | text | An error message must be readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 6.54 | 6.63 | 7.73 |
| `--color-success` | `--color-overlay` | 4.5 | text | A success message must be readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 6.59 | 6.38 | 6.20 |
| `--color-warning` | `--color-overlay` | 4.5 | text | A warning must be readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 6.01 | 5.91 | 7.82 |
| `--color-disabled` | `--color-overlay` | 3 | non-text | A disabled control must still be seen on an overlay, such as a menu, a popover, a dialog or a drawer. | 3.33 | 3.69 | 3.65 |
| `--color-action-hover` | `--color-overlay` | 4.5 | text | A link or action under a pointer must stay readable on an overlay, such as a menu, a popover, a dialog or a drawer. | 8.94 | 7.29 | 8.84 |
| `--color-line-strong` | `--color-surface` | 3 | non-text | A strong edge marks a control or a boundary that matters, so it must be seen on the page (WCAG 1.4.11). | 17.22 | 16.57 | 13.46 |
| `--color-line-strong` | `--field-surface` | 3 | non-text | A strong edge marks a control or a boundary that matters, so it must be seen on a field (WCAG 1.4.11). | 17.22 | 21.00 | 13.46 |
| `--button-hover-text` | `--button-hover-surface` | 4.5 | text | The label of a primary button must be readable on the button under a pointer. | 8.94 | 6.12 | 6.79 |
| `--button-press-text` | `--button-press-surface` | 4.5 | text | The label of a primary button must be readable on the button while pressed. | 8.94 | 6.12 | 6.79 |
| `--button-secondary-hover-text` | `--button-secondary-hover-surface` | 4.5 | text | The label of a secondary button must be readable on the button under a pointer. | 15.28 | 16.57 | 13.46 |
| `--button-secondary-press-text` | `--button-secondary-press-surface` | 4.5 | text | The label of a secondary button must be readable on the button while pressed. | 15.28 | 16.57 | 13.46 |
| `--button-quiet-hover-text` | `--button-quiet-hover-surface` | 4.5 | text | The label of a quiet button must be readable on the button under a pointer. | 7.93 | 21.00 | 6.88 |
| `--button-quiet-press-text` | `--button-quiet-press-surface` | 4.5 | text | The label of a quiet button must be readable on the button while pressed. | 7.93 | 21.00 | 6.88 |
| `--button-danger-hover-text` | `--button-danger-hover-surface` | 4.5 | text | The label of a danger button must be readable on the button under a pointer. | 9.12 | 21.00 | 13.46 |
| `--button-danger-press-text` | `--button-danger-press-surface` | 4.5 | text | The label of a danger button must be readable on the button while pressed. | 9.12 | 21.00 | 13.46 |
| `--button-bare-hover-text` | `--button-bare-hover-surface` | 4.5 | text | The label of a button drawn as words alone must be readable on the button under a pointer. | 6.28 | 16.57 | 6.79 |
| `--button-bare-hover-text` | `--menubar-hover-surface` | 4.5 | text | The label of a menu bar's button must be readable under a pointer. | 6.28 | 16.57 | 6.79 |
| `--button-bare-press-text` | `--menubar-hover-surface` | 4.5 | text | The label of a menu bar's button must be readable while pressed. | 6.28 | 16.57 | 6.79 |
| `--button-bare-text` | `--menubar-open-surface` | 4.5 | text | The label of a menu bar's button must be readable while its menu is open. | 6.28 | 16.57 | 6.79 |
| `--button-bare-press-text` | `--button-bare-press-surface` | 4.5 | text | The label of a button drawn as words alone must be readable on the button while pressed. | 6.28 | 16.57 | 6.79 |
| `--button-hover-border-color` | `--color-surface` | 3 | non-text | The edge of a primary button must be visible on the page under a pointer, or its fill where the edge is fully clear. | 8.94 | 16.57 | 6.79 |
| `--button-press-border-color` | `--color-surface` | 3 | non-text | The edge of a primary button must be visible on the page while pressed, or its fill where the edge is fully clear. | 8.94 | 16.57 | 6.79 |
| `--button-secondary-hover-border-color` | `--color-surface` | 3 | non-text | The edge of a secondary button must be visible on the page under a pointer, or its fill where the edge is fully clear. | 6.28 | 16.57 | 6.79 |
| `--button-secondary-press-border-color` | `--color-surface` | 3 | non-text | The edge of a secondary button must be visible on the page while pressed, or its fill where the edge is fully clear. | 6.28 | 16.57 | 6.79 |
| `--button-danger-hover-border-color` | `--color-surface` | 3 | non-text | The edge of a danger button must be visible on the page under a pointer, or its fill where the edge is fully clear. | 9.12 | 16.57 | 13.46 |
| `--button-danger-press-border-color` | `--color-surface` | 3 | non-text | The edge of a danger button must be visible on the page while pressed, or its fill where the edge is fully clear. | 9.12 | 16.57 | 13.46 |
| `--selection-text` | `--selection-surface` | 4.5 | text | Words a person selects must stay readable on the selection's fill. | 14.33 | 16.57 | 6.79 |
| `--inverse-text` | `--inverse-panel` | 4.5 | text | The words of an inverse panel must be readable on it. | 17.22 | 16.57 | 13.46 |
| `--inverse-accent` | `--inverse-panel` | 4.5 | text | Accent words, titles and rules inside an inverse panel must be readable on it. | 11.64 | 16.57 | 13.46 |
| `--inverse-button-text` | `--inverse-button-surface` | 4.5 | text | The words of a primary button on an inverse panel must be readable on its fill. | 17.22 | 16.57 | 13.46 |
| `--nav-current-text` | `--nav-current-surface` | 4.5 | text | The words of the current item of a navigation must be readable on its fill. | not measurable | not measurable | not measurable |
| `--inverse-text` | `--inverse-nav-current-surface` | 4.5 | text | The words of the current item of a navigation on an inverse panel must be readable on its fill. | not measurable | not measurable | not measurable |
| `--side-link-text` | `--color-surface` | 4.5 | text | The links of a side navigation must be readable on the page. | not measurable | not measurable | not measurable |
| `--side-link-text` | `--color-raised` | 4.5 | text | The links of a side navigation must be readable on a raised side bar. | not measurable | not measurable | not measurable |
| `--side-link-text` | `--color-overlay` | 4.5 | text | The links of a side navigation must be readable on a drawer. | not measurable | not measurable | not measurable |
| `--side-link-text` | `--wash-muted` | 4.5 | text | The links of a side navigation must be readable on a side bar with the muted wash. | not measurable | not measurable | not measurable |
| `--inverse-side-link-text` | `--inverse-panel` | 4.5 | text | The links of a side navigation must be readable on the inverse panel. | not measurable | not measurable | not measurable |
| `--inverse-side-link-text` | `--inverse-raised` | 4.5 | text | The links of a side navigation must be readable on a card inside an inverse panel. | not measurable | not measurable | not measurable |
| `--inverse-muted` | `--inverse-panel` | 4.5 | text | Muted words on an inverse panel must be readable on it. | not measurable | not measurable | not measurable |
| `--inverse-muted` | `--inverse-raised` | 4.5 | text | Muted words on a card inside an inverse panel must be readable on the card. | not measurable | not measurable | not measurable |
| `--inverse-text` | `--inverse-raised` | 4.5 | text | Words on a card inside an inverse panel must be readable on the card. | 13.85 | 16.57 | 13.46 |
| `--wash-muted-text` | `--wash-muted` | 4.5 | text | The words on the muted wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-danger-text` | `--wash-danger` | 4.5 | text | The words on the danger wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-clear-text` | `--wash-clear` | 4.5 | text | The words on the clear wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-action-text` | `--wash-action` | 4.5 | text | A section filled with the action colour holds words. | 6.28 | 4.83 | 6.79 |
| `--wash-solid-text` | `--wash-solid` | 4.5 | text | A tile, a label or a section filled with the solid wash holds a symbol or words. | 6.28 | 4.71 | 6.79 |
| `--wash-scrim-text` | `--wash-scrim` | 4.5 | text | Words over a picture must be readable whatever the picture is. | not measurable | not measurable | not measurable |
| `--wash-scrim-text` | `--wash-scrim-soft` | 4.5 | text | Words over a picture must be readable whatever the picture is. | not measurable | not measurable | not measurable |
| `--wash-scrim-text` | `--wash-scrim-strong` | 4.5 | text | Words over a picture must be readable whatever the picture is. | not measurable | not measurable | not measurable |
| `--wash-scrim-text` | `--wash-scrim-color` | 4.5 | text | A field, a menu or a button inside a scrim draws these words on the scrim's colour. | 21.00 | 21.00 | 21.00 |
| `--wash-scrim-light-text` | `--wash-scrim-light` | 4.5 | text | Words on the light scrim must be readable whatever is behind it. | not measurable | not measurable | not measurable |
| `--wash-scrim-light-text` | `--wash-scrim-light-color` | 4.5 | text | Words on the light scrim must be readable whatever is behind it. | 21.00 | 21.00 | 21.00 |
| `--edge-strong` | `--color-surface` | 3 | non-text | The strong edge is drawn as a shape (a switch's off track), so it must be visible on the page. | 17.22 | 16.57 | 13.46 |
| `--tab-selected-text` | `--tab-selected-surface` | 4.5 | text | The chosen tab's words must be readable on what is behind them: the page, the highlight of a pill or a track, or its own fill. | not measurable | not measurable | not measurable |
| `--tab-selected-text` | `--tab-selected-surface` | 4.5 | text | The chosen tab's words must be readable on what is behind them: the page, the highlight of a pill or a track, or its own fill. | not measurable | not measurable | not measurable |
| `--tab-underline-text` | `--tab-underline-surface` | 4.5 | text | The chosen tab's words must be readable on the fill an underlined row gives it. | not measurable | not measurable | not measurable |
| `--tab-underline-text` | `--tab-underline-surface` | 4.5 | text | The chosen tab's words in an underlined row must be readable on what is behind them: the page, or the fill of the chosen tab. | not measurable | not measurable | not measurable |
| `--pages-current-edge` | `--color-surface` | 3 | non-text | The edge round the page being shown is drawn as a shape, so it must be visible on the page. | 17.22 | 16.57 | 13.46 |
| `--pages-current-text` | `--pages-current-surface` | 4.5 | text | The words of the page being shown must be readable on the fill behind them. | not measurable | not measurable | not measurable |
| `--color-text` | `--footer-surface` | 4.5 | text | The words of a footer drawn as a bar must be readable on its surface. | 15.28 | 21.00 | 10.47 |
| `--color-action` | `--footer-surface` | 4.5 | text | A link or an answer in the action colour inside a footer bar must be readable on its surface. | 5.57 | 6.12 | 5.28 |
| `--color-text` | `--disclosure-surface` | 4.5 | text | The words of a section of a stack of disclosures must be readable on its surface. | not measurable | not measurable | not measurable |
| `--color-text` | `--disclosure-filled-surface` | 4.5 | text | Words in an open disclosure must be readable on its fill. | 15.28 | 21.00 | 10.47 |
| `--color-action` | `--disclosure-filled-surface` | 4.5 | text | A link or an answer in the action colour inside an open disclosure must be readable on its fill. | 5.57 | 6.12 | 5.28 |
| `--color-text` | `--disclosure-nested-surface` | 4.5 | text | Words in an open disclosure must be readable on its fill. | 15.28 | 21.00 | 10.47 |
| `--color-action` | `--disclosure-nested-surface` | 4.5 | text | A link or an answer in the action colour inside an open disclosure must be readable on its fill. | 5.57 | 6.12 | 5.28 |
| `--disclosure-nested-tone` | `--color-surface` | 4.5 | text | The words of an open nested disclosure must be readable on the page. | 6.28 | 4.83 | 6.79 |
| `--disclosure-nested-tone` | `--disclosure-surface` | 4.5 | text | The words of an open nested disclosure must be readable on its section. | not measurable | not measurable | not measurable |
| `--button-success-text` | `--button-success-surface` | 4.5 | text | The label of a success button must be readable on the button. | 6.59 | 6.38 | 6.20 |
| `--button-success-border-color` | `--color-surface` | 3 | non-text | The edge of a success button must be visible on the page, or its fill where the edge is fully clear. | 6.59 | 6.38 | 6.20 |
| `--button-success-hover-text` | `--button-success-hover-surface` | 4.5 | text | The label of a success button under a pointer must be readable on the button. | 6.59 | 6.38 | 6.20 |
| `--button-success-press-text` | `--button-success-press-surface` | 4.5 | text | The label of a success button while pressed must be readable on the button. | 6.59 | 6.38 | 6.20 |
| `--button-success-hover-border-color` | `--color-surface` | 3 | non-text | The edge of a success button under a pointer must be visible on the page, or its fill where the edge is fully clear. | 6.59 | 6.38 | 6.20 |
| `--button-success-press-border-color` | `--color-surface` | 3 | non-text | The edge of a success button while pressed must be visible on the page, or its fill where the edge is fully clear. | 6.59 | 6.38 | 6.20 |
| `--button-warning-text` | `--button-warning-surface` | 4.5 | text | The label of a warning button must be readable on the button. | 6.01 | 5.91 | 7.82 |
| `--button-warning-border-color` | `--color-surface` | 3 | non-text | The edge of a warning button must be visible on the page, or its fill where the edge is fully clear. | 6.01 | 5.91 | 7.82 |
| `--button-warning-hover-text` | `--button-warning-hover-surface` | 4.5 | text | The label of a warning button under a pointer must be readable on the button. | 6.01 | 5.91 | 7.82 |
| `--button-warning-press-text` | `--button-warning-press-surface` | 4.5 | text | The label of a warning button while pressed must be readable on the button. | 6.01 | 5.91 | 7.82 |
| `--button-warning-hover-border-color` | `--color-surface` | 3 | non-text | The edge of a warning button under a pointer must be visible on the page, or its fill where the edge is fully clear. | 6.01 | 5.91 | 7.82 |
| `--button-warning-press-border-color` | `--color-surface` | 3 | non-text | The edge of a warning button while pressed must be visible on the page, or its fill where the edge is fully clear. | 6.01 | 5.91 | 7.82 |
| `--slider-thumb-ring` | `--color-surface` | 3 | non-text | The ring round a slider's thumb shows where the value is, so it must be visible on the page. | 6.28 | 4.83 | 6.79 |
| `--chosen-text` | `--chosen-surface` | 4.5 | text | Words and icons on a chosen control must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-text` | `--toggle-surface` | 4.5 | text | The words and symbol of a toggle button that is not pressed must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-muted` | `--toggle-surface` | 4.5 | text | Quiet words placed in a toggle button must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-disabled` | `--toggle-surface` | 3 | non-text | A disabled toggle button must still be seen on its fill. | not measurable | not measurable | not measurable |
| `--chosen-line` | `--color-surface` | 3 | non-text | The edge of a chosen control, when a brand gives it a colour of its own, must be visible on the page. | not measurable | not measurable | not measurable |
| `--color-text` | `--table-head-surface` | 4.5 | text | Words in a table's column headers must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-muted` | `--table-head-surface` | 4.5 | text | Quieter words in a table's column headers must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-action` | `--table-head-surface` | 4.5 | text | A link or an action in a table's column headers must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-text` | `--card-hover-surface` | 4.5 | text | Words in a card under a pointer must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-muted` | `--card-hover-surface` | 4.5 | text | Quieter words in a card under a pointer must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-action` | `--card-hover-surface` | 4.5 | text | A link or an action in a card under a pointer must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-secondary` | `--card-hover-surface` | 4.5 | text | Secondary words in a card under a pointer must be readable on its fill. | not measurable | not measurable | not measurable |
| `--color-accent` | `--card-hover-surface` | 4.5 | text | Words in the second accent in a card under a pointer must be readable on its fill. | not measurable | not measurable | not measurable |
| `--wash-success-text` | `--wash-success` | 4.5 | text | The words on the success wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-warning-text` | `--wash-warning` | 4.5 | text | The words on the warning wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-info-text` | `--wash-info` | 4.5 | text | The words on the info wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-success-solid-text` | `--wash-success-solid` | 4.5 | text | The words on the success-solid wash must be readable on it. | 6.59 | 6.38 | 6.20 |
| `--wash-warning-solid-text` | `--wash-warning-solid` | 4.5 | text | The words on the warning-solid wash must be readable on it. | 6.01 | 5.91 | 7.82 |
| `--wash-danger-solid-text` | `--wash-danger-solid` | 4.5 | text | The words on the danger-solid wash must be readable on it. | 6.54 | 6.63 | 7.73 |
| `--wash-info-solid-text` | `--wash-info-solid` | 4.5 | text | The words on the info-solid wash must be readable on it. | 6.24 | 13.45 | 7.69 |
| `--wash-secondary-solid-text` | `--wash-secondary-solid` | 4.5 | text | The words on the secondary-solid wash must be readable on it. | 9.45 | 10.72 | 10.73 |
| `--wash-faint-text` | `--wash-faint` | 4.5 | text | The words on the faint wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-pale-text` | `--wash-pale` | 4.5 | text | The words on the pale wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-data-1-text` | `--wash-data-1` | 4.5 | text | The words on the data-1 wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-data-2-text` | `--wash-data-2` | 4.5 | text | The words on the data-2 wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-data-3-text` | `--wash-data-3` | 4.5 | text | The words on the data-3 wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-data-4-text` | `--wash-data-4` | 4.5 | text | The words on the data-4 wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-data-5-text` | `--wash-data-5` | 4.5 | text | The words on the data-5 wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-data-6-text` | `--wash-data-6` | 4.5 | text | The words on the data-6 wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-data-7-text` | `--wash-data-7` | 4.5 | text | The words on the data-7 wash must be readable on it. | not measurable | not measurable | not measurable |
| `--wash-data-8-text` | `--wash-data-8` | 4.5 | text | The words on the data-8 wash must be readable on it. | not measurable | not measurable | not measurable |
| `--qr-ink` | `--qr-paper` | 7 | non-text | A camera has to tell the dark of a QR code from its light. | 21.00 | 21.00 | 21.00 |
| `--color-text` | `--watermark-ink` | 4.5 | text | Words over a watermark must still be readable. | not measurable | not measurable | not measurable |
| `--color-muted` | `--watermark-ink` | 4.5 | text | Quieter words over a watermark must still be readable. | not measurable | not measurable | not measurable |

## Brand a, its dark side

What `brands/a.dark.css` writes: only what differs when the reader wants dark ([brands](../brands.md#a-dark-side)). Everything else is as brand `a` sets it.

| Setting | Light | Dark |
|---|---|---|
| `--color-scheme` | `light` | `dark` |
| `--palette-night` | - | `#0F0F11` |
| `--palette-well` | - | `#08080A` |
| `--palette-dusk` | - | `#1B1C1E` |
| `--palette-moon` | - | `#ECEDEF` |
| `--palette-haze` | - | `#A5A8AC` |
| `--palette-shade` | - | `#37393D` |
| `--palette-edge` | - | `#787A80` |
| `--palette-chalk` | - | `#E1E3E6` |
| `--palette-coral` | - | `#F6908A` |
| `--palette-wine` | - | `#8C2A26` |
| `--palette-pine` | - | `#14532D` |
| `--palette-umber` | - | `#6B3A06` |
| `--palette-slate` | `#55607F` | `#3A3D41` |
| `--palette-cream` | - | `#F8DE96` |
| `--color-surface` | `#FFFFFF` | `#0F0F11` |
| `--color-text` | `#111A33` | `#ECEDEF` |
| `--color-muted` | `#55607F` | `#A5A8AC` |
| `--color-line` | `#C5CEE6` | `#37393D` |
| `--color-action` | `#2447F9` | `#E1E3E6` |
| `--color-action-hover` | `#1A35C4` | `#F9FAFB` |
| `--color-secondary` | `#3A4566` | `#CCCED1` |
| `--color-raised` | `#FFFFFF` | `#1B1C1E` |
| `--color-overlay` | `#FFFFFF` | `#25272A` |
| `--color-accent` | `#0E7C66` | `#EBCE87` |
| `--color-danger` | `#B3261E` | `#F6908A` |
| `--wash-danger-solid` | `#B3261E` | `#8C2A26` |
| `--wash-danger-solid-text` | `#FFFFFF` | `#ECEDEF` |
| `--wash-success-solid` | `#176B33` | `#14532D` |
| `--wash-success-solid-text` | `#FFFFFF` | `#ECEDEF` |
| `--wash-warning-solid` | `#92540C` | `#6B3A06` |
| `--wash-warning-solid-text` | `#FFFFFF` | `#ECEDEF` |
| `--wash-info-solid` | `#55607F` | `#3A3D41` |
| `--wash-info-solid-text` | `#FFFFFF` | `#ECEDEF` |
| `--wash-secondary-solid` | `#3A4566` | `#3A3D41` |
| `--wash-secondary-solid-text` | `#FFFFFF` | `#ECEDEF` |
| `--color-warning` | `#92540C` | `#F4B267` |
| `--color-success` | `#176B33` | `#7AD196` |
| `--color-disabled` | `#888D96` | `#76777B` |
| `--card-top-color` | `#2447F9` | `#E1E3E6` |
| `--button-surface` | `#2447F9` | `#E1E3E6` |
| `--button-text` | `#FFFFFF` | `#0F0F11` |
| `--button-border-color` | `#2447F9` | `#E1E3E6` |
| `--button-hover-text` | `#FFFFFF` | `#0F0F11` |
| `--button-secondary-border-color` | `#55607F` | `#787A80` |
| `--button-secondary-hover-border-color` | `#2447F9` | `#E1E3E6` |
| `--button-danger-text` | `#FFFFFF` | `#0F0F11` |
| `--button-danger-hover-surface` | `#8C1D17` | `#FBB7B1` |
| `--button-danger-hover-text` | `#FFFFFF` | `#0F0F11` |
| `--button-danger-hover-border-color` | `#8C1D17` | `#FBB7B1` |
| `--field-surface` | `#FFFFFF` | `#08080A` |
| `--field-line` | `#7683A6` | `#787A80` |
| `--pick-surface` | `#FFFFFF` | `#08080A` |
| `--pick-line` | `#2447F9` | `#E1E3E6` |
| `--badge-surface` | `#EEF1FD` | `#2B2D30` |
| `--badge-text` | `#111A33` | `#ECEDEF` |
| `--badge-border-color` | `#C5CEE6` | `#37393D` |
| `--highlight-surface` | `#EEF1FD` | `#2E3034` |
| `--avatar-surface` | `#2447F9` | `#E1E3E6` |
| `--avatar-text` | `#FFFFFF` | `#0F0F11` |
| `--mark-surface` | `#FFE9A8` | `#F8DE96` |
| `--mark-text` | `#111A33` | `#0F0F11` |
| `--dialog-backdrop` | `#111A33` | `#020202` |
| `--tip-surface` | `#111A33` | `#ECEDEF` |
| `--tip-text` | `#FFFFFF` | `#0F0F11` |
| `--inverse-panel` | `#111A33` | `#18191B` |
| `--inverse-text` | `#FFFFFF` | `#ECEDEF` |
| `--inverse-accent` | `#5EEAD4` | `#EBCE87` |
| `--inverse-raised` | `#1F2B4F` | `#25272A` |
| `--inverse-line` | `#3B4A75` | `#37393D` |
| `--inverse-button-surface` | `#FFFFFF` | `#E1E3E6` |
| `--inverse-button-text` | `#111A33` | `#0F0F11` |
| `--wash-action` | `#2447F9` | `#2B2E34` |
| `--wash-action-text` | `#FFFFFF` | `#ECEDEF` |
| `--wash-solid` | `#2447F9` | `#2B2E34` |
| `--wash-solid-text` | `#FFFFFF` | `#ECEDEF` |
| `--data-1` | `#275DA7` | `#8CB1E4` |
| `--data-1-text` | `#FFFFFF` | `#000000` |
| `--data-2` | `#196B3B` | `#2FC76E` |
| `--data-2-text` | `#FFFFFF` | `#000000` |
| `--data-3` | `#B47B2A` | `#C9944A` |
| `--data-3-text` | `#000000` | `#000000` |
| `--data-4` | `#AB285F` | `#E797B8` |
| `--data-4-text` | `#FFFFFF` | `#000000` |
| `--data-5` | `#7F30CD` | `#C49FE9` |
| `--data-5-text` | `#FFFFFF` | `#000000` |
| `--data-6` | `#239595` | `#2BA8A8` |
| `--data-6-text` | `#000000` | `#000000` |
| `--data-7` | `#655F18` | `#BDB12C` |
| `--data-7-text` | `#FFFFFF` | `#000000` |
| `--data-8` | `#B02929` | `#E79A9A` |
| `--data-8-text` | `#FFFFFF` | `#000000` |
| `--page-backdrop-1` | `color-mix(in srgb, #2447F9 3%, transparent)` | `transparent` |
| `--page-backdrop-2` | `color-mix(in srgb, #0E7C66 3%, transparent)` | `transparent` |
| `--ring-thin` | `0 0 0 2px #2447F9` | `0 0 0 2px #E1E3E6` |
| `--ring-thick` | `0 0 0 4px #2447F9` | `0 0 0 4px #E1E3E6` |
| `--glow-soft` | `0 0 16px 2px rgb(36 71 249 / 0.3)` | `0 0 16px 2px rgb(225 227 230 / 0.1)` |
| `--glow-strong` | `0 0 32px 8px rgb(36 71 249 / 0.45)` | `0 0 32px 8px rgb(225 227 230 / 0.18)` |
| `--shadow-low` | `0 1px 2px rgb(17 26 51 / 0.05)` | `0 1px 2px rgb(0 0 0 / 0.5)` |
| `--shadow-raised` | `0 2px 8px -2px rgb(17 26 51 / 0.14)` | `0 2px 8px -2px rgb(0 0 0 / 0.6)` |
| `--shadow-floating` | `0 1px 2px rgb(17 26 51 / 0.06), 0 8px 24px -6px rgb(17 26 51 / 0.18)` | `0 1px 2px rgb(0 0 0 / 0.5), 0 8px 24px -6px rgb(0 0 0 / 0.65)` |
| `--shadow-top` | `0 2px 4px rgb(17 26 51 / 0.08), 0 24px 48px -12px rgb(17 26 51 / 0.28)` | `0 2px 4px rgb(0 0 0 / 0.5), 0 24px 48px -12px rgb(0 0 0 / 0.75)` |

## Brand a, its more contrast side

What `brands/a.more-contrast.css` writes: only what differs when the reader asks for more contrast ([brands](../brands.md#a-more-contrast-side)). Everything else is as brand `a` sets it.

| Setting | Without | More contrast |
|---|---|---|
| `--palette-blue` | `#2447F9` | `#12279E` |
| `--palette-slate` | `#55607F` | `#333C5C` |
| `--palette-mist` | `#C5CEE6` | `#626C8C` |
| `--palette-steel` | `#7683A6` | `#4E5A80` |
| `--palette-red` | `#B3261E` | `#8A100A` |
| `--color-action-hover` | `#1A35C4` | `#0B1866` |
| `--color-success` | `#176B33` | `#0E4A20` |
| `--color-warning` | `#92540C` | `#643806` |
| `--color-disabled` | `#888D96` | `#565B63` |
| `--color-accent` | `#0E7C66` | `#07503F` |
| `--data-1` | `#275DA7` | `#1F4D8C` |
| `--data-2` | `#196B3B` | `#125A30` |
| `--data-3` | `#B47B2A` | `#7A4E0E` |
| `--data-3-text` | `#000000` | `#FFFFFF` |
| `--data-4` | `#AB285F` | `#8F1C4D` |
| `--data-5` | `#7F30CD` | `#6B22B0` |
| `--data-6` | `#239595` | `#0F5E5E` |
| `--data-6-text` | `#000000` | `#FFFFFF` |
| `--data-7` | `#655F18` | `#55500F` |
| `--data-8` | `#B02929` | `#931F1F` |
| `--field-border-width` | `2px` | `3px` |
| `--rule-width` | `1px` | `2px` |
| `--wash-scrim-soft` | `color-mix(in srgb, #000000 55%, transparent)` | `color-mix(in srgb, #000000 65%, transparent)` |

## Brand a, its dark more contrast side

What `brands/a.dark.more-contrast.css` writes: only what differs when the reader wants dark and asks for more contrast ([brands](../brands.md#a-more-contrast-side)). Everything else is as brand `a` sets it on its dark side.

| Setting | Dark | Dark, more contrast |
|---|---|---|
| `--palette-night` | - | `#050607` |
| `--palette-well` | - | `#030304` |
| `--palette-dusk` | - | `#101214` |
| `--palette-moon` | - | `#FFFFFF` |
| `--palette-haze` | - | `#D5D7DC` |
| `--palette-shade` | - | `#93959A` |
| `--palette-edge` | - | `#AEB1B7` |
| `--palette-chalk` | - | `#F4F5F6` |
| `--palette-coral` | - | `#FEBFBA` |
| `--color-action-hover` | `#F9FAFB` | `#FFFFFF` |
| `--color-overlay` | `#25272A` | `#17181B` |
| `--color-disabled` | `#76777B` | `#ACAEB2` |
| `--color-success` | `#7AD196` | `#94EBAF` |
| `--color-warning` | `#F4B267` | `#FFCD98` |
| `--inverse-panel` | `#18191B` | `#0C0D0F` |
| `--inverse-raised` | `#25272A` | `#17181B` |
| `--wash-action` | `#2B2E34` | `#1E2228` |
| `--field-border-width` | `2px` | `3px` |
| `--rule-width` | `1px` | `2px` |
| `--wash-scrim-soft` | `color-mix(in srgb, #000000 55%, transparent)` | `color-mix(in srgb, #000000 65%, transparent)` |
