# 0145. Tabs answer every press

**Status:** Accepted, 2026-12-28, with the merge of the pull request for #414. It adds to [0144](0144-a-drawn-page-is-ready-before-the-code.md), whose early press answered windows only
**Box:** Components: behaviours (`select-one`) and page registry (a page drawn on a server)

## Context

With [0144](0144-a-drawn-page-is-ready-before-the-code.md) a window opens before the page's code has come. A set of tabs inside it did not answer yet. The press was remembered, and on a slow phone the tab changed seconds later. To the person, the tab was broken.

A click with a mouse could also miss once the page was live. The room between two tabs belongs to neither, so a click there did nothing. Phones do not have this fault: Safari's engine and Chromium both give a finger's tap to something near it that can be pressed.

## Decision

**Before the code**

- The server marks each set of tabs whose tabs do nothing else when pressed: no press of their own, no behaviour that may act on it, and no composition round the set that hears it.
- The script in the head chooses a tab of a marked set at once. It shows the tab's panel, hides the others, lets the panel's pictures load, and marks the tab as chosen for a screen reader.
- `select-one` starts from the tab it finds chosen on a marked set, and raises `choose` once. The page's own state then follows, as after any press. The choice still has the one owner of [0057](0057-keyed-outlets-one-owner-for-a-choice-and-grouped-sidebars.md).
- A window with `resettabs` starts at its first tab each time it is opened early, as it does live.
- When in doubt, a press waits, as 0144 says.

**In the gap, with a mouse**

- `select-one` gives a click between two tabs of a line to the nearer one, up to 24 px from it, the smallest target WCAG 2.2 AA allows. Past the last tab, or before the first, a click does nothing.
- The looks do not change.

## Turned down

- **Wider buttons with a negative margin.** The focus ring of the first tab would be cut off in a row that scrolls, and every look that fills a tab would change.
- **A larger tab height for every brand.** Height is the brand's own setting ([0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md)).
- **Choosing the tab again by the remembered press alone.** Only the last press is remembered, and the first tab would show for a moment at the handover.

## Consequences

- The script stays under 1 kB gzipped, with little room left.
- What else on the page follows the chosen tab changes when the code arrives, not before.
- Before the code arrives, the arrow keys do not move between tabs, and a click in a gap does nothing.
