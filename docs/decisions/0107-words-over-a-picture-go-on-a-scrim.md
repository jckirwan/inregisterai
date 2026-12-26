# 0107. Words over a picture go on a scrim, a wash step held over any picture

**Status:** Accepted, 2026-12-26, with the merge of #394. Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** UI config and brand: base UI config (a scale step, its settings and floors); Components: atoms (`stack`)

## Context

A blog lead, a hero picture and a picture card put a title and small words on a photo, with a dark layer between. `layer` already places blocks over a picture. Nothing gave the layer of colour with words that read on it. The check cannot see a photo, so no floor held the words.

A gradient is refused in a brand value (IR514), and no floor could be measured on one. A flat layer is enough.

## Decision

- The wash scale has a step `scrim`. A `stack` takes it, as do the other blocks with `wash`.
- Three settings, all optional: `--wash-scrim-color` (black), `--wash-scrim-strength` (65%) and `--wash-scrim-text` (white). `--wash-scrim` is made from the first two.
- A floor may say `"behind": "anything"`. The pair is then measured over a pure black and a pure white pixel, and the words must reach 4.5 over both. Every other picture gives a result between those two. Words whose lightness falls between the two results could vanish on some picture, so they are refused too. So are see-through words, and a colour the check cannot read (IR505).
- A `stack` with `"wash": "scrim"` points the colours inside it at the scrim's words colour, as `action` does ([0090](0090-a-section-filled-with-the-action-colour.md)): words, muted words, links and icons. What draws a surface of its own, such as a field or a menu, takes the solid scrim colour, and that pair has its own floor.
- A see-through button fill inside a scrim is measured with anything behind it (IR528).
- On paper the layer is kept.

```json
{ "layer": { "children": [
  { "image": { "picture": "@content.lead.picture" }, "slot": "fill" },
  { "stack": { "wash": "scrim", "push": "last-down", "padding": 4, "children": [
    { "stack": { "children": [{ "heading": { "text": "@content.lead.title" } }] } }
  ] }, "slot": "fill" }
] } }
```

## Consequences

- An existing definition draws and passes as before: nothing uses the step until a page asks.
- A brand may make the layer light and the words dark. The same floors hold it.
- A data colour used as words inside a scrim is not measured, as inside an action fill or an inverse panel ([0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md)).
- Words placed over a picture with no scrim are still not held by any floor.
