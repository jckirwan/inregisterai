# 0062. The product ships atoms and behaviours; every composition is a recipe

**Status:** Proposed, 2026-12-15, decided by the maintainer in #236; ready to accept by merging it. Replaces the parts of [0003](0003-three-layers-each-a-base-plus-an-empty-registry.md) and [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) that put compositions in the base (0053's "The product's own compositions ship open" and the compositions the product ships in its library). The rest of both stands. Its levels and the template are replaced by [0066](0066-atoms-blocks-and-pages.md): atom, block and page.
**Box:** Components: atoms, behaviours, the block registry; the registry service: MCP

## Context

0053 made only atoms coded and let the product ship its own compositions (dialog, tabs, menu and the rest) in the base. That put a second kind of thing in the base: compositions are arrangements, they differ by taste, and every one is a promise the product must keep for every customer. It also pulled the product toward being a component library ([0002](0002-not-a-component-library.md)): a long list of ready blocks is the easiest thing to demo.

The parity harness (a local project that rebuilds shadcn/ui and MUI pages from the base and measures the difference) showed what a composition really is: a particular answer to "what does the shadcn dialog do", with a measured distance from it, and a list of gaps. That knowledge belongs beside the composition, not hidden in the base.

## Decision

- The product ships **atoms, behaviours, the infrastructure and the registries, plus MCP**. The infrastructure is the check, the page drawer, the service and the gateway.
- **Every composition becomes a recipe.** A recipe is a definition a site registers in its own block registry, like any customer's own composition. The library a release ships holds atoms and behaviours only.
- A recipe lives in `recipes/<name>/`:
  - `blocks/<name>.json`, the composition card a site registers (a site names the folder in `registerFrom`);
  - `recipe.json`: its name, the shadcn/ui, MUI or MUI X components it matches (`library`, `component`, `importFrom`), the measured parity (visual difference in percent, behaviour differences), and notes;
  - `shots/`: for each measured match, two small pictures from the harness, the library's and InRegisterAi's.
- Our own sample site registers the recipes it uses, the same way, so it draws what it drew before.
- A recipe is the site's once registered. The product does not lock it, so a site may change it. A recipe the site never changes stays easy to update: ask `get` for the recipe and register it again.
- **MCP finds and gives recipes.** `find` lists recipes beside blocks, and `get` on a recipe's name gives its card and its matches, with the `register` call to make. An AI tool registers a recipe instead of inventing a composition.
- The atoms page shows each recipe next to the library component it matches, with the two pictures, the library's on the left and InRegisterAi's on the right.
- A release copies the recipes' cards and notes (not the pictures) into `recipes/`, so a site built on a release can register them with no network.

## Consequences

- The base is smaller and every part of it is something a customer cannot build themselves: the atoms, the behaviours and the doors.
- A composition no longer needs a product release to improve. A recipe may be better next week and a site picks it up by registering it again.
- The parity figures are part of the recipe, so a customer sees how close a recipe is before using it.
- A recipe that a site changes is no longer the product's: the check holds it to the same rules, and nothing more.
- A definition built on a release must register every recipe it uses. The check names a missing one as an unknown block.
- A "left out on purpose" entry that points at a recipe keeps its words, and the library drops the pointer it cannot honour.
