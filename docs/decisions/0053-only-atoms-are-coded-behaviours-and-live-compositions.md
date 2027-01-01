# 0053. Only atoms are coded: behaviours, and live compositions

**Status:** Accepted, 2026-12-14, by the maintainer, point by point in discussion. Built in #168 to #174 and #180. Changes [0052](0052-a-block-passes-a-setting-to-a-control-it-draws.md) (`passes` and the per-control settings go once the composed blocks replace the coded ones), widens the fix for IR303 (a composition reads no shared state) and IR110 (`on` names an existing action), and adds to [0003](0003-three-layers-each-a-base-plus-an-empty-registry.md), [0016](0016-html-first-and-agnostic.md), [0022](0022-blocks-and-frameworks-that-own-the-dom.md) and [0051](0051-several-parts-on-one-page.md) Replaced in part by [0062](0062-the-product-ships-atoms-and-recipes.md): the product's own compositions are no longer shipped in the base, they are recipes a site registers Its words "molecule, organism" are replaced by [0066](0066-atoms-blocks-and-pages.md): every block and page is a composition. Changed in part by [0180](0180-one-plot-atom-draws-charts-from-numbers.md), [0181](0181-a-ring-look-and-slices-of-a-whole.md) and [0182](0182-a-schedule-atom-for-events-by-the-hour.md) once they are accepted. Extended by [0209](0209-slides-pictures-frames-and-files.md). Changed in part by [0252](0252-records-added-up-in-a-pivot.md).
**Box:** Components: atoms, a new **behaviours** base and **behaviour registry**, the block registry, the page registry, the page drawer; State: UI only (local values and the overlay stack)

## Context

Fifteen blocks above the atoms are coded today: accordion, alert, breadcrumb, combobox, dialog, drawer, lightbox, menu, pagination, popover, segmented, sortable-list, tabs, navbar and sidebar. Each draws its own atoms in code, so a page cannot reach them. A dialog hides its close button, which is why [0052](0052-a-block-passes-a-setting-to-a-control-it-draws.md) had to add `passes`. Every new need of that kind would add another setting by hand.

The goal is a design system that scales without limit: a comprehensive set of atoms, a comprehensive set of behaviours, and a block registry that composes them so fully that anything in a common UI kit can be made with registrations alone. Pages then follow.

Three pieces of research support it, all in the maintainer's notes:

- **Behaviour coverage:** a closed list of 88 behaviours, drawn from the ARIA Authoring Practices, the ARIA states, the WCAG 2.2 interaction rules, the platform's own features and the input modalities. Ten of them turn 14 of the 15 coded blocks into compositions.
- **Composability audit:** two missing atoms (`overlay`, the browser's modal dialog, and `option-group`) and about 30 settings would let common UI kits be built from registrations. The larger gaps were that a composition could not hold state or raise events.
- **A spike:** dialog and tabs rebuilt as compositions of atoms and behaviours (branch `spike/behaviours`, never merged). They passed every check the coded ones pass, with no axe violations, in three brands, at 1440 and 320 wide, in plain HTML, React 19 and Vue 3. The composed dialog kept Tab inside and closed on a press outside, which the coded one did not. A focused text field kept its focus and typing while a value beside it changed. The runtime cost about 4.8 KB gzipped, once.

The spike also found eight hard problems. The maintainer answered each one. This record writes down those answers.

## Decision

### Only atoms are coded

- Atoms are the only blocks with code. Every molecule, organism and page is a **composition**: atoms, arranged, with behaviours attached.
- Today's coded blocks become compositions one at a time. A composed block replaces the coded one only when it passes every check the coded one passes. Nothing becomes less accessible on the way.

### Behaviours are their own kind

- A **behaviour** is a small coded unit that draws nothing and does one thing: `dismiss`, `trap-focus`, `roving-focus`, `select-one`, `disclose`, `swipe` and the rest of the closed list.
- Each has a card: what it reads, what it raises, the ARIA it keeps true and where, its keys and gestures, the WCAG criteria it meets (including any alternative it requires, such as buttons beside a swipe), and what it needs beside it.
- A composition attaches behaviours to an atom in a `behaviours` list on the node. Two on one atom run in the order written. One key and one ARIA attribute have one owner per atom, and the check refuses two behaviours that claim the same one.
- A behaviour reads its motion and timing from the brand, as atoms read their looks: open and close speed, delays, swipe distance. A brand cannot go under the floors. Reduced motion turns motion off for every behaviour at once.
- The product ships a **behaviours base**. A company registers its own behaviours through the same door, into a **behaviour registry**, held to the same check.

### The eight answers

1. **An atom keeps its control.** An atom makes its inner control once, for example the `<button>` inside `ir-button`, and never replaces it. A redraw changes text, attributes or children, never the control. The card names the control, so a behaviour knows where to write. The accessibility gate redraws every atom and fails if a control's identity changes. One exception, named on the card: a setting that chooses the element's tag, such as a heading's `rank` or a region's `kind`, must make a new element, because a browser cannot change a tag. The card lists it under `remakes`. A behaviour attaches to such an atom only where that setting does not change after the first draw.
2. **An atom is told its role, never guesses it.** No atom reads its surroundings to decide how to draw (no `closest('[role=tablist]')`). The behaviour sets the role on the container and tells each atom what it is. The same input always gives the same result.
3. **A `handle` names a part.** A node may carry `"handle": "title"`. A bind points at it with `@handle.title`, for ARIA links such as `aria-labelledby` and `aria-controls`. The word is `handle` because `ref` is React's, `part` is 0051's and CSS's, and `slot` is Web Components'. Ids are unique at three levels:
   - **At the door:** a handle is unique in its composition, and the check refuses a repeat or a pointer to a handle that does not exist.
   - **By construction:** a part's full address is the registry, the composition's registered name, the composition's place in the page tree, and the handle. No two addresses are the same.
   - **At run time:** the runtime makes the id as a short hash of that address, so the server and the browser make the same id with no counter. It checks the id is free before using it, and refuses in development and CI and warns in production, as 0051 does.
   No one types an id.
4. **Every value has one owner.**
   - A value is either passed in by the page or **local** to the composition, never both. The check enforces it.
   - A composition declares its local values under `local`, reads them as `@local.x` and changes them with `{ "set": { "local.x": ... } }`. Local values are not registered in the state registry. IR303 stays, and its fix gains a second road: "or declare it under `local`".
   - A composition raises its own events with `{ "raise": "<event>" }`, listed on its card. A page handles them with `on`, as it handles an atom's events. IR110 still refuses an action that does not exist; an event a composition declares is not an action, so it passes.
   - **Overlays have one owner: a global overlay stack** in State, UI only. Every dialog, drawer and sheet registers into it by its handle. The page asks the stack to open one; the overlay asks it to close itself. Neither holds its own copy of "open". The stack gives one place for: Escape closing only the top overlay, focus returning in order, the page behind not scrolling (counted once), Back on a phone closing the top overlay, and anything asking whether an overlay is open. A second overlay is refused while one is open, unless it is marked as stacking, such as a confirm on top of an edit dialog. Popovers and menus use the browser's own light-dismiss stack instead.
5. **Every bind is live.** Nothing is read once. Text, settings, parts shown by `when` and `otherwise`, slots and lists all follow their value. Only what changed is updated, so focus and typing survive. Anything repeated or swapped keeps its identity by a **key**, and the check refuses a list without one. A behaviour on a list is told when items change, and keeps its ARIA true: if the selected tab is removed, it picks a neighbour and says so to a screen reader.
6. **A composition is an open arrangement.** By default a page may set any setting on any handle in a composition (`close.tap: "roomy"`). Every value is still a step from the brand, held to every floor. The **application owner** may lock a setting on a composition in their own registry. The check then refuses a page that sets it, with the reason. The product's own compositions ship open (0062: they are now recipes, registered by the site, so they are the site's own). This replaces `passes`: `passes` listed what was allowed, and a lock lists only what is not.
7. **Two edge cases are tests, not decisions.** The second Escape that Chromium will not let a page hold, and the coded dialog's scroll regions, fades and tab reset, become checks in the accessibility gate. The composed dialog replaces the coded one only when it passes them.
8. **One runtime.** A page is the **top-level composition**: a composition with a route, the content it reads and the data it needs. Pages, compositions and every bind go through one live, keyed runtime. The page drawer's own binding code and its whole-page redraw are retired in the same rebuild.

### New check rules

The spike sketched these; numbers are fixed when they are built:

- trap-focus with no way out;
- tabs without one panel per tab;
- two behaviours on one atom claiming one key or one ARIA attribute;
- a behaviour value no one reads, or an event no one raises;
- a local value read or set that the card does not declare;
- a pointer to a handle that does not exist, and a repeated handle;
- a list without a key;
- a setting that the owner locked;
- a second non-stacking overlay.

## Consequences

- A page can reach every atom it sees. #163 could not happen, and `passes` goes once the composed blocks replace the coded ones.
- Each accessibility guarantee lives in one behaviour, tested once, instead of being written again in each coded block. Today Escape handling is written about four times and focus return about three.
- The whole-page redraw that lost a field's focus after one letter goes away everywhere.
- Atoms need a small rewrite for answers 1 and 2. The redraw test finds which ones.
- New atoms come first: `overlay` and `option-group`, then the settings the composability audit lists.
- The ten behaviours that unlock most of the coded blocks come first: dismiss, focus-restore, disclose, trap-focus, anchor-position, mark-current, select-one, roving-focus, fold-when-narrow and reorder. Combobox also needs active-descendant, filter and live-value.
- Some things stay out of composition on purpose and remain blocks a company registers itself: charts, pivot tables and a scheduler.
- Behaviours that speak need word slots on the composition, which the check requires.
- Open, for their own records when built: whether a behaviour's card appears in `find`; timing floors for each delay; required alternatives as check rules (a swipe needs buttons, a drag needs another way).
