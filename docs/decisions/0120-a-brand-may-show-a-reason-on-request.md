# 0120. A brand may show a disabled control's reason on request

**Status:** Accepted, 2026-12-26. Built, in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** UI config and brand: the UI config registry. Components: atoms.

## Context

[0024](0024-per-use-looks-are-named-steps.md) says a disabled control needs a `reason`, "shown beside it and spoken". The line under a control makes a form taller, and a form with several controls off grows by several lines. Some sites are dense, or move a lot when a control goes on or off. [0103](0103-where-a-disabled-buttons-reason-shows.md) built a box on request, for a button drawn as its icon alone.

## The choice

- `--reason-place` takes a third value, `request`, beside `below` and `beside`. It is the site's choice, for a whole brand or a brand section. There is no setting per use: nothing yet needs one.
- The reason is tied to the control for a screen reader as before. It is drawn in 0103's box, with its touch and Escape handling: on focus, on a touch press and under a resting pointer (WCAG 1.4.13). Nothing moves.
- It covers `button`, `toggle-button`, `checkbox`, `switch`, `slider`, `select`, `text-field`, `text-area`, `number-field`, `date-field`, `time-field` and `disclosure`. `file-field` and `colour-field` take no `disabled`, so there is nothing to show.
- **A radio keeps its line.** A set of radios is one stop in the Tab order, and the arrows of a disabled one are held back. A person with a keyboard could not reach each radio, so its reason stays in sight. The check does not refuse the page: nothing is hidden.
- `below` stays the default.

## What is lost

A reason that is not in plain sight is harder to find. A person must go to the control to learn why it is off, and may not think to. A dashed edge still marks it as off. A site that wants the reason read at a glance keeps `below`.

## As built

- The stylesheet hides the line as soon as the page is drawn, so a page drawn on a server does not move when its blocks wake. With no script at all the line is not shown, and a screen reader still has it. The stylesheet has nothing for this until some brand says `request`.
- The box opens under what is pressed, or above with no room below. It lines up with the middle of a button and with the start of anything else.
