# 0082. A site may choose words under 12px, and is warned

**Status:** Accepted, 2026-12-23, with the merge of #363. Issue #358. Replaces one part of [0030](0030-brands-set-their-own-type-sizes.md): the 12px least size of words is a refusal only until a site says otherwise
**Box:** UI config and brand: base UI config (the size scale and its floors)

## Context

0030 refuses words under 12px in every brand. WCAG sets no least size, and a site may have a good reason for a few smaller words, such as a second line on a dense screen. The product should advise, not forbid. It must still catch a typing slip.

## Decision

- **A site says so in its own `inregister.json`,** with a size and a reason:

  ```json
  "smallWords": { "least": "10px", "reason": "Second lines on a dense screen." }
  ```

  `least` is under 12px, in px or rem. `reason` is words that say why. Written any other way it allows nothing, and is an error (IR527). A library or a release cannot say it for a site.
- **With nothing said, 12px is an error exactly as before** (IR512).
- **Said, each setting that sizes words under 12px is a warning** (IR526), once in each brand: the steps of the size scale, `--tip-size`, `--text-tag`, `--button-size-compact`, `--text-badge`, `--button-size`, `--menu-row-size` and `--disclosure-size`. Under `least` it is still an error.
- **No other floor moves.** Body text is at least 14px, controls and targets keep their least sizes, and every text colour is readable at 4.5 to 1 at every size (IR505). Zoom and wider text spacing must still work.
- **A site may add steps under `small`** with `before` in its own `brands/scales.json`, as `after` places a step behind one. So 10px, 11px and 12px words can be had together. A step before `small` is held to 12px unless the site allows less, since the order of the steps does not hold it.
- **A warning refuses nothing:** the door registers the change, `check` ends well and a release is made.
- The product's own definition says nothing here and keeps every word at 12px or more.

## Consequences

- A slip still fails, because going under takes a second, deliberate change.
- The change is made in the files. `register` does not write `inregister.json`, so an AI tool at the door cannot allow small words for itself, and a project on a hosted registry cannot allow them yet.
- Phones and the web write the smaller sizes as any other setting.
- **Every setting that can draw words is held on its own,** whichever follows which: `--text-badge`, `--button-size`, `--menu-row-size` and `--disclosure-size` are held to 12px too. A definition that relied on the gap is now refused. `--heading-size` under 17.2px draws a rank 4 heading under 12px, and is a warning only (IR526): a brand with small headings may never use that rank.
