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
- **A use is found by its package, its path in it, and its component.** Two libraries may share one package. A rule is used only where the use's module is the match's `importFrom`, or is the component's own file by another way in, such as `@acme/ui/es/button` for `Button` of `@acme/ui`. The same name from any other path, such as `@acme/ui/icons`, is a to-do item that names the recipe, and a person says whether it is the same component. Where a match names the path itself, that match is the one used.
- **A component may be a member**, such as `Tabs.List`, also through a renamed import or `import * as`.
- **A match may name a `tag` in place of an import**, for an element in a template. It only makes a to-do item. No template is rewritten.
- **A library the tool does not know is held to the careful rule.** Only a library that stands on Tailwind has had its bare elements reset, so for any other a class or a bare paragraph inside keeps the component. Any component around a use, at any depth, may hand it props or a setting, and a component of the site may be the library's under another name. So the use stays, unless each component around it is itself swapped or has a rule that keeps its children as they are. MUI's groups and form control are read at any depth too, for the components that listen to them. The size of a theme is read from MUI's theme and no other.
- **The source is read by a parser, and the swap asks the tree.** TypeScript's parser reads each file. It runs nothing and opens no other file. What is an element, what a name stands for at that place, and what is around a use come from the tree and not from the text. A comment, a sample in a string or a parameter of the same name is no use of the library. A file with a syntax error, or one too long or too deep, is not changed, and each use in it is listed with that reason.
- **A use that is handed on stays, in such a library.** An argument of a call, the value of a variable, or what a function that is no component draws may end up in a component that hands it props. A list's `map` and a render call are no such thing. A capitalised function that the file calls itself, or that gives back an object, is no component. A component with an `as`, `component`, `render` or `asChild` may be drawn as another, so it is not trusted to keep its children as they are.
- **A rule may name the `group` a component reads.** Without one around it in its file, the component stays.
- **A recipes folder is not trusted.** Every name is held to a plain pattern before it is used. A module that is a file of the site's, a path or link out of the folder, a reason that could steer a terminal, and an attribute that holds code or markup are refused.
- **What is refused is said.** `migrate recipes <folder>` lists each match that would be ignored, and each rule that would be dropped, with the key at fault. With `--library` it also holds each rule to what the blocks take. This repository's recipes pass it in a test.
- **A key of `props` and `events` is one prop**, or one prop of a part. What is neither goes under `other`.

## Consequences

- A recipe for a new library is used with no change in code.
- The rules for shadcn/ui's files and for MUI's own package stay as they were. A site on neither gets fewer swaps, since less is known.
- A site on MUI X now sees its components on the to-do list, since the recipes already named them.
- A vendored library, whose components are files in the site, is found only where it follows shadcn/ui's folder. An alias cannot be told from the site's own code.
- A package that gives two components one name is safe: each path is its own. A recipe for the second names its path. A component that a package gives from a path the recipe does not name stays until a recipe names it.
- The npm package holds the parser, in a chunk of its own that is loaded only when a swap is planned. It is about 2.2 MB to download, where it was 0.7 MB, and still needs no other package.
- A component of the site that draws a control, and stands in a group in another file, is not seen to. The guide says so, and `group` is the way to hold such a control back.
- A screen whose whole content stands in a layout component of the site gets few swaps in such a library. That is the price of not parting a control from its form.
