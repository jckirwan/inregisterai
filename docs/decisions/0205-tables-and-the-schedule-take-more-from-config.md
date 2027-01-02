# 0205. Tables and the schedule take more from config

**Status:** Proposed, 2027-01-01. Changes [0182](0182-a-schedule-atom-for-events-by-the-hour.md) (more than one to seven days by the hour) and [0186](0186-tables-disclosures-and-file-lists.md). Changed by [0218](0218-data-grouped-by-several-fields.md). Widened by [0246](0246-items-of-a-schedule-and-a-window-beside-its-opener.md). Changed in part by [0253](0253-tables-with-several-row-headers-no-heads-and-a-sorted-tree.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: the table and schedule atoms, the grid-cells and resize-parts behaviours; the door (column widths).

## Context

Rebuilding tables and calendars from config alone fell short. A column with a set width could not be sized by key. A table always drew its head, had no outer edge, no shared widths, no tree and no whole-row focus. A schedule had no row for whole days, no line at the present time, and no timeline, span of days or month.

## Decision

- **Table.** `headunseen` reads the heads aloud and draws none, so every table still names its columns. `headrule`, `headmarks` and `edge` set the rules. `widths` takes `share` to `share-6`. `stretch` lets blocks fill their cells. `tintticked` tints a ticked row; the tick is the cue that is not colour. `groupkeys` names groups of columns from data.
- **Trees.** `levels` gives each row a depth. A real button the page puts in the tree column opens and closes, and says so with `aria-expanded`. With `grid-cells` the table is a tree grid.
- **Rows.** `grid-cells` takes `rows` and `typeahead`.
- **Schedule.** One atom still, with `view`: `time`, `timeline`, `days`, `month`. Events take `allday` and `after`. `now`, `hourcycle`, `headlook` and `hourheight` set how it is drawn. Every drag keeps its keys and its slot buttons ([0182](0182-a-schedule-atom-for-events-by-the-hour.md)). The line at the present time waits a minute at a time, and only while it is asked for and shown.

## What was weighed

- **A second atom for timelines and months.** It would repeat the keys, the drags and the events. A view turns the lanes instead.
- **Typed column widths.** Shares are named steps.
- **A table with no column heads at all.** A screen reader would lose the column names, so the heads are unseen instead.
