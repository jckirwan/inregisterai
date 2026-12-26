# 0095. A button named by a label, and three more small looks

**Status:** Accepted, 2026-12-23, with the merge of #372. Asked for in issue [#369](https://github.com/jckirwan/inregisterai/issues/369).
**Box:** Components: atoms (`button`, `toggle-button`, `field-label`); UI config and brand: base UI config

## Context

A real app was compared with its own screens. A sort menu shows only its value, with its label above. Toggle buttons rest on a light fill. A disabled button says why at its side. Chosen words are not bold.

## Decision

- **A `field` names a button by its label.** A button (and a `menu`) with `field` is named by the `field-label` for it and then by its own words. A `label for` alone would replace the words, so the value would be seen and not heard (WCAG 2.5.3). With `field` and no label the check refuses it (IR118). A label with no field was refused already (IR117).
- **A brand may fill a toggle button that is not pressed (`--toggle-surface`).** Words and disabled words on it have floors, and so does the fill under a pointer. In a dark area it is not drawn, as a brand's chosen colours are not (0091).
- **A brand may give the words of a chosen control a weight (`--chosen-weight`).** Unset, each keeps its own. The edge, fill or tick still says it is chosen.
- **A brand says where a disabled button's reason sits (`--reason-place`): `below` or `beside`** (IR529). Beside, it goes below when the line has no room, and the button is as wide as its words.

## Left out

- **A side padding setting on `text-field`.** `--field-padding-inline` gives every typed field its room. One field with its own would be a second way to say it.
- **A setting for the room under a `switch`.** A switch keeps no line for an error. It is as tall as the tap size, and `tap` sets that for one use.
- **A link may be as short as its words** (`reach: words` on `link` and the link look of `outside-link`), by the same exception and the same gate as a text button (0048). In a table of hundreds of rows a taller link moves every row under it.

## Consequences

- Every `field-label` has an id, `<field>-label`.
- Pressing the label of an open menu closes it and opens it again.
- On a phone target these are brand values only, until a target draws them.
