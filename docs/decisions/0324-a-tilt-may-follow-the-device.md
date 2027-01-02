# 0324. A tilt may follow the device

**Status:** Proposed, 2027-01-02. Built in the `tilt` behaviour
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours
- Keeps: [0017](0017-accessibility-proved-by-tests.md)

## Context

`tilt` followed a mouse or a pen. On a phone there is neither, so a site could not have a card that turns as the phone is turned.

## Decision

- **`tilt` takes `device`.** The atom turns as the device is turned, from where it was first held.
- **Decoration only.** Nothing is done or shown by turning the device. A person who asked for less motion sees it flat, and a page may bind `device` to a switch.
- **Leave is asked at a press.** Some browsers read the device's motion only by leave. It is asked when a person presses the atom, never as the page loads.
- **It costs nothing at rest.** It is heard only while the atom is on the screen, and writes only when the turn changes by a tenth. A page that does not use `tilt` loads none of it.

## Consequences

Where leave is wanted, it lies flat until a person presses it and says yes.
