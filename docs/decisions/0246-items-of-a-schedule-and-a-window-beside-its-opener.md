# 0246. A schedule's grid holds day numbers and branches, and a window may stand beside what opened it

**Status:** Proposed, 2027-01-02. Widens [0182](0182-a-schedule-atom-for-events-by-the-hour.md) and [0205](0205-tables-and-the-schedule-take-more-from-config.md). Adds to [0039](0039-settings-that-go-together-and-a-button-size-of-words.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: the schedule and overlay atoms, two recipes; the door (one refinement of `together`).

## Context

Rebuilding calendars from config alone still fell short. A person could not press a day of a month to open it. Resources were one flat list. A timeline of several resources showed one day. An editor for a pressed event could only stand in the middle of the screen.

## Decision

- **Two more things are items of the schedule's grid,** as an event is: a day's number in a month (`daypress`, which raises `day`), and the name of a resource that has others under it. The grid stays one stop of the Tab key. The atom draws no other control.
- **Keys.** From an event, up goes to its day's number and down to the same day a week on. Back from the first event of a row goes to its branch. On a branch, along the line opens and closes it, and up and down go from branch to branch.
- **Resources are a tree** by `parent`, in the timeline and days views. Which branches are open is the atom's own, as which rows of a data tree are.
- **A timeline takes `days` with resources,** each day with its own hours.
- **An overlay may stand beside what opened it** (`place: beside`): what had the focus as it opened. With no room it stands in the middle. Only a page that asks for it fetches the code.
- **`event-editor` is a recipe,** not a default. It keeps no values: the page holds them.
- **A `together` rule may say `unless`,** the one case where the two do go together. A rule whose `unless` cannot be told before the page runs says nothing.

## What was weighed

- **A button atom for each day and branch, put in by the page.** A page cannot know how many there are.
- **A popover for the editor.** A popover is tied to a part with a handle, and an event is drawn by the atom, so it has none.
- **Letting `days` with resources pass in every view.** The time grid has no sideways scroll, so many columns would be too narrow to press.

## Consequences

- A registry older than this refuses the new settings, as it refuses any it does not know.
- In Safari, a press on a button gives it no focus, so a window opened by a button there stands in the middle. An event of a schedule takes the focus in every browser.
