# 0199. What opens, floats and stays on the screen

**Status:** Proposed, 2027-01-01. Changes row 24 of [0165](0165-the-whole-list-of-behaviours.md) and one limit of [0183](0183-notices-and-a-hugging-bar-may-stand-at-any-named-place.md)

**Waits for:** the maintainer's merge of the change that builds it.

**Box:** Components: behaviours, atoms and recipes; UI config and brand: two settings of a menu bar

## Context

A rebuild of other kits' menus, hover panels, tours and fixed bars fell short in places where the records said no for scope, not for access.

## Decision

- **A resting pointer and focus may open what a button opens.** `disclose` takes `hover` and `onfocus`. Neither takes the place of the press. What opened this way takes no focus and holds no page. It stays while the pointer is on the button or the part, and Escape puts it away (WCAG 1.4.13). Recipes pass it on as `openonhover` and `openonfocus`.
- **A field beside the button may open it too**, with `from`: a press in the field, or Alt with Down. The button stays.
- **A pick may close a panel**, with `onpick` on `dismiss`. The arrow keys never do.
- **A note may show on focus alone** (`focusonly`). Never on the pointer alone.
- **A placed box** may slide along its part and keep off the screen's edges by a space step, and may take off a tooltip's point. One whose part is not on the page is not drawn.
- **A tour** dims the page round a part with `spotlight`. It must hold the keyboard with `trap-focus` (IR271), so the dimmed page is out of reach. A tour is one `tour-step` round each part, so it has any number of steps.
- **A bar may stay on the screen** (`fixed`).
  - **Across a whole edge** it takes its own room in the page and sticks to that edge. No script measures it, so nothing is covered and nothing moves when a page a server drew wakes. One at the bottom is at the foot of the screen on a short full page too, and covers nothing at the end of a long one.
  - So it **stands directly on the page**: an item of the page's own list, or of a composition placed there. Inside any other block it would go when that block's box ends, and the check refuses it (IR196).
  - **A corner bar** (`hug`) is held to the screen itself and may sit anywhere. It makes no room, so it may stand over the end of the page. Where that matters, leave `fixed` off: a corner bar written last on the page takes its own room there (0113). Two may stand at the two ends of one edge.

## What stays refused

- A note that follows the pointer. The pointer can never reach it (WCAG 1.4.13).
- Content that only a pointer reaches.
- A blank bar over the page with things that bring no surface of their own. Words would cross words (WCAG 1.4.3).
- A part moved in the page to a place other than where it is written. Reading and focus order would leave the page's order (WCAG 1.3.2, 2.4.3).
- A panel a person drags anywhere (0165 row 43).
