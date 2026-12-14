# Left out on purpose

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

Some things are kept off the shared list on purpose, each with a written reason. A page that asks for one is refused (IR120) and told what to use instead. A company may still register its own block under one of these names. This definition leaves out 4.

The list is `left-out.json`. See [concepts](../concepts.md#things-left-out-on-purpose).

## toast

- **Other names:** `snackbar`, `notification-toast`
- **Why it is left out:** A message that goes away by itself cannot be read by everyone. Some people read slowly, some use a screen magnifier and never see it, and some are looking somewhere else when it shows.
- **What to do instead:** Show the message in the page, as a notice that stays until the person has dealt with it, and use "announce" so a screen reader says it.
- **Use:** [announce](blocks.md#announce)

## hover-card

- **Other names:** `hovercard`, `preview-card`, `hover-popover`
- **Why it is left out:** Content that shows only when the pointer rests on something cannot be reached by keyboard or by touch, and it vanishes when a person moves toward it or magnifies the screen.
- **What to do instead:** Open the content from a button that a person presses, so a keyboard, a finger and a pointer all reach it the same way.
- **Use:** [popover](compositions.md#popover)

## auto-playing-carousel

- **Other names:** `carousel`, `slideshow`, `auto-carousel`, `rotating-banner`
- **Why it is left out:** Moving content that will not sit still cannot be read at the pace a person needs, pulls the eye from everything else, and can make some people unwell.
- **What to do instead:** Show the items in a list. If they must be shown one at a time, use a carousel that only moves when the person presses next or back (not built yet).
- **Use:** [list](blocks.md#list)

## custom-styled-select

- **Other names:** `custom-select`, `styled-select`, `fancy-dropdown`
- **Why it is left out:** A select drawn from other elements loses what the browser's own gives for free: the keyboard, the phone's picker, type-ahead, form sending and the screen reader's reading of it. It is very hard to get all of that right again.
- **What to do instead:** Use the native select to pick one option from a list. Use combobox when the person needs to filter a long list, or the choices need a look of their own.
- **Use:** [select](blocks.md#select), [combobox](compositions.md#combobox)
