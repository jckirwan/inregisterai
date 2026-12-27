# 0128. An atom's code is read, a site codes no second control, and only atoms are coded

**Status:** Accepted, 2026-12-26, #385. Holds [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) (only atoms are coded) and [0068](0068-no-atom-draws-a-control-it-does-not-keep.md) (no atom draws a control it does not keep) in the check. Keeps [0002](0002-not-a-component-library.md). Replaces in part [0089](0089-a-site-may-be-fixed-at-build-time.md): a site's atom no longer places atoms by name. That an atom makes no other atom (IR721) was decided by the maintainer on 2026-12-26. Replaced in part by [0141](0141-four-rules-that-grew-while-closing-gaps.md)
**Box:** Components: atoms, the block registry, the door (the check at the registry)

## Context

The check reads an atom's code as text, with patterns. It does not run it. Three things got past it:

- A button written as a string of markup, or a look set with `cssText`, was not read at all. A size that is no step and a colour that is no brand setting passed.
- A site's atom that said `"control": "button"` and made its own button passed. The card was honest, but the site had two buttons, and only one was the product's.
- A coded block above atom level passed, though only atoms are coded.
- An atom could make another atom in its code, such as `document.createElement('ir-button')`. That joins atoms where the registry, `find` and a page cannot see it.

`register` refuses coded blocks, so none of this comes through MCP. It comes from an AI tool working in a site's own files. That is still the test of 0002.

## Decision

- **An atom's code may not write or copy markup** (IR707): `innerHTML`, `outerHTML`, `insertAdjacentHTML` and the other ways. A site's own atom also types each element's name in full. The product's atoms may work a name out from a setting, such as a heading's `rank`.
- **An atom's code may not write a look as text** (IR718): `cssText`, a `style` attribute, or a stylesheet of its own. Setting one property by name is allowed, for a value worked out while the page runs.
- **A site may not code a second copy of one of the product's atoms** (IR719). The fix names the atom to compose.
- **A coded card above atom level is refused** (IR720), in place of the rules that read what it was made from (IR703, IR704, IR705, IR710 and IR711). Those numbers are not used again.
- **An atom makes no other atom in its code** (IR721). Something that joins atoms is a composition, which places both.

### What making another atom means

An atom's code may not make an element of the shared list, one whose name starts `ir-`. The check reads:

- `createElement`, `createElementNS`, `inner` and `wrap`, with the name typed, given by `blockTag`, or kept in a name from the same file;
- `new` of the class of a coded card, such as `new IrButton()`, or of `IrPage`;
- markup, in text, a template or JSX. Markup is text that closes such an element, or starts with a tag and holds one. Markup handed to `innerHTML` and the other parsers is already IR707, so it is one problem, not two.

It is one problem for each element the atom makes, however often. The message names what was made and how, and the fix says to write a composition that places both.

These are not faults:

- **Reading.** A selector, `closest`, `querySelector`, `matches` or a `localName` test looks at what a page or a composition placed. A radio finds the others of its group, and a form finds its button. Nothing is made.
- **A type name, a cast or `instanceof`**, such as `querySelector<IrButton>`.
- **A comment**, and a sentence that only mentions an element, such as "put this inside an `<ir-form>`".

**An atom may not make another of itself either.** No atom needs to: several of one atom are a list, and a list is a composition with `each`.

**The product's own atoms are held to the same rule.** On 2026-12-26 none of them makes an `ir-` element, in its own file or a helper beside it, so there is no list of exceptions. A test reads every file of the product's atoms and fails if one starts to.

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
- A site with an atom that makes another atom is refused too. It keeps the atom for what only it draws, and places both in a composition. `migrate upgrade` does not change it.
- The check reads one file with patterns. It does not follow what that file imports, and it does not see a role that makes a plain element act as a control. So it does not see an atom made by a helper in another file, by a class imported under another name or taken from `customElements.get`, by a name held in a map or built from parts that do not start `ir-`, or by a subclass of a product atom's class. A site's atom that works out a name is refused all the same (IR707). These are limits of reading code, not of the rule.
- A site fixed at build time ([0089](0089-a-site-may-be-fixed-at-build-time.md)) still keeps the atoms that a site's atom names in its code. It is no longer a way to place one, but the check cannot read every way, and keeping one too many is safe where leaving one out breaks the page.
