# 0224. Every setting of every atom is drawn with and without it

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms

## Context

A setting the check accepts can still draw nothing: the rule that reads it is not in the release's stylesheet, a list handed in as a property is read only as an attribute, or a figure is set where nothing reads it. No other test looked for this.

## Decision

`tools/settings-drawn` draws each atom in Chromium with and without each setting, brand by brand until one shows a difference, and fails when none does: computed style, box, words, form values, or an attribute a rule or a screen reader reads.

- A setting that acts only in some state names that state in `cases.ts`.
- One that draws nothing by design says why, there.
- One that draws nothing because of a fault not yet fixed is in `known.ts`. That list only gets shorter.

## Consequences

A new setting needs a case when it does not act on a plain use. The tests are dealt into four parts that run side by side.
