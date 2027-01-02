# 0068. No atom draws a control it does not keep; the tag and the image are recipes

**Status:** Accepted, 2026-12-21, #268. The maintainer decided the rich-text exception. Replaces [0064](0064-also-makes-and-the-two-controls-it-allows.md). Changed by [0186](0186-tables-disclosures-and-file-lists.md). The parts of a typed date ([0179](0179-a-fuller-calendar-and-a-field-of-parts.md)) and the events of a schedule ([0182](0182-a-schedule-atom-for-events-by-the-hour.md)) are controls their atoms draw and keep. Keeps [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) (only atoms are coded) and [0015](0015-agnostic-icon-atom.md) (icons by name). Changed in part by [0255](0255-a-tree-renames-tags-and-takes-branches.md).
**Box:** Components: atoms, the block registry, the door (the check at the registry)

## Context

[0064](0064-also-makes-and-the-two-controls-it-allows.md) let two atoms of the product draw a control they did not keep: the tag's remove button and the image's link to its full size. It said both were to become recipes, and that IR715 would then refuse every control in `alsoMakes`.

Both are recipes now:
- `removable-tag` is the tag atom with a button inside it that raises `remove`.
- `linked-image` is an `outside-link` holding an `image`.

The image's link needed two things that did not exist:
- a link that a picture can name, instead of words;
- a way for a composition to point that link at a registered picture's own file.

The maintainer chose to build both on what is there, with no new kind of atom: the outside-link takes a picture, and a named helper gives the file.

One more atom listed a control: rich text draws the links that come inside a document. That document arrives as one value, so its links cannot be blocks of their own. They are words of the document, not a control the atom keeps.

## Decision

- **No atom lists a control in `alsoMakes`.** IR715 refuses `button`, `a`, `input`, `select`, `textarea`, `summary` and `details` on every card, the product's own included. The fix names the recipe way: a composition that holds the atom and the block that is already that control.
- **One exception, decided by the maintainer:** the links of the product's `rich-text`. They come inside a document that arrives as one value, so they cannot be blocks of their own, and they are words of the document, not a control the atom keeps. The check allows `<a>` for that card in the product's atoms, and nothing else: a company's own atom gets no such exception. A new exception needs a record that replaces this one.
- **The tag draws no button.** It takes what is put at its end, inside the chip. The `removable-tag` recipe puts a button there, drawn as an icon, with required words for a screen reader, and raises `remove`.
- **The image draws no link.** It loses `fullsize`, `opens` and `newwindowlabel`. A use that still gives them is refused (IR105 or IR202), and the fix names the `linked-image` recipe.
- **An `outside-link` may hold one picture.** It has a `picture` slot that takes one `image`. With a picture, the anchor holds it, so the link is named by the picture's alt text, and its `label` is optional.
  - The check refuses a link with no label and no picture with alt text (IR223). A decorative picture never names a link.
  - The slot holds one image and nothing else, and not beside `show: icon-only` (IR219).
- **`picture-file`, a named helper, gives a registered picture's file address from its name.**
  - With `brand` it gives that brand's own picture where the image has one, and the picture every brand shows where it has not.
  - It is the one helper that reads the definition. It reads the image registry and nothing else: not the page, and not a block around it. So it gives the same on every page of one definition. Atoms still never read what is around them.
  - The brand is chosen in the page's style. The drawer does not know it. So a page that shows one brand's own picture names that brand here.
- **`linked-image`** is an outside-link whose `href` comes from `picture-file`, holding an image of the same name. It takes `opens` and `newwindowlabel`, as every block that draws a link does (0048).

## Consequences

- Every control on a page is a block a person can find with `bun run find`, held to its own rules: tap size, focus, a name.
- A page that used the image's `fullsize` must move to `linked-image`. The check says so, with the fix, in the same release. There is no release in which both work, because keeping the old settings would keep the control in `alsoMakes`.
- A picture from content links to its own file the same way: an outside-link whose `href` is the picture's `src`, holding the image.
- A link to a brand's own picture follows the brand only when the page names the brand. A page that switches brands while it is open links to the picture every brand shows, unless it binds `brand` to its own state.
