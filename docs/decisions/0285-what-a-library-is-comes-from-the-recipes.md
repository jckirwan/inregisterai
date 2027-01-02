# 0285. What a library is comes from the recipes

**Status:** Proposed, 2027-01-02. Built in the migration tool
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: the block registry. It serves the move of a site onto it
- Builds on: [0062](0062-the-product-ships-atoms-and-recipes.md), recipes that say what they match, and [0097](0097-migration-may-change-a-site-after-one-yes.md), a site changed only after a yes
- Keeps: [0076](0076-the-stylesheet-asks-for-one-mark-above-an-element.md), the reset that reaches what is inside an atom

## Context

The migration tool found the components of two libraries, each by a test written in its code. A recipe for any other library was skipped, and nothing said so. A rule with one odd word in it was dropped in silence too. A company that writes recipes for its own library had no way to use them in a move, or to learn why one did nothing.

## Decision

- **A library is what a recipe's match names.** A module belongs to it when it is the package in `importFrom`, or a path inside that package. The tool holds no list of libraries.
- **A use is found by its package and its component.** Two libraries may share one package.
- **A component may be a member**, such as `Tabs.List`, also through a renamed import or `import * as`.
- **A match may name a `tag` in place of an import**, for an element in a template. It only makes a to-do item. No template is rewritten.
- **A library the tool does not know is held to the careful rule.** Only a library that stands on Tailwind has had its bare elements reset, so for any other a class or a bare paragraph inside keeps the component. A component of the same library right around a use may hand it props or make room for it, so the use stays, unless that component's own rule keeps its children as they are. The size of a theme is read from MUI's theme and no other.
- **A recipes folder is not trusted.** Every name is held to a plain pattern before it is used. A module that is a file of the site's, a path or link out of the folder, and an attribute that holds code or markup are refused.
- **What is refused is said.** `migrate recipes <folder>` lists each match that would be ignored, and each rule that would be dropped, with the key at fault. With `--library` it also holds each rule to what the blocks take. This repository's recipes pass it in a test.
- **A key of `props` and `events` is one prop**, or one prop of a part. What is neither goes under `other`.

## Consequences

- A recipe for a new library is used with no change in code.
- The rules for shadcn/ui's files and for MUI's own package stay as they were. A site on neither gets fewer swaps, since less is known.
- A site on MUI X now sees its components on the to-do list, since the recipes already named them.
- A vendored library, whose components are files in the site, is found only where it follows shadcn/ui's folder. An alias cannot be told from the site's own code.
- A component found by name in the right package is taken for the one the recipe means. A package that gives two components one name needs a recipe that names the path of each.
