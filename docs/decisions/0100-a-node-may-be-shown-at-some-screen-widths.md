# 0100. A node may be shown at some screen widths only

**Status:** Accepted, 2026-12-26, with the merge of #394. Adds to [0040](0040-layout-steps-per-screen-and-motion-on-view.md). Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** Components: the page drawer; the check.

## Context

Real screens leave a side picture out on a phone, or show a short line there in place of it. Nothing could say so. `when` reads state, which has no screen width, and a server draws a page before any width is known. `fold-when-narrow` folds a part behind a button, which is for things a person still needs.

## Decision

A node may say `screens`, as it may say `print` ([0032](0032-print-looks-are-brand-settings.md)): a Tailwind breakpoint, `sm` to `2xl`, shows it from that width up, and `max-` before one shows it only below. The list is fixed by the product and the check refuses anything else (IR185). It is drawn by CSS with `display: none`, so a page a server drew is right before any script, and what is left out is out of reach of the keyboard and of screen readers. No block moves: the order on the page stays the order a person reads and tabs through.

## Options weighed

- **A setting on some atoms.** Rejected: any block may be left out, and each atom would need it.
- **The screen's width as state, read by `when`.** Rejected: a server does not know it, so the page would change under the person.
- **Moving a block by width.** Rejected: what is seen would no longer match the order read and tabbed (WCAG 1.3.2, 2.4.3).

## Consequences

- The atoms stylesheet holds ten more short rules.
- The check cannot tell whether what is left out is needed. The guide says to leave out only what a narrow screen can do without.
