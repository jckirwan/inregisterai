# 0137. A site's atom draws one new thing, whatever it lists in alsoMakes

**Status:** Proposed, 2026-12-30, #399. Built. Adds to [0128](0128-an-atoms-code-is-read-and-only-atoms-are-coded.md). Keeps [0068](0068-no-atom-draws-a-control-it-does-not-keep.md) and [0002](0002-not-a-component-library.md)
**Waits for:** the maintainer to say yes to the rule below, or to choose one of the other two.
**Box:** Components: atoms, the door (the check at the registry)

## Context

A coded block relabelled as an atom was caught when it made a control, placed an atom, was built on one, or hid either behind another name or a helper file (IR706, IR707, IR721, IR722).

One way was left. A site's atom could list any element that is not a control in `alsoMakes`, with a reason. So an atom could list `h3`, `p`, `img` and `ul`, give each a sentence, and be a whole card written in code. `heading`, `text`, `image` and `list` already are those, with their own brand settings.

## The choice

1. **Refuse every element one of the product's atoms is named for.** Simple, but it refuses a chart that draws its own list of figures for a screen reader. That is an honest atom.
2. **Keep it.** A reason in the card is enough, and review holds the rest.
3. **Read what the code makes, and allow one new thing.** This is what is built.

## Decision

A site's own atom draws one new thing. The check reads what its code makes and holds `alsoMakes` to that (IR723):

- **It may not list a whole atom.** A heading, a picture, a video, a form, a landmark or a progress bar is an atom by itself. A reason does not make it a part of another one.
- **It may list the parts of one of the product's atoms, not of two.** The parts are paragraphs, lists, terms, tables, code, options, labels and captions. A chart may draw a list of its figures, or a table of them. An atom that draws parts of both `text` and `list` is a block.
- **A typed role counts as the element.** Code that gives a plain element the role `button`, `link`, `heading`, `checkbox`, `radio`, `switch`, `textbox`, `dialog` or `alertdialog` makes what the product's atom already is. 0128 named this as something the check did not see.

The fix is always the same: a composition that places both.

The product's own atoms may still list parts of several, as `quote` does. Their reasons are held by review and by tests.

## Consequences

- A site's card, banner or tile written in code is refused after an upgrade. `migrate upgrade` does not change it, since how to compose it has no one right answer.
- A chart with its own figures passes as before.
- An atom may still draw words in plain wrappers, since an atom needs somewhere to put the words it is given. That is a label, not a block.
- The check reads code with patterns. It reads the files beside the atom's code too (0141), and not a package the site installs.
