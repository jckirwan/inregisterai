# 0281. A press waits for a behaviour on its way

**Status:** Proposed, 2027-01-02. Built for the web
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: the behaviour registry.
- Builds on: [0225](0225-a-release-loads-a-behaviour-when-a-page-uses-it.md)

## Context

A release loads a behaviour when a page uses it. On a site that did not import it, there is a moment after the page is drawn when its atom has no behaviour. A press then was heard by the page and not by the behaviour, so a button did half of what it does.

## Decision

- **While an atom waits for a behaviour, a press on it is held.** Nothing hears it then, and the browser does not act on it: no link is followed and no form is sent.
- **Once every behaviour of the atom is attached and has what it reads, each held press is made again**, in order. The behaviour, the page and the browser each hear it once.
- **One press is kept for each part pressed.** Pressing it five times on a slow line acts once.
- **A held press is dropped where it could now do something else.** The part left the page, is hidden, inert or disabled, or stands behind an open window, or the atom was handed other settings or words, or the part says something else.
- **Holding ends after a few seconds**, as when a behaviour does not load: the press is made again, and later presses go by.
- A press with Ctrl, Shift, Alt or the command key, or with another button than the first, goes by at once: it asks the browser for something else.
- If a behaviour does not load, the held presses are made again all the same, so the page's own answer still runs.
- Keys that are not a press, such as the arrows, are not held.

## Consequences

- On a slow line, a press is answered when the behaviour arrives, not before.
- A press made again is not the person's own event, so what a browser allows only straight from one, such as opening a window, may be refused if the behaviour took long to arrive.
