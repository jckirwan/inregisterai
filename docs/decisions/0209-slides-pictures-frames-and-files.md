# 0209. Slides, pictures, avatars, frames, and saving a part

**Status:** Proposed, 2027-01-01. Adds to [0031](0031-content-may-supply-a-picture-address-from-listed-hosts.md), [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) and [0165](0165-the-whole-list-of-behaviours.md), whose row 76 it changes
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours and the behaviour registry, recipes

## Context

Rebuilding common components from configuration alone fell short on several things to do with pictures: slides showed one at a
time and only sideways, a picture could not be turned or compared, an avatar had no loading state, nothing could frame a map or a
video player, and nothing could print a part or save a file.

## Decision

1. **`slides` takes more settings:** `perview`, `loop`, `down`, `effect`, `speed`, `stay` and `tabs`. `previous`, `next` and
   `play` may be left out. Without both buttons there is no swipe, and without `play` nothing moves by itself.
2. **Five behaviours:** `scroll-strip`, `marquee`, `reveal`, `save-file` and `print-part`, each used by a recipe.
3. **One atom, `embed`,** frames another site's content. Its address is `https:` on a host listed in `frameHosts` in
   `inregister.json` (IR295 holds the list to plain host names), never the page's own site. It is sandboxed with nothing allowed
   until a setting allows it, it can never move the page, and it needs a name. No atom could do this: the others draw a file, and
   saved rich text keeps refusing a frame.
   A server's drawing has the frame without its address, since a server cannot know the page's own site, and a frame
   that is let do something else is loaded again as a new one.
4. **`image` takes `stretch`, `turn`, `flip` and `faded`.** **`avatar` takes `icon`, `fromname`, `late` and `ring`,** raises
   `load` and `error`, shows the initials while a picture loads, and shrinks more than two letters to fit.
5. **Text that scrolls by itself is built in one form only:** still until a person presses play, with a pause, still under focus,
   and never for a person who asked for less motion.

## Turned down

- **A frame for any address.** A site lists its hosts, as it does for pictures.
- **Saving any part as a picture.** Only a drawing or a canvas can be saved without a second renderer. Print covers the rest.
- **A drag as the only way** to scroll a strip or compare pictures.
