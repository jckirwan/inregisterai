# 0105. Rules on a field are settings the browser checks

**Status:** Accepted, 2026-12-26, with the merge of #394. Issue #375. Builds part of the constraints box of [0054](0054-a-fourth-layer-content-language-and-region.md)
**Box:** State: constraints; Content, language and region: messages; Components: atoms (`text-field`)

## Context

Sites rebuilt from the registry could not say "at least 7 characters" or "six digits", and wrote the checks in site code. `required`, the kind `email`, and `min` and `max` on `number-field` were there already. 0054 puts a constraint in State and its message in Content, and has constraints wrap the browser's own validation.

## Decision

- `text-field` takes `minlength`, `maxlength` and `digits`. Each becomes the input's own attribute, so the browser does the checking. No code checks a value a second time.
- Its text slot `invalid` is the message. It takes the place of the browser's words when what was typed is too short, is not digits, or is not an address of its kind. `minlength` and `digits` need it, as 0054 asks. `maxlength` needs none, since typing stops there.
- An empty field keeps the browser's own words for `required`.
- There is no pattern setting. A pattern is a formula in a structure, which [0008](0008-pages-are-described.md) rules out. A new shape of value is a new named setting.
- What only a backend can know, such as an address already taken, is the call's answer, shown in a `field-error`.

## Consequences

- An existing definition is unchanged.
- Each platform hands these to its own field.
- Matching another field, files and dates are left for later.
