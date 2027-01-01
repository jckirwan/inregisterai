# Left out on purpose

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

Some things are kept off the shared list on purpose, each with a written reason. A page that asks for one is refused (IR120) and told what to use instead. A company may still register its own block under one of these names. This definition leaves out 2.

The list is `left-out.json`. See [concepts](../concepts.md#things-left-out-on-purpose).

## hover-card

- **Other names:** `hovercard`, `preview-card`, `hover-popover`
- **Why it is left out:** Content that shows only when the pointer rests on something cannot be reached by keyboard or by touch, and it vanishes when a person moves toward it or magnifies the screen.
- **What to do instead:** Open the content from a button that a person presses, so a keyboard, a finger and a pointer all reach it the same way. The popover recipe does this, and its openonhover also opens it under a resting pointer.
- **Use:** [popover](compositions.md#popover)

## auto-playing-carousel

- **Other names:** `auto-carousel`, `rotating-banner`
- **Why it is left out:** Moving content that will not sit still cannot be read at the pace a person needs, pulls the eye from everything else, and can make some people unwell.
- **What to do instead:** Show the items in a list. If they must be shown one at a time, use the carousel recipe, which is still until a person presses its play button.
- **Use:** [list](blocks.md#list)
