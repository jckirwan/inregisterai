# Brand settings

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A brand is one file of settings. Every block draws itself from them and holds no colour, size or timing of its own. This definition has 3 brands: `a` (Calm and corporate), `b` (Loud and bold), `c` (Quiet luxury). Values below are the final values, with every `var(--name)` followed through.

Read [brands](../brands.md) for how to add or change a brand, and what each group is for.

## Settings every brand must set

There are 87. A brand that leaves one out, or sets one the others do not, is refused (IR501, IR502).

### Colour

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--color-surface` | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--color-text` | `#111A33` | `#000000` | `#F3EBDD` |
| `--color-muted` | `#55607F` | `#1C1C1C` | `#B9B4A6` |
| `--color-line` | `#C5CEE6` | `#000000` | `#635F3A` |
| `--color-action` | `#2447F9` | `#C00066` | `#C9A45C` |
| `--color-danger` | `#B3261E` | `#9E0031` | `#F2A08C` |
| `--color-disabled` | `#888D96` | `#70747E` | `#747983` |
| `--color-warning` | `#92540C` | `#7D480A` | `#F1A650` |
| `--color-success` | `#176B33` | `#145C2C` | `#27B958` |
| `--color-secondary` | `#3A4566` | `#2E2E2E` | `#DCD3C3` |
| `--color-raised` | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--color-overlay` | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--color-action-hover` | `#1A35C4` | `#8F004C` | `#DDBD7E` |
| `--color-accent` | `#0E7C66` | `#0047AB` | `#8FBFAE` |
| `--color-line-strong` | `#111A33` | `#000000` | `#F3EBDD` |

### Colour scheme

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--color-scheme` | `light` | `light` | `dark` |

### Type

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--font-heading` | `"Archivo", system-ui, sans-serif` | `"Big Shoulders Display", system-ui, sans-serif` | `"Source Serif 4", Georgia, serif` |
| `--font-body` | `"Figtree", system-ui, sans-serif` | `"Nunito Sans", system-ui, sans-serif` | `"Source Serif 4", Georgia, serif` |
| `--heading-weight` | `900` | `800` | `400` |
| `--heading-style` | `normal` | `normal` | `italic` |
| `--heading-case` | `none` | `uppercase` | `none` |
| `--heading-tracking` | `-0.01em` | `0` | `0.01em` |
| `--heading-size` | `27px` | `30px` | `28px` |

### Shape and spacing

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--radius-control` | `4px` | `0px` | `0px` |
| `--radius-card` | `4px` | `0px` | `0px` |
| `--rule-width` | `1px` | `3px` | `1px` |
| `--radius-avatar` | `9999px` | `0px` | `9999px` |

### Cards

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--card-border-width` | `1px` | `4px` | `1px` |
| `--card-top-width` | `4px` | `4px` | `1px` |
| `--card-top-color` | `#2447F9` | `#000000` | `#635F3A` |
| `--card-shadow` | `0 1px 2px rgb(17 26 51 / 0.05)` | `9px 9px 0 #000000` | `none` |

### Buttons

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--button-surface` | `#2447F9` | `#E8007A` | `#10261E` |
| `--button-text` | `#FFFFFF` | `#000000` | `#C9A45C` |
| `--button-border-width` | `0px` | `3px` | `1px` |
| `--button-border-color` | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-shadow` | `none` | `4px 4px 0 #000000` | `none` |
| `--button-case` | `none` | `uppercase` | `uppercase` |
| `--button-tracking` | `0` | `0.04em` | `0.18em` |
| `--button-weight` | `600` | `800` | `400` |
| `--button-size` | `15px` | `15px` | `12px` |
| `--button-secondary-surface` | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--button-secondary-text` | `#111A33` | `#000000` | `#F3EBDD` |
| `--button-secondary-border-color` | `#55607F` | `#000000` | `#B9B4A6` |
| `--button-quiet-surface` | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-quiet-text` | `#2447F9` | `#000000` | `#C9A45C` |
| `--button-quiet-border-color` | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--button-danger-surface` | `#B3261E` | `#9E0031` | `#F2A08C` |
| `--button-danger-text` | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--button-danger-border-color` | `#B3261E` | `#000000` | `#F2A08C` |

### Fields and ticks

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--field-surface` | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--field-line` | `#7683A6` | `#000000` | `#8C887A` |
| `--field-border-width` | `2px` | `3px` | `0 0 1px 0` |
| `--tier-border-width` | `2px` | `3px` | `1px` |
| `--pick-surface` | `#FFFFFF` | `#FFFFFF` | `#10261E` |
| `--pick-line` | `#2447F9` | `#000000` | `#C9A45C` |

### Badges, marks, avatars and quotes

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--badge-surface` | `#EEF1FD` | `#000000` | `#10261E` |
| `--badge-text` | `#111A33` | `#FFE600` | `#C9A45C` |
| `--badge-border-width` | `1px` | `0px` | `1px` |
| `--badge-border-color` | `#C5CEE6` | `#000000` | `#635F3A` |
| `--badge-style` | `normal` | `normal` | `italic` |
| `--mark-surface` | `#FFE9A8` | `#000000` | `#C9A45C` |
| `--mark-text` | `#111A33` | `#FFE600` | `#10261E` |
| `--avatar-surface` | `#2447F9` | `#000000` | `#635F3A` |
| `--avatar-text` | `#FFFFFF` | `#FFE600` | `#F3EBDD` |
| `--quote-style` | `normal` | `normal` | `italic` |

### Overlays: dialog, tooltip, panels

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--dialog-backdrop` | `#111A33` | `#000000` | `#050D0A` |
| `--dialog-backdrop-cover` | `60%` | `70%` | `75%` |
| `--tip-surface` | `#111A33` | `#000000` | `#F3EBDD` |
| `--tip-text` | `#FFFFFF` | `#FFE600` | `#10261E` |
| `--overlay-shadow` | `0 1px 2px rgb(17 26 51 / 0.06), 0 8px 24px -6px rgb(17 26 51 / 0.18)` | `6px 6px 0 #000000` | `0 16px 40px -12px rgb(0 0 0 / 0.6)` |
| `--highlight-surface` | `#EEF1FD` | `#FFFFFF` | `#1C3A2E` |

### Other

| Setting | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|
| `--data-1` | `#275DA7` | `#224F8F` | `#8CB1E4` |
| `--data-1-text` | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-2` | `#196B3B` | `#165C33` | `#2FC76E` |
| `--data-2-text` | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-3` | `#B47B2A` | `#A57127` | `#A87327` |
| `--data-3-text` | `#000000` | `#000000` | `#000000` |
| `--data-4` | `#AB285F` | `#932352` | `#E797B8` |
| `--data-4-text` | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-5` | `#7F30CD` | `#6D29B1` | `#C49FE9` |
| `--data-5-text` | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-6` | `#239595` | `#208989` | `#218B8B` |
| `--data-6-text` | `#000000` | `#000000` | `#000000` |
| `--data-7` | `#655F18` | `#575114` | `#BDB12C` |
| `--data-7-text` | `#FFFFFF` | `#FFFFFF` | `#000000` |
| `--data-8` | `#B02929` | `#982424` | `#E79A9A` |
| `--data-8-text` | `#FFFFFF` | `#FFFFFF` | `#000000` |

## Optional settings

A brand may leave these out. It is then given the default, so every brand still ends up with the same list.

| Setting | Default | What it does | a: Calm and corporate | b: Loud and bold | c: Quiet luxury |
|---|---|---|---|---|---|
| `--card-border-image` | `none` | A picture drawn in a card's border, as a CSS border-image value such as url(/flames.jpg) 30 stretch. The card's border widths say how thick it is drawn. none keeps the plain border. | `none` | `none` | `none` |
| `--title-fill` | `none` | A gradient drawn inside the letters of the page's own title, such as linear-gradient(to top right, #bc5e3c 45%, #f3eb80). none keeps the plain text colour. | `none` | `none` | `none` |
| `--title-fill-ink` | `currentColor` | The colour of the title's letters over the fill. Set it to transparent when --title-fill is a gradient, so the gradient shows. currentColor keeps the text colour. | `currentColor` | `currentColor` | `currentColor` |
| `--display-size` | `calc(var(--heading-size) * 2.2)` | The size of a heading set at display size, for the one big statement of a page. It may follow the width of the screen, such as clamp(2.75rem, 7.5vw, 6.5rem). The default is a little over twice the heading size. | `clamp(2.6rem, 7.4vw, 6.5rem)` | `calc(30px * 2.2)` | `calc(28px * 2.2)` |
| `--heading-stretch` | `normal` | How wide or narrow the heading typeface is drawn, for a typeface that has a width of its own to set, such as 75%. normal keeps the typeface as it comes. | `75%` | `normal` | `normal` |
| `--text-lede` | `calc(var(--text-body) * 1.35)` | The size of text set as a lede: the opening lines of a page or a section. The default is a third larger than body text. | `clamp(1.1rem, 1.6vw, 1.4rem)` | `calc(15px * 1.35)` | `calc(15px * 1.35)` |
| `--motion-quick` | `150ms` | How long a small thing takes to appear or go: a popover, a menu, a list of choices, a tooltip. A time such as 150ms. 0s turns the motion off. | `140ms` | `160ms` | `240ms` |
| `--motion-steady` | `250ms` | How long a bigger thing takes to open or close: a drawer, a dialog, an accordion, a panel of links. A time such as 250ms. 0s turns the motion off. | `220ms` | `260ms` | `400ms` |
| `--motion-ease` | `cubic-bezier(0.2, 0, 0, 1)` | The pace of every move: how it speeds up and slows down, as a CSS timing function. The default starts quickly and settles gently. A value that goes past 1, such as cubic-bezier(0.34, 1.4, 0.64, 1), overshoots a little. | `cubic-bezier(0.2, 0, 0, 1)` | `cubic-bezier(0.34, 1.4, 0.64, 1)` | `cubic-bezier(0.25, 0.1, 0.25, 1)` |
| `--motion-rise` | `4px` | How far a popover, menu, list or tooltip travels as it appears, and how far a dialog rises. A small length such as 4px. 0px keeps them still while they fade. | `4px` | `8px` | `3px` |
| `--motion-wait` | `150ms` | How long a button waits before it shows a spinner while its action is still running, so an action that ends at once never flashes one. A time such as 150ms. 0s shows it straight away. | `150ms` | `120ms` | `250ms` |
| `--icon-set` | `lucide` | The icon set the brand draws every icon from, by the set's registered name, such as material. lucide, the base set, is used when a brand does not pick one. | `lucide` | `material` | `lucide` |
| `--ratio-cap` | `100vh` | How much of the screen height a box set to cap: screen may take, such as 70vh. The box keeps its shape, so it grows narrower as it is capped. 100vh is the whole screen. | `100vh` | `100vh` | `100vh` |
| `--space-1` | `4px` | Space step 1 of the space scale: the room a block puts between or inside things when a page names step 1. Steps must not shrink as they go up. | `4px` | `4px` | `4px` |
| `--space-2` | `8px` | Space step 2 of the space scale: the room a block puts between or inside things when a page names step 2. Steps must not shrink as they go up. | `8px` | `8px` | `8px` |
| `--space-3` | `14px` | Space step 3 of the space scale: the room a block puts between or inside things when a page names step 3. Steps must not shrink as they go up. | `14px` | `14px` | `14px` |
| `--space-4` | `20px` | Space step 4 of the space scale: the room a block puts between or inside things when a page names step 4. Steps must not shrink as they go up. | `20px` | `20px` | `20px` |
| `--space-5` | `32px` | Space step 5 of the space scale: the room a block puts between or inside things when a page names step 5. Steps must not shrink as they go up. | `32px` | `32px` | `32px` |
| `--space-6` | `48px` | Space step 6 of the space scale: the room a block puts between or inside things when a page names step 6. Steps must not shrink as they go up. | `48px` | `48px` | `48px` |
| `--space-7` | `64px` | Space step 7 of the space scale: the room a block puts between or inside things when a page names step 7. Steps must not shrink as they go up. | `64px` | `64px` | `64px` |
| `--space-8` | `96px` | Space step 8 of the space scale: the room a block puts between or inside things when a page names step 8. Steps must not shrink as they go up. | `96px` | `96px` | `96px` |
| `--text-title` | `calc(var(--heading-size) * 0.85)` | The size of the title step of the size scale: text a little larger than lede, below a heading. The default is the size of a rank 3 heading. | `calc(27px * 0.85)` | `calc(30px * 0.85)` | `calc(28px * 0.85)` |
| `--text-figure` | `var(--display-size)` | The size of the figure step of the size scale: a large number such as a score or a price. The default is the display size. | `clamp(2.6rem, 7.4vw, 6.5rem)` | `calc(30px * 2.2)` | `calc(28px * 2.2)` |
| `--weight-regular` | `400` | The weight of the regular step of the weight scale. A number from 100 to 900. The font must have a face at this weight. | `400` | `400` | `400` |
| `--weight-medium` | `500` | The weight of the medium step of the weight scale. | `500` | `500` | `500` |
| `--weight-bold` | `700` | The weight of the bold step of the weight scale. | `700` | `700` | `700` |
| `--weight-heavy` | `900` | The weight of the heavy step of the weight scale. | `900` | `900` | `900` |
| `--font-display` | `var(--font-heading)` | The typeface of the display step of the face scale, for a big statement or a large number. The default is the heading typeface. | `"Archivo", system-ui, sans-serif` | `"Big Shoulders Display", system-ui, sans-serif` | `"Source Serif 4", Georgia, serif` |
| `--control-height` | `var(--tap-min)` | The least height of a control at the regular density step. The default is the tap size, so a regular control is as easy to press as ever. | `44px` | `44px` | `44px` |
| `--control-height-compact` | `32px` | The least height of a control at the compact density step, for dense forms and tables. It may not be under 24px (WCAG 2.5.8). | `32px` | `32px` | `32px` |
| `--media-thumb` | `96px` | The width of a picture at the thumb step. | `96px` | `96px` | `96px` |
| `--media-card` | `320px` | The width of a picture at the card step. | `320px` | `320px` | `320px` |
| `--sheet-max` | `80dvh` | How tall a sheet that slides in from the top or the bottom may grow. | `80dvh` | `80dvh` | `80dvh` |
| `--motion-slide` | `24px` | How far a block moves as it slides in or out. The slide, fade and rise steps of enter and leave use the other motion settings for time and pace. | `24px` | `24px` | `24px` |
| `--font-synthesis` | `auto` | Whether the browser may draw a bold or an italic the font does not have, as a CSS font-synthesis value: none, or any of weight, style, small-caps and position. auto, the default, writes nothing, so the site's own choice stands. | `auto` | `auto` | `auto` |
| `--term-width` | `12rem` | How wide the names column of a list of terms is on a wide container, such as 12rem. The definitions take the rest. | `12rem` | `12rem` | `12rem` |
| `--menu-width-min` | `12rem` | The least width of a menu of actions, such as 12rem. A menu grows to fit its longest item. | `12rem` | `12rem` | `12rem` |
| `--drawer-width` | `24rem` | How wide a drawer that slides in from the start or the end is, such as 24rem. It is never wider than the screen. | `24rem` | `24rem` | `24rem` |
| `--overlay-width-max` | `24rem` | The widest a popover or a list of choices may grow, such as 24rem. It always keeps a margin from the screen edges. | `24rem` | `24rem` | `24rem` |
| `--list-height-max` | `18rem` | The tallest a list of choices may grow before it scrolls, such as 18rem. | `18rem` | `18rem` | `18rem` |
| `--sidebar-width` | `16rem` | The widest a sidebar of links is when it is open, such as 16rem. | `16rem` | `16rem` | `16rem` |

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

The same in every brand. They live in `brands/shared.css`.

| Setting | Value |
|---|---|
| `--space-0` | `0px` |
| `--tap-min` | `44px` |
| `--text-body` | `15px` |
| `--text-small` | `13px` |
| `--font-code` | `"JetBrains Mono", ui-monospace, monospace` |
| `--icon-size` | `20px` |
| `--icon-line` | `2px` |
| `--avatar-size` | `40px` |
| `--dot-size` | `10px` |
| `--tick-size` | `20px` |
| `--text-area-min` | `96px` |
| `--scroll-max` | `240px` |
| `--row-height` | `2.25rem` |
| `--group-label-height` | `2rem` |
| `--badge-height` | `1.375rem` |
| `--text-badge` | `0.75rem` |
| `--badge-icon-size` | `0.875rem` |
| `--switch-width` | `2.75rem` |
| `--switch-height` | `1.5rem` |
| `--slider-track` | `0.375rem` |
| `--slider-thumb` | `1.25rem` |
| `--meter-height` | `0.5rem` |
| `--radius-none` | `0px` |
| `--media-full` | `100%` |
| `--ratio-square` | `1` |
| `--ratio-wide` | `1.7778` |
| `--ratio-classic` | `1.3333` |
| `--ratio-tall` | `0.75` |
| `--ratio-portrait` | `0.6667` |

## Readability floors

A floor is a pair that must stay readable. The check refuses a brand that goes under one (IR505). Text pairs need 4.5 (WCAG 1.4.3). Pairs marked non-text, such as an edge, a ring or a fill, need 3 (WCAG 1.4.11). The last columns are each brand's measured contrast for the pair.

| Text | On | Least | Kind | Why | Brand a | Brand b | Brand c |
|---|---|---|---|---|---|---|---|
| `--color-text` | `--color-surface` | 4.5 | text | Body text must be readable on its background. | 17.22 | 16.57 | 13.46 |
| `--color-muted` | `--color-surface` | 4.5 | text | Quieter text must still be readable. | 6.24 | 13.45 | 7.69 |
| `--button-text` | `--button-surface` | 4.5 | text | A button's label must be readable on the button. | 6.28 | 4.71 | 6.79 |
| `--badge-text` | `--badge-surface` | 4.5 | text | A badge's label must be readable on the badge. | 15.28 | 16.57 | 6.79 |
| `--color-danger` | `--color-surface` | 4.5 | text | An error message must be readable on its background. | 6.54 | 6.63 | 7.73 |
| `--mark-text` | `--mark-surface` | 4.5 | text | Highlighted words must be readable on the highlight. | 14.33 | 16.57 | 6.79 |
| `--avatar-text` | `--avatar-surface` | 4.5 | text | Initials must be readable on the avatar. | 6.28 | 16.57 | 5.49 |
| `--tip-text` | `--tip-surface` | 4.5 | text | A tooltip's words must be readable on the tooltip. | 17.22 | 16.57 | 13.46 |
| `--color-text` | `--field-surface` | 4.5 | text | What is typed in a field must be readable on the field. | 17.22 | 21.00 | 13.46 |
| `--color-muted` | `--field-surface` | 4.5 | text | Hint words inside a field must be readable on the field. | 6.24 | 17.04 | 7.69 |
| `--color-danger` | `--field-surface` | 4.5 | text | An error shown with a field must be readable on the field. | 6.54 | 8.41 | 7.73 |
| `--field-line` | `--field-surface` | 3 | non-text | A field's edge must be visible against the field itself. | 3.77 | 21.00 | 4.49 |
| `--field-line` | `--color-surface` | 3 | non-text | A field's edge must be visible against the page. | 3.77 | 16.57 | 4.49 |
| `--color-text` | `--color-surface` | 3 | non-text | The focus ring and the edge of a status dot are drawn in the text colour, and must be visible on the page. | 17.22 | 16.57 | 13.46 |
| `--color-text` | `--field-surface` | 3 | non-text | The focus ring drawn around a field must be visible against the field. | 17.22 | 21.00 | 13.46 |
| `--color-action` | `--color-surface` | 3 | non-text | The action colour is used as a fill (ticks, sliders, bars, dots) and must be visible on the page. | 6.28 | 4.83 | 6.79 |
| `--color-action` | `--pick-surface` | 3 | non-text | A ticked checkbox or radio is filled with the action colour and must be visible on its box. | 6.28 | 6.12 | 6.79 |
| `--pick-line` | `--pick-surface` | 3 | non-text | The outline of a checkbox, radio or switch must be visible against its own box. | 6.28 | 21.00 | 6.79 |
| `--pick-line` | `--color-surface` | 3 | non-text | The outline of a checkbox, radio or switch must be visible against the page. | 6.28 | 16.57 | 6.79 |
| `--color-text` | `--highlight-surface` | 4.5 | text | Words in a hovered, focused or active row of a menu, list or navigation must be readable on the row's fill. | 15.28 | 21.00 | 10.47 |
| `--button-border-color` | `--color-surface` | 3 | non-text | A button's edge must be visible on the page, where the edge is what marks the button. | 6.28 | 16.57 | 6.79 |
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
| `--button-danger-text` | `--button-danger-surface` | 4.5 | text | The label of a danger button must be readable on the button. | 6.54 | 8.41 | 7.73 |
| `--button-secondary-border-color` | `--color-surface` | 3 | non-text | The edge of a secondary button must be visible on the page. | 6.24 | 16.57 | 7.69 |
| `--button-danger-border-color` | `--color-surface` | 3 | non-text | The edge of a danger button must be visible on the page. | 6.54 | 16.57 | 7.73 |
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
