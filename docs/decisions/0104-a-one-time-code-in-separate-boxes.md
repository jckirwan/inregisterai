# 0104. A one-time code in separate boxes needs a behaviour

**Status:** Replaced by [0117](0117-looks-of-a-field-with-less-drawn.md), 2026-12-26. Proposed 2026-12-25, #375. Nothing was built
**Box:** Components: behaviours and the behaviour registry ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md))

## Context

Sign-in screens often draw a code that was sent to a person as six small boxes. Six `text-field`s in a `row` can draw them. Nothing can move on to the next box as a digit is typed, go back on Backspace, or share a pasted code across the boxes. No behaviour in the list does any of this, and a composition holds no script.

What works today, and is what to use until this is decided, is one `text-field` with `autocomplete: one-time-code`. A phone offers the code from the message, a paste lands whole, and a screen reader meets one field with one name.

## Decision

Proposed: one behaviour, `code-boxes`, placed beside a `row` of `text-field`s that it names.

- A character typed in a box moves focus to the next. Backspace in an empty box goes back one.
- A paste, or a code the browser fills in, is shared across the boxes from the first.
- The arrows move between boxes, turned round in a language read the other way.
- It raises `value` with the whole code, and `full` once every box has a character.
- It takes nothing from the address and keeps nothing: a one-time code is a secret (IR661).

To prove before it is built:

- Each box has its own name, such as "Digit 2 of 6", from content.
- Moving focus as a person types is a change of context (WCAG 3.2.2), so words before the boxes must say that it happens. The check would ask for them.
- How the browser fills `one-time-code` into boxes on phones, where the first box may have to take the whole code.

## Consequences

- One more behaviour to hold and to test with a keyboard and a screen reader.
- The single field stays the better choice for most sites.
