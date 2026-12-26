# 0128. An atom's code is read, a site codes no second control, and only atoms are coded

**Status:** Accepted, 2026-12-26, #385. Holds [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) (only atoms are coded) and [0068](0068-no-atom-draws-a-control-it-does-not-keep.md) (no atom draws a control it does not keep) in the check. Keeps [0002](0002-not-a-component-library.md).
**Box:** Components: atoms, the block registry, the door (the check at the registry)

## Context

The check reads an atom's code as text, with patterns. It does not run it. Three things got past it:

- A button written as a string of markup, or a look set with `cssText`, was not read at all. A size that is no step and a colour that is no brand setting passed.
- A site's atom that said `"control": "button"` and made its own button passed. The card was honest, but the site had two buttons, and only one was the product's.
- A coded block above atom level passed, though only atoms are coded.

`register` refuses coded blocks, so none of this comes through MCP. It comes from an AI tool working in a site's own files. That is still the test of 0002.

## Decision

- **An atom's code may not write or copy markup** (IR707): `innerHTML`, `outerHTML`, `insertAdjacentHTML` and the other ways. A site's own atom also types each element's name in full. The product's atoms may work a name out from a setting, such as a heading's `rank`.
- **An atom's code may not write a look as text** (IR718): `cssText`, a `style` attribute, or a stylesheet of its own. Setting one property by name is allowed, for a value worked out while the page runs.
- **A site may not code a second copy of one of the product's atoms** (IR719). The fix names the atom to compose.
- **A coded card above atom level is refused** (IR720), in place of the rules that read what it was made from (IR703, IR704, IR705, IR710 and IR711). Those numbers are not used again.

### What "the same control" means

The element alone. A second `button` is the same control, whatever role it is given. A role is set while the page runs, by a behaviour or by code, so a rule that read it could be passed by writing one.

- An element is taken when one of the product's atoms names it as its `control`, or covers it, such as `h3` for `heading` or `ul` for `list`.
- `div`, `span`, `self` and `svg` are not controls. An atom the product does not have is drawn on one of these, such as a chart. So is any element no product atom makes, such as `canvas`.
- The product's own atoms may share an element, as `button` and `toggle-button` do. The rule is only for a site's atoms.
- A site's atom is any coded atom that did not come from the released library. In the product's own definition, which is built on no library, the atoms folder is the product's.

- **`dialog` is a control too.** The `overlay` atom makes it, so it joins the list of 0068: no atom lists it in `alsoMakes`.

## Consequences

- A site with its own button, field or link atom is refused when it takes this release. `migrate upgrade` does not change it: which atom to compose, and how, has no one right answer.
- The same is true of a coded block above atom level. A released library is not read again, so an old release still loads.
- A site's chart or picture that uses `canvas` or `svg` is as welcome as before.
- The check reads one file with patterns. It does not follow what that file imports, and it does not see a role that makes a plain element act as a control. A site's atom may still draw the product's atoms by name, which [0089](0089-a-site-may-be-fixed-at-build-time.md) reads. These are limits of reading code, not of the rule.
