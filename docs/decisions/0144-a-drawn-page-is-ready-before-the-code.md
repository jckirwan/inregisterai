# 0144. A drawn page is ready before the code: first styles and the early press

**Status:** Accepted, 2026-12-28, with the merge of the pull request for #410. It adds to [0051](0051-several-parts-on-one-page.md), whose one whole stylesheet per page stays the rule, and to [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) and [0056](0056-a-composed-window-is-opened-by-its-handle.md), whose overlay stack stays the one owner of what is open
**Box:** Components: page registry (a page drawn on a server) and atoms (their stylesheet). State: UI only (the overlay stack)

## Context

A page drawn on a server arrives as whole HTML, with its words and its closed dialogs in it. On a slow phone a person still waited twice.

- **For the first paint.** A browser paints nothing until every stylesheet in the head has come. The sheets hold every atom and every brand setting, so that a live change may use any of them. One page uses about a third.
- **For the first press.** A button did nothing until the runtime had come, although the dialog it opens was already in the page. A press in that time was lost.

## Decision

**First styles**

- `firstStyles`, in the release's server entry, takes the drawn HTML and the page's stylesheets, and gives the rules the page uses, to be written into the page itself.
- A rule goes only when it cannot match: it needs a class, an element name or an attribute no element has, another brand, or paper. What a press or the site's root may put on before the whole sheets come, such as `open`, is taken as there. Nothing inside `:is()`, `:not()` or `:has()` is a reason. A setting or an animation goes only when nothing kept reads it. Hover, focus, every screen size, dark, reduced motion and forced colours all stay. When in doubt, a rule stays.
- The whole sheets follow without holding up the paint. They take over together, in the first styles' place, and the first styles go. If one does not come, the first styles stay, and win over the others, so nothing changes its look. An address in a sheet still points where it did. Without scripts the sheets are linked as before.
- The first styles carry no release mark, since they are not a copy of the sheet. After the handover a page has one whole sheet, as 0051 asks, and it follows its registry as before.
- `stylesReady` waits for the whole sheets. A site takes its page over after it.

**The early press**

- The server marks each button whose press only opens or closes an overlay of the page by its handle.
- A small script in the head, under 1 kB gzipped, opens and closes those windows as the browser's own modal windows, and remembers the last press of any other atom.
- When the runtime takes the page, the overlay stack takes over an open window as it stands. Nothing moves, and focus goes back to the button that opened it. A window closed before then stays closed. A remembered press is made once, if a person could still make it. The script then stops.
- The overlay stack stays the one owner of what is open. The script holds a window only until the stack exists.
- When in doubt, a press waits. Nothing opens early that the live page might not open.

Both are a site's choice. A page that asks for neither works as it did. Its HTML carries the marks, which do nothing without the script.

## Turned down

- **A smaller sheet for each site, with only the atoms its pages use.** A live change could then use an atom whose looks are not there.
- **Finding the first styles by looking at the page in a browser at one size.** It needs a browser in every build, and misses the other sizes and states.
- **Running every action early.** Actions need the contract, the visitor and the constraints.
- **Remembering every press.** A person presses again when nothing happens, and means it once.
- **The browser's own `command` attributes on the button.** They open the window beside the stack, and older phones do not have them.

## Consequences

- The HTML of a page with first styles is larger by their size, on each visit. The whole sheets are still fetched, and cached.
- A test draws every page of the sample both ways and compares each element's whole look.
- What a site puts on the page before the whole sheets have come, and did not hand to `firstStyles`, may lack its looks until then.
- Until the runtime is there, a press outside a window does not close it, and Back leaves the page.
- An overlay keeps the parts a server drew.
- A site that moves the drawn page to another place uses `moveDrawnPage`, or an open window closes.
