# 0130. Dark is a condition of a brand, and a reader's own settings stay theirs

**Status:** Accepted, 2026-12-26, #391. Steps 1 to 4 of the order below are built (the dark side, the door and live following, the tap size for a finger, the more contrast sides). Step 5 is built for the dark side (#398); the phone outputs do not carry the more contrast sides. "No pair lower" is read over the pairs of settings the floors name; the row tints the product mixes are held to their floors. Builds the conditions box of [0054](0054-a-fourth-layer-content-language-and-region.md). Replaces its list in part: orientation is not a condition, and a step that differs on paper waits for a real page. Adds to [0007](0007-brand-is-a-setting.md) and keeps [0032](0032-print-looks-are-brand-settings.md) and [0059](0059-a-brand-is-a-whole-look-never-one-per-part.md). Replaced in part by [0141](0141-four-rules-that-grew-while-closing-gaps.md)
**Box:** UI config and brand: base UI config, UI config registry

## Context

A condition says when a look applies. Today:

- **Screen and container sizes.** A use may say a step per size.
- **Print.** A brand sets `--print-*` values, and a use may say `print`.
- **Reduced motion.** Motion runs only for a person who has not asked for less. This is fixed in the stylesheet.
- **Forced colours, reduced transparency, reduced data.** Handled in the stylesheet, and fixed.
- **Dark.** Not a condition. A dark look is a brand of its own, such as the sample's `c`, and nothing ties it to what the reader asked their device for.
- **More contrast.** Nothing.

So a company with a light and a dark look has two brands, and writes its own code to pick between them.

## Decision

### Dark is a condition of a brand

A brand may have a **dark side**: a file that holds only what differs when the reader wants dark.

```css
/* definition/brands/a.dark.css */
--color-scheme: dark;
--color-surface: #101522;
--color-text: var(--palette-white);
--color-action: #8EA2FF;
--button-surface: #8EA2FF;
--button-text: #101522;
```

It is still brand `a`. Pages, blocks and `data-brand` say nothing new.

- It applies on a screen whose reader prefers dark. It never applies in print.
- A site may hold one side with `data-color-scheme="light"` or `"dark"`, on the root element or a part's host ([0051](0051-several-parts-on-one-page.md)). With no attribute, the reader's setting decides.
- A brand with no dark side looks the same for everyone, as today. A brand that is always dark, such as `c`, stays as it is.
- A picture that differs by brand may differ on the dark side too.
- The door takes it as `{ "dark": { "a": { "--color-surface": "#101522" } } }`, and it follows live as brand settings do.

### Which reader settings a brand may change

The line: a brand may answer a reader's taste in colour. It may not undo what a reader asked for to be able to read or to feel well.

| Reader setting | May a brand change what happens? | Why |
|---|---|---|
| Dark | **Yes**, with a dark side | A look is the brand's to draw |
| More contrast | **Yes**, with a more contrast side, which can only raise contrast | The brand knows its colours. The floors keep the promise |
| Larger tap targets on a coarse pointer | **Yes, larger only**: `--tap-min-coarse` | A finger needs more room than a mouse. It is never smaller than `--tap-min` |
| Reduced motion | **No** | The reader asked for less. The brand's motion is for everyone else |
| Forced colours | **No** | The reader's colours replace the brand's. That is the whole point of them |
| Reduced transparency, reduced data | **No** | The product drops the effect |
| Text size and zoom | **No** | The reader's size wins. A brand sets the size it starts from |

A brand's sizes written in px grow with zoom, not with the browser's text size setting. That is true today. Whether the check should warn about it is left for a later record.

### More contrast

`brands/a.more-contrast.css` holds what differs for a reader who asks for more contrast (`prefers-contrast: more`). `brands/a.dark.more-contrast.css` does the same on the dark side. A missing file means that reader sees the brand unchanged, so light values are never laid over a dark page. It may set colours and line widths. Every text floor is measured at 7 (WCAG 1.4.6), and every other floor at 4.5.

### The other conditions in the gap map

- **Print for one use** stays what [0032](0032-print-looks-are-brand-settings.md) built: `print` set to `show`, `hide` or `only`. A step that differs on paper, such as `"size": "lede print:body"`, is not added until a real page needs it.
- **Container size** is already there as `@md:` steps. A brand setting does not follow a container.
- **Orientation** is not added. Screen and container sizes say what a layout needs.
- **Hover** stays the product's: what shows under a pointer also shows on focus and touch.

No condition is written in a page as a media query.

## Turned down

- **Dark as a separate brand, paired in `inregister.json`.** Each look doubles the brand list, a second brand must set every setting again, and someone must keep the pair in step. A brand is a whole look a person chooses ([0059](0059-a-brand-is-a-whole-look-never-one-per-part.md)). Dark is the same look under a setting.
- **`--dark-color-surface` and so on, as print has `--print-ink`.** Print needs a few inks. Dark changes most colours, so the list of settings would double.
- **Selectors or media queries in a brand file.** A brand file holds only settings.
- **A dark side the product works out by itself.** It cannot know a company's colours.
- **A brand's own reduced motion look, such as fades only.** It puts back motion the reader turned off. Every brand would have to be trusted to get it right.

## What the check holds

- A side names a brand that exists, and only settings that brand has. A raw value of its own starts with `--palette-`, as in a brand.
- A dark side sets only settings of the kinds colour, gradient, shadow and image ([0129](0129-every-optional-brand-setting-says-its-kind.md)), required colours and shadow steps, and `--color-scheme`, which must be `dark`. A size, a font or a motion time is refused. A look that changes those is another brand.
- A more contrast side sets only colours and line widths.
- Each side is laid over its brand, and every rule for a brand runs on the result: floors, the wash, the backdrop and button fills.
- With a more contrast side, the raised floors above. No pair it touches is lower than before.
- `--tap-min-coarse` is not smaller than `--tap-min`.

These take the next codes in 5xx.

## Definitions already written

Nothing changes. No side is required, and a brand without one draws as before. A site that switches between two brands for light and dark may keep them, or move the dark one's differences into a side. `migrate upgrade` cannot tell which brands are a pair, so it leaves them.

`migrate` leaves a site's dark look out today. It may later draft a dark side from it.

## Order to build

1. The dark side: loading, the check, the stylesheet, `data-color-scheme` on the page and on a part's host.
2. The door and live following, the reference docs, and the WCAG gate run on each dark side.
3. `--tap-min-coarse`.
4. The more contrast sides.
5. Phone outputs (Swift, MAUI, Laravel). Built (#398). A solid Swift colour follows the system. MAUI gets a `Dark.` key beside each value that differs, to bind with `AppThemeBinding`. A Laravel site takes the side from the web stylesheet. What is not a solid colour cannot follow by itself in Swift, and is written beside the light value.

## Consequences

- One brand covers light and dark, with no code in the site.
- The floors are measured once more for each side, so the check takes longer as sides are added.
- A side may be drawn wrong for a reader the maker never tests as. The floors are the guard, and the gate draws each side.
- Reduced motion and forced colours behave the same on every site, whatever the brand.
