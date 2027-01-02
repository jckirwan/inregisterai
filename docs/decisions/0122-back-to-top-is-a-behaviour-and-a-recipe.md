# 0122. Back to top is a behaviour and a recipe

**Status:** Accepted, 2026-12-26. Built, in issue [#375](https://github.com/jckirwan/inregisterai/issues/375). Changed in part by [0240](0240-a-window-that-leaves-the-page-usable-is-left-by-a-press-and-more.md).
**Box:** Components: the behaviour registry; the block registry.

## Context

A long page needs a way back to its top. A corner button exists ([0113](0113-a-bar-may-hold-a-corner.md)), but nothing it could do would scroll the page.

## Decision

- **`scroll-to-top` is a behaviour** on a button. A press goes to the top, and the keyboard's place goes too, so the next Tab is the first thing on the page. With less motion asked for, it goes there at once.
- **It is out of sight, and out of the Tab order, near the top**: until the page has gone down half a screen. The corner bar it sits in goes out of sight with it. It keeps its room, so nothing moves as it comes and goes.
- **`back-to-top` is a recipe**: that button, in a bar at the bottom corner. A site registers it if it wants it ([0062](0062-the-product-ships-atoms-and-recipes.md)). The product's own site has it in the frame round every page.
- What 0113 says of a corner still holds. It takes its own room at the end of the page, so it covers nothing there, and a page has one bottom corner.
- **Nothing is drawn behind it.** `bar` takes `bare`, only with `hug`. 0113 refused a floating shape with nothing behind it, so that its words stay readable over whatever scrolls under. A filled button brings its own surface, so for that alone it is now allowed, and the check refuses anything else in such a bar (IR188). A press beside the button reaches the page.
