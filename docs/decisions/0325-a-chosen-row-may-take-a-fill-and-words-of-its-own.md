# 0325. A chosen row may take a fill and words of its own

**Status:** Proposed, 2027-01-02. Built as `--row-chosen-surface` and `--row-chosen-text`
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** UI config and brand: brand settings
- Keeps: [0017](0017-accessibility-proved-by-tests.md)

## Context

A chosen row takes a faint share of the action colour, set by `--row-tint`, which also fills the muted, warning and danger rows. A site whose chosen row is solid could not say so: at a high share the check refused the other rows, rightly.

## Decision

- **Two settings.** `--row-chosen-surface` is the fill of a chosen row, toned or ticked. `--row-chosen-text` is what is written on it. Both are unset by default.
- **One colour on the row.** Every word and mark in it takes that colour, so the check holds one pair at 4.5:1.
- **Not colour alone.** A row with a fill of its own has a bar at its start. It needs no setting and cannot be taken away.

## Consequences

Data colours inside a chosen row take the words' colour too, so a chart in one cell loses its series colours while the row is chosen.
