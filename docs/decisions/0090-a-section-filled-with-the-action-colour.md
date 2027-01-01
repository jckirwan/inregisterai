# 0090. A section may be filled with the action colour, as a wash step

**Status:** Accepted, 2026-12-23, with the merge of #371. Extended by [0184](0184-sizes-windows-tabs-and-rings-by-named-steps.md): more washes, on a card and a bar too. Asked for in issue [#340](https://github.com/jckirwan/inregisterai/issues/340). Changed in part by [0270](0270-a-button-may-keep-its-own-look-on-a-ground.md).
**Box:** UI config and brand: base UI config (a scale step, two settings and a floor); Components: atoms (`stack`)

## Context

Issue #340 lists looks that other libraries have. That alone is no reason to add one ([0002](0002-not-a-component-library.md)). Each was held to four questions: which box it serves, whether it comes through the service, whether it makes an AI tool's output easier to control, and whether it can be data in a registry instead of code.

One was missing and passed. A page often ends on a section filled with the brand's colour, such as a call to sign up. A tool had no way to say so. What was left was a `brand-section` with a made up brand, which [0059](0059-a-brand-is-a-whole-look-never-one-per-part.md) rules out, or code of its own. A wash step added by a site alone would fill the box and leave the words in the page's ink, which no check sees.

## Decision

- The wash scale has a fourth step, `action`. It reads `--wash-action` and `--wash-action-text`. Both are optional settings: the action colour, and the surface colour.
- The floors hold the pair at 4.5 in every brand (IR505).
- A `stack` with `"wash": "action"` points the colours of everything inside it at that pair, as an inverse panel does ([0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md)). It swaps the same list of settings, so the two cannot drift apart. Success, warning and disabled words take the pair's words colour too.
- On paper the fill is kept, since its words would otherwise print on white.

```json
{ "stack": { "wash": "action", "padding": 6, "children": [{ "heading": { "text": "@content.join.title" } }] } }
```

A badge, a tag and a button take the same step as a fill of their own.

## The rest of #340

| Asked for | How it stands |
|---|---|
| A dashed button edge | Built already: `dashed` on a second button |
| A ring round a slider's thumb | Built already: `--slider-thumb-ring`, `--slider-thumb-ring-width` |
| An outline button's edge from its tone | Built already: `"tone": "danger", "outline": "tone"` |
| A link look that keeps a button's padding | Built already: `"emphasis": "text", "padded": true` |
| More filled tones | `success` and `warning` are built. Another meaning is a step the site names on the emphasis scale in its `brands/scales.json`, with floors. A list of colours is not offered: a tone says what a press does |
| A tint on a checked row | A `card` with `picked` bound to the row's state, or a table's `rowtones` with `chosen` |
| A fixed panel width | A dialog or drawer takes a `panel` step, a popover is `--popover-width` wide, a `layer` takes a `width` step |
| More than one item of a row that grows | `columns` with `"columns": "2"` for the items that share, inside a `row` with `"grow": "first"` |
| A list height that scrolls | `scroll-box`, as tall as the brand's `--scroll-max`. No second height per use: no need for one has been shown |
| A height per screen size on a region | Left out. One screen would want it, and a fixed height cuts words at a large zoom |
| An avatar that shows an icon | Left out. An avatar stands for a person. A symbol is the `icon` atom |
| An avatar edged in the action colour | Left out. No sample brand draws an avatar edge, so the choice would show nothing |

## Consequences

- A brand that sets neither setting gets its own action and surface colours, which the tone floors already held apart.
- A data colour used as words inside a filled section is not measured against the fill. An inverse panel has the same gap (0047).
- A site's own step on the emphasis scale is written in its definition files. `register` cannot add a scale step or a floor yet.
