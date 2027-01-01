# 0117. A field may have no edge when its words show, and a code in boxes is one field

**Status:** Accepted, 2026-12-26 (#375). Replaces the proposal in [0104](0104-a-one-time-code-in-separate-boxes.md), of which nothing was built. Changed in part by [0193](0193-text-areas-codes-and-helpers-in-fields.md)

**Box:** Components: atoms. UI config and brand: base UI config.

## Context

Real screens draw some fields with less round them than the brand's. The box a person writes a message in often sits in a panel, and the panel has the only edge. A small list of rows per page sits in a line of words. A sign-in code is drawn as six small boxes.

WCAG 1.4.11 asks 3 to 1 of what a person needs to see to know a control is there. It does not ask for an edge. A field may be known by its words or a symbol, and those then have to be seen. A field with no edge and no words is not there at all for many people.

A panel's edge is not enough of a rule. The check cannot tell which panel edge a person would read as the field's, and a card's line may be fainter than 3 to 1.

## Decision

**A field may be `bare`, when something else shows it.** `look: bare` draws no edge and no fill at rest.

- `text-field` and `text-area` need a `placeholder` with it. The check refuses one without (IR136). The placeholder is held at 4.5 on the page and its surfaces, more than the 3 that 1.4.11 asks.
- `select` needs nothing more: it always shows its arrow, in the colour of words.
- `number-field`, `date-field` and `time-field` do not take it. An empty number field has nothing to see, and what a browser draws in a date differs.
- Once it has words the placeholder has gone, and nothing says the words can be changed. A pointer brings the edge back, but a touch screen has none. So a field with words in it has a line under it, in the strong line colour the brand holds at 3 to 1. A placeholder that turns out empty leaves the line too.
- A `text-field` does not take it with `labelunseen` (IR136): once words are typed, nothing on the screen would name it. A `text-area` or a `select` takes its name from a `field-label`. Hiding that label is the page's choice, as with any field, and best kept for a box that its place explains, such as one beside a Send button.
- The edge keeps its width, so nothing moves. It comes back under a pointer, in use and for an error. The focus ring is as on any field.
- The placeholder is still not the name. The label is required as before.

**A code in boxes is one `text-field`, with `boxes`.** 0104 proposed one field for each digit and a behaviour to move focus. One input needs none of that. The boxes are a picture under it, hidden from a screen reader.

- A person hears one field with one name. Focus never moves by itself, so WCAG 3.2.2 is not touched, and no words have to warn of it.
- The arrows, Backspace, a selection, undo, a paste and a code the phone offers are the browser's own.
- Only digits go in. A code copied with a space or a hyphen lands whole.
- `maxlength` is how many boxes there are, from 1 to 12. The check refuses more (IR136), and a longer one that comes from a value is drawn as a plain field. The boxes get narrower where the row does. A code runs from left to right in every language.

**Three smaller settings**

- `fullwidth`: a field in a row takes its whole `maxwidth` step. A field in a row is otherwise as wide as what it holds, and sites rely on that, so it is a setting and not a fix.
- `size` on `select`, `text-area` and `number-field`, by screen, as `text-field` has. An iPhone zooms in on a field whose words are under 16px, so the check warns (IR535) where a page names such a size for a phone.
- `--small-leading`: the line height of labels, hints, errors, reasons and button words. It is a plain number of 1 or more (IR516).

## Consequences

- The boxes hold at 400% zoom and in forced colours. A person who sets their own letter spacing (WCAG 1.4.12) moves the digits out of the boxes, so the row turns into one long box when they enter the field. A code already filled in before that stays in boxes until then.
- A brand whose body size is under 16px has fields that zoom on an iPhone with no `size` named. That is the brand's choice, as before, and the check does not warn of it.
- A code with letters in it uses a plain field.
