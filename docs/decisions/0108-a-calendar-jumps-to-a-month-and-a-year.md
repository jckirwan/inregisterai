# 0108. A calendar jumps to a month and a year

**Status:** Proposed. Nothing is built. Taken up by [0179](0179-a-fuller-calendar-and-a-field-of-parts.md).
**Waits for:** the maintainer to choose between the three choices below.
**Box:** Components: helpers and the `day-grid` atom

## Context

Pickers for a date far from today, such as a birthday, often show a calendar with a list of months and a list of years above it. [0086](0086-a-calendar-is-one-coded-grid-and-two-recipes.md) makes the calendar one coded grid with the page's own buttons beside it.

Today a date like this is a `date-field`. A person types the year, and some browsers' own pickers list months and years. That serves a form, but not a page that must look like such a picker.

The calendar cannot be given the two lists by composing what exists:

- A list of years and a list of months must be put together into the grid's `month`, such as `2026-12`. `join` always puts a space between its parts.
- When the arrows move the grid, the two lists must follow. The grid raises `month` as one string, and no helper takes a part of a string.

## The choice

1. **Keep `date-field` as the one way.** Nothing new.
2. **Two small settings (proposed).** `join` takes `between`, the words put between its parts, such as `-`, a space when left out. The grid's `month` event also carries `year` and `monthofyear`. A recipe then holds two `select` blocks over the calendar, with the month names and the years given by the site.
3. **A setting on `day-grid` that draws the two lists.** Shorter to use, but the grid would draw controls of its own, which 0086 and [0068](0068-no-atom-draws-a-control-it-does-not-keep.md) leave to the page.

## What accepting 2 would change

- `join` gains one argument. Existing uses give the same words.
- The grid's `month` event gains two fields.
- A new recipe, with the two lists named for a screen reader.
