# 0286. Panels of one group, and a letter that picks

**Status:** Proposed, 2027-01-02. Built in the `dismiss`, `pick-option` and `active-descendant` behaviours
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours
- Builds on: [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md), behaviours on atoms

## Context

Pages were rebuilt with the release candidate, and two things a keyboard could do before were lost. In a row of popovers, each closed as focus left its own button and panel. So Tab to the next button closed the panel, and Shift with Tab could not go back into it. On a closed select made by the page, a letter opened the list, where a browser's own select picks the match and stays closed.

## Decision

- **`dismiss` takes `group`, a name the panels of one set share.** A panel stays open while focus is on another button of its group. It is put away when focus leaves the group, when another panel of the group opens, and by Escape on any of the buttons.
- **A name, not a list of parts.** Each popover is a composition of its own, and cannot point at a part in the next one. `share-box` already takes a name for the same reason.
- **A button the panel would hide still puts it away** (WCAG 2.4.11). A press on another button is a press outside, as before.
- **`pick-option` and `active-descendant` take `lettertakes`, off unless asked.** A letter on the closed button then picks the next choice that starts with it, and the list stays closed. The choice is said to a screen reader, since a button's words changing is not always read out. Left out, a letter opens the list at the match, as the select-only combobox pattern has it. A person then sees the choices before one is taken.
- **It is for one choice.** With several, a letter would tick things unseen, so the check refuses the two together on the recipe.

## Consequences

- The recipes `popover` and `nav-disclosure` take `group`. `shared-panels` has one of its own, so its panels can be reached with Tab at last.
- A page that gives no group and no `lettertakes` does as it did.
