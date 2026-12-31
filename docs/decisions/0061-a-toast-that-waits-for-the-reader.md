# 0061. A toast that waits for the reader comes back, as a composition

**Status:** Accepted, 2026-12-15, with the merge of #233. The maintainer asked for it in #226. Built in #226. Takes `toast` off the left-out list. Follows [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md). Changed by [0183](0183-notices-and-a-hugging-bar-may-stand-at-any-named-place.md) (proposed): notices may stand at other places
**Box:** Components: behaviours, the block registry; UI config and brand: one timing setting

## Context

The left-out list kept `toast` (and `snackbar` and `notification-toast`) out on purpose: a message that goes away by itself cannot be read by everyone. Some people read slowly, some use a screen magnifier and never see the corner of the screen, and some are looking somewhere else when it shows. The list said to show the message in the page instead, and to use `announce`.

The parity harness rebuilt shadcn/ui and MUI from registrations only. Their toast and snackbar had nothing to be built from, so a site that wants one writes its own, with none of the care below. In #226 the maintainer asked for a toast composed from atoms and behaviours, with a live region and a timed dismiss that pauses on hover and focus.

The reasons it was left out are still true. They become rules the toast keeps, not reasons to have none.

## Decision

`toast` is a composition in `definition/blocks/`, with two behaviours and one brand setting. It is off the left-out list; `hover-card` and the rest stay on it.

- **Two behaviours.** `live-region` makes an atom a polite live region (or an assertive one, for what cannot wait), on the page before anything arrives in it, so a screen reader says the note without moving focus. `timed-dismiss` asks to put the atom away after the brand's time by raising `dismiss` with the reason `time`. It closes nothing itself.
- **The clock waits for the reader.** It stops while the pointer is over the note or focus is in it, and goes on with the time that was left (WCAG 2.2.1). The time is a time to read, not motion: a person who asked for less motion gets the whole of it.
- **A floor on the time.** `--notice-time` is an optional brand setting, 6s when a brand leaves it out. The check refuses a brand that sets it under 5s, or not as one plain time (IR524).
- **Always a way to put it away by hand.** The toast has a close button with a required spoken label. `timed-dismiss` needs a way out beside it, and the check refuses a use with none (IR153). A value the page passes in counts as answered when a press inside raises one of the composition's own events, as the close button raises `dismiss`.
- **The page owns whether it shows.** The page sets `shown` and hears `dismiss`, with the reason `time` or `close`, to set it back. A toast is not on the overlay stack: it is not modal, holds no focus and locks no scroll.
- **What it may hold.** Its card says it is for news a person can miss: what it says must also be on the page, or where its action leads. A message that needs an answer is an alert or a dialog.
- **Where it sits.** The `notices` look on `stack` fixes the region in the bottom corner at the reading end of the screen, in the product's toast layer, above a bar at the bottom, as wide as the brand's overlay width. The region takes no presses of its own. It is hidden on paper.

## Consequences

- `bun run find toast` lists the composition, not the reason it was left out. `snackbar`, `notification-toast` and `sonner` are its other names.
- A toast that goes too quickly for a slow reader cannot reach a brand: the door refuses it.
- The accessibility gate draws the toast's region on every page that holds one, in every brand.
- Open, for a later record: a region that stacks several toasts from a list the page keeps, and an `announce` that says a part by its handle in place of the live region.
