# 0024. A look set on one use is a named step from the brand

**Status:** Accepted, 2026-12-13. Extended by [0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md) (IR512 also holds the tap size) and [0030](0030-brands-set-their-own-type-sizes.md) (each brand may set its own type sizes, as it may its space). One line is amended by [0065](0065-a-link-in-a-navigation-may-drop-its-underline.md): a link in a navigation may drop its underline. Extended by [0206](0206-a-named-step-on-every-size-an-atom-reads.md). Changed in part by [0272](0272-a-link-that-stands-alone-may-have-no-underline.md).
**Box:** UI config and brand: base UI config, UI config registry; Components: atoms, block registry

## Context

Today a block's look comes only from brand settings, the same for every use of that block. That was on purpose: it keeps drift out ([0007](0007-brand-is-a-setting.md)). But a real app converted to blocks (#36) could not express ordinary design: a large score number, a coloured status word, a colour per user, padding, a sticky bar, a quiet button next to a primary one, a cropped image, a clamped line of text. That fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)).

So one use of a block needs some looks of its own. The question is how to allow that without letting typed-in values back in, and without losing what the check can read: readability floors, every brand setting every value, and a page that is valid in one brand being valid in all of them.

A step-like setting already exists in a few places, each with its own names: `stack gap` is `small | regular | large`, `spacer size` adds `fill`, `text size` is `body | lede`, `heading` has a `display` switch, `button size` is `regular | small`. These are the seed of the idea, but each block chose its own names.

## Options weighed

### A. More block variants only

Keep looks out of pages. Every new need becomes a fixed variant on a block or a new block: `score-number`, `button-quiet`, `text-coloured`.

- For: the tightest. Nothing new for the check to learn.
- Against: it never ends. Every app brings variants no other app needs, each block names its steps its own way (as today), and per-user colours cannot be done at all. Pixel-perfect is out of reach, so teams hand-write CSS around the blocks, which is the drift this product exists to stop.

### B. A constrained escape hatch of raw values

Give blocks a `style` (or similar) setting that takes raw values, limited to a list of allowed properties, with a check rule that warns or refuses outside the list.

- For: the quickest route to any design.
- Against: the check cannot judge a raw value. It cannot tell whether `#7a7a7a` is readable on the surface behind it, and a typed-in `18px` does not follow a brand swap. Phones get nothing they can map. An AI tool will reach for the hatch first, because it is the shortest path, so it becomes the normal way to build. It reverses 0007.

### C. Named looks registered in the UI config registry

A customer registers a named look, such as `score-number` = large, heavy, tabular numbers, and a page writes `look: score-number`.

- For: one name for a repeated look, easy to find and reuse.
- Against on its own: a look is still made of something. Without scales underneath, each look carries raw values and has the problems of B one step removed. It works well on top of named steps, not instead of them.

### D. Named steps from brand scales (chosen)

A per-use setting takes only the **name of a step** on a brand scale, such as `size: display`, `gap: 4`, `tone: data-3`. The step names are the same in every brand; each brand gives every step its own value.

- For: the check still reads every look. Every step is a brand setting, so floors, "every brand sets every value" and brand swaps hold as they do today. A page that is valid in one brand is valid in all of them. Phones get each scale as a typed list.
- Against: it is real work: a scale mechanism, new settings in every brand, new floors, and moving today's per-block names onto shared scales. Some designs will still need a new step, and adding a step means every brand must set it.

## Decision

- **A look set on one use is a named step, never a value.** A block setting that changes a look takes a step from one of the brand's scales. It never takes a length, a colour, a percentage, `var()`, `calc()` or any CSS.
- **Scales live in the base UI config.** Each scale has a name, an ordered list of steps, and the brand setting each step reads (`gap: 4` reads `--space-4`). The first scales are space, type size, weight, face, tone (with a data palette), radius, button emphasis and density.
- **Step names.** Space steps are numbers (`gap: 4`). Type steps are role names (`size: lede`). Step names are the same in every brand.
- **Each brand may set its own space.** A brand may give every space step its own value. When a brand sets none, the shared defaults apply. The names never change.
- **A customer may add a step.** A customer may add a step to a product scale in the UI config registry. Every brand must then set it, and its floors must hold. The check enforces both at the door.
- **A card names the scale, not a list of its own.** A block setting is written `"gap?": "scale:space"`, the way an icon is written `string:icon`. The check works out the allowed steps from the scale, so a block cannot invent its own names.
- **Old per-block lists go.** `small | regular | large`, `heading display` and `list plain` are rewritten to steps by the formatter. For one release the old names warn. After that the check refuses them.
- **Only blocks that opt in take a scale.** A block's card says which scales it takes. A text-like block takes size, weight, face and tone; a layout block takes space; a button takes emphasis.
- **No margin.** Space comes only from `gap`, `padding` and a `spacer` block that takes a space step. No block or page has a margin setting.
- **A step may come from data, but only as a step.** A per-user colour binds `tone` to data whose shape is the tone scale, or to a helper that turns a stable id into a data step. A bound plain string is refused.
- **Eight data colours.** The palette is `data-1` to `data-8`. Each is always allowed as a fill, with its own text colour on it. A data colour is allowed as text only where the check finds its floor holds against the surface it sits on.
- **Colour pairs stay readable.** Every tone step that can be text has a floor against every surface it can sit on, and every step meant as a fill has a non-text floor. A brand that fails one is refused, as today.
- **Links and field labels take text tones.** This is design freedom, with two guards. Every tone still passes its floor. A link keeps a cue that is not colour, an underline or equal, so colour alone never marks a link (WCAG 1.4.1).
- **Placement is blocks, not values.** Layering, sticky bars and badges on top of things are layout blocks with named places (`layer`, `bar` with `stick: top | bottom`). Nothing takes a raw position or a stacking number. The stacking order is fixed by the product, never a brand setting: page, sticky bars, badges, drawers, dialogs, toasts.
- **Disabled stays reachable and says why.** A disabled control is drawn with `aria-disabled`, so it is still focusable. It needs a `reason` word, shown beside it and spoken. A button drawn as its icon alone shows it on focus, hover or press instead ([0103](0103-where-a-disabled-buttons-reason-shows.md)). It has its own brand colour, `--color-disabled`, with a 3:1 floor against its surface.
- **Motion stays a brand setting.** Enter and exit motion are named steps timed by the brand's motion settings, and they stop for a person who asks for less motion.
- **Dragging is never the only way.** Drag gestures come now for drawer sheets and a sortable list. The sortable list also offers move up and move down buttons, moves from the keyboard, and spoken updates (WCAG 2.5.7).
- **Behaviour is not a look.** Image `fit: cover | contain`, text `align: start | center | end`, `clamp` in lines and `numbers: tabular` are fixed lists on the card. They change no colour or size, so they need no scale.
- **Repeated looks may get names later.** Option C, registered named looks built only from steps, may come later by its own record.

### What the check refuses

| Code | What it refuses |
|---|---|
| IR125 | A typed-in look value in any block setting or page: a length, a colour, a percentage, `var()`, `calc()` or a CSS string where a step is expected. The fix lists the scale's steps. |
| IR126 | A card that gives a look setting its own list of values instead of naming a scale, or names a scale that does not exist. |
| IR127 | A card or page setting called `style`, `class`, `css` or `margin`. |
| IR128 | Two sticky bars on the same edge of one page. |
| IR129 | Clamp or truncate on a block whose full words must be read (a heading, a field label, an alert headline). |
| IR130 | A block card with a drag gesture and no other way to do the same thing. |
| IR131 | An old per-block step name. A warning for one release, then an error. |
| IR132 | A tone on a link drawn without its underline. |
| IR215 | A `disabled` block without a `reason` word. |
| IR510 | A brand whose ramp steps are out of order (a larger space step that is smaller than the one before). |
| IR511 | A tone, data or disabled step with no floor in `floors.json`. |
| IR512 | A density step whose control is smaller than the minimum target size (WCAG 2.5.8). |
| IR513 | A data colour used as text on a surface where its floor fails in any brand. |

Existing rules carry the rest. IR105 refuses a step a scale does not have, written or bound. IR501 and IR508 refuse a brand, or a customer's new step, that a brand leaves unset. IR505 refuses a tone, emphasis, data or disabled pair below its floor, in any brand.

## Decided 2026-12-13

1. D is accepted now. C, registered named looks built only from steps, may come later by its own record.
2. Numbers for space (`gap: 4`), role names for type (`size: lede`).
3. Each brand may set its own space values. Step names stay shared. Shared defaults apply when a brand sets none.
4. A customer may add steps to a product scale in the UI config registry. Every brand must then set it, and floors must hold, checked at the door.
5. Eight data colours, `data-1` to `data-8`. Always allowed as fills with their own text colour. Allowed as text only where the check finds the floor holds against the surface (IR513).
6. Old per-block lists are rewritten to steps by the formatter. The old names warn for one release, then the check refuses them (IR131).
7. No margin at all. Space comes only from `gap`, `padding` and a `spacer` block that takes a space step (IR127).
8. The stacking order is fixed by the product: page, sticky bars, badges, drawers, dialogs, toasts. It is never a brand setting or a number.
9. Disabled uses `aria-disabled` and stays focusable, with a required `reason` word shown and spoken (IR215), on focus, hover or press where only an icon is drawn ([0103](0103-where-a-disabled-buttons-reason-shows.md)). Its own brand colour `--color-disabled` has a 3:1 floor against its surface (IR505, IR511).
10. Drag gestures now for drawer sheets and a sortable list. The sortable list also offers move up and move down buttons, keyboard moves and spoken updates (IR130).
11. Links and field labels take text tones. Every tone passes its floor (IR505). A link keeps an underline, so colour alone never marks it (IR132).

## Choices made while building (accepted by recommendation)

These were not in the maintainer's answers above. The builder chose them while doing issue #36, and they stand unless the maintainer says otherwise.

1. **Pictures.** The setting is `width`, not `size`. The shape setting for a corner is `round`. A portrait picture is 2:3. The ratios are fixed in `shared.css`, not set by a brand.
2. **Emphasis scale.** The emphasis scale has a `suffixes` field, which says what each step adds to the setting's name.
3. **Quiet buttons.** A quiet button has no edge and no shadow.
4. **Disabled.** A disabled control keeps `aria-disabled` and stays in the tab order. A text box gets `readonly`, so its words can still be read and copied. `--color-disabled` is its colour, with a dashed edge, so colour alone does not mark it.
5. **Density.** The compact step has a 24 px minimum (IR512, WCAG 2.5.8). The old `size: small` maps to compact. (For button, replaced by [0039](0039-settings-that-go-together-and-a-button-size-of-words.md): a button's `size` is now the size of its words. icon-button keeps the old name.)
6. **Layers.** The slot names of the layer block are the ten spot names. The stacking order is fixed in `ir-layer-*` utilities, not set by a brand.
7. **Motion.** The `enter` and `leave` lists are fixed (`none`, `fade`, `rise`, `slide`). A name outside the list is refused when the definition is read, before the check runs.
8. **Dragging.** IR130 also fires when the web code of a block listens for a pointer drag and the card is silent about it, not only when the card names a drag with no other way.
9. **Scales.** A scale has an `owns` field listing the setting names it governs. The padding settings are written as one word, `paddinginline` and `paddingblock`. Brand B's action colour is magenta.
10. **Sortable list.** The move up button draws the `down` icon turned over, so no icon set has to supply an `up` icon.
11. **Sortable list is `free` (decided by the maintainer).** The block never moves or wraps its children ([0022](0022-blocks-and-frameworks-that-own-the-dom.md)). It sets `role="listitem"` on each child where it stands and draws the shown order with a CSS `order` on each child and on its own buttons. Its buttons are its own nodes, kept in the document in the shown order, so Tab follows them. A screen reader gets the shown order from `aria-owns` on the list (the items) and on each item (its buttons). `reorder` carries `from`, `to` and `order` (the children's places in the page's markup, in the shown order). A page that keeps the order draws its children that way, and the block follows. Limit: a control inside an item is reached by Tab in the page's markup order, so items should hold words, not controls.

## Consequences

- Most designs from a real app can be matched with steps, and anything still missing is a gap in a scale, logged against 0019 and fixed in the brand layer.
- 0007 holds: a block still never carries a look of its own; one use only chooses which brand setting it reads.
- Every brand grows: new steps for space, type, weight, tone, a data palette, a disabled colour and button emphasis, each set in every sample brand and held by floors.
- The check learns scales once, and every block that opts in is held by the same rules.
- Phones get each scale as a typed list, so a native app chooses steps the same way a page does.
- Per-use classes add to what a block paints, so the fix for frameworks that own the DOM (#35, painting onto an inner element) should land first or alongside.
- Image shaping (fit, ratio, round, size) applies to registered images too, so it is built with the Image atom of #22.
