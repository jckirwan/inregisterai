# 0019. The pixel-perfect bar

**Status:** Accepted, 2026-12-12
**Box:** All three layers

## Context

An earlier record said an exact visual match with an existing page was not the goal. That bar was too low: it let real gaps pass as good enough.

## Decision

- The goal is that **any UI can be built exactly, pixel for pixel, completely agnostically, with only the tool and its registries**.
- A gap is judged against that bar. A project using InRegisterAi logs every real gap it finds in `inRegisterFeedback.md` at its own root, and the product addresses them.
- This replaces the earlier "exact match is not the goal".

## Consequences

- Missing assets, missing settings and missing blocks are product gaps, not workarounds for the app.
- "Close enough" is not a reason to close an issue.
